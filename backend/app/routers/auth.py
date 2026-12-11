"""Registration, login (JWT), and role-based access for students, organizations and admins.

Owner: Weam. 
Add your endpoints below, then test them at http://localhost:8000/docs
"""

import os
import re
import smtplib
import secrets
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

import bcrypt
import jwt

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from ..database import get_db
from .. import models
from ..notifications import notify_admins


router = APIRouter(prefix="/auth", tags=["Auth"])

# --------------------------------------------------
# Settings
# --------------------------------------------------

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

OTP_EXPIRE_MINUTES = 10
OTP_MAX_ATTEMPTS = 5

security = HTTPBearer()


# --------------------------------------------------
# Request schemas
# --------------------------------------------------

class StudentRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    university: str | None = Field(default=None, max_length=150)
    email: str = Field(max_length=255)
    password: str = Field(min_length=8, max_length=20)


class OrganizationRegister(BaseModel):
    organization_name: str = Field(min_length=2, max_length=150)
    industry: str = Field(min_length=2, max_length=100)
    contact_email: str = Field(max_length=255)
    password: str = Field(min_length=8, max_length=20)

    @field_validator("industry")
    @classmethod
    def validate_industry(cls, value):
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Industry must contain at least 2 characters.")
        return value


class VerifyOTP(BaseModel):
    email: str
    otp: str = Field(min_length=6, max_length=6)


class ResendOTP(BaseModel):
    email: str


class LoginRequest(BaseModel):
    email: str
    password: str


# --------------------------------------------------
# Helper functions
# --------------------------------------------------

def validate_email(email: str):
    pattern = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

    if not re.match(pattern, email):
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid email address."
        )


def hash_password(password: str) -> str:
    password_bytes = password.encode("utf-8")

    if len(password_bytes) > 20:
        raise HTTPException(
            status_code=400,
            detail="Password must not exceed 20 characters."
        )

    return bcrypt.hashpw(
        password_bytes,
        bcrypt.gensalt()
    ).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(
            password.encode("utf-8"),
            password_hash.encode("utf-8")
        )
    except ValueError:
        return False


# --------------------------------------------------
# In-memory security state
# (cleared when the server restarts, which is fine for this project)
# --------------------------------------------------

# Tokens that were logged out: token id -> expiry time
REVOKED_TOKENS: dict[str, datetime] = {}

# Failed logins per email: email -> list of attempt times
LOGIN_FAILURES: dict[str, list[datetime]] = {}
MAX_LOGIN_FAILURES = 5
LOGIN_LOCK_MINUTES = 15


def _recent_failures(email: str) -> list[datetime]:
    cutoff = datetime.utcnow() - timedelta(minutes=LOGIN_LOCK_MINUTES)
    recent = [t for t in LOGIN_FAILURES.get(email, []) if t > cutoff]
    if recent:
        LOGIN_FAILURES[email] = recent
    else:
        LOGIN_FAILURES.pop(email, None)
    return recent


def _forget_old_revoked_tokens():
    now = datetime.utcnow()
    for jti in [j for j, exp in REVOKED_TOKENS.items() if exp < now]:
        REVOKED_TOKENS.pop(jti, None)


def create_access_token(user: models.User) -> str:
    if not JWT_SECRET_KEY:
        raise HTTPException(
            status_code=500,
            detail="Authentication service is not configured. Please contact the administrator."
        )

    now = datetime.now(timezone.utc)

    payload = {
        "sub": str(user.id),
        "jti": secrets.token_hex(16),
        "role": user.role.value,
        "iat": now,
        "exp": now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    }

    return jwt.encode(
        payload,
        JWT_SECRET_KEY,
        algorithm=JWT_ALGORITHM
    )


def generate_otp() -> str:
    return f"{secrets.randbelow(1000000):06d}"


def send_otp_email(receiver_email: str, otp: str):
    smtp_email = os.getenv("SMTP_EMAIL")
    smtp_password = os.getenv("SMTP_APP_PASSWORD")

    if not smtp_email or not smtp_password:
        raise HTTPException(
            status_code=503,
            detail="Email service is currently unavailable. Please try again later."
        )

    message = EmailMessage()
    message["Subject"] = "Bloom - Email Verification"
    message["From"] = smtp_email
    message["To"] = receiver_email

    message.set_content(
        f"""
Welcome to Bloom!

Your email verification code is:

{otp}

This code expires in {OTP_EXPIRE_MINUTES} minutes.

If you did not create a Bloom account, you can ignore this email.
"""
    )

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
            server.login(smtp_email, smtp_password)
            server.send_message(message)

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Unable to send verification email. Please try again later."
        )


# --------------------------------------------------
# Authentication and role helpers
# --------------------------------------------------


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
):
    token = credentials.credentials

    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token.",
        headers={"WWW-Authenticate": "Bearer"}
    )

    try:
        payload = jwt.decode(
            token,
            JWT_SECRET_KEY,
            algorithms=[JWT_ALGORITHM]
        )

        user_id = int(payload.get("sub"))

    except Exception:
        raise credentials_error

    if payload.get("jti") in REVOKED_TOKENS:
        raise credentials_error

    user = db.query(models.User).filter(
        models.User.id == user_id
    ).first()

    if not user or not user.is_active:
        raise credentials_error

    return user



def require_roles(*allowed_roles):
    def role_checker(
        current_user: models.User = Depends(get_current_user)
    ):
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to access this feature."
            )

        return current_user

    return role_checker


# --------------------------------------------------
# Student registration
# --------------------------------------------------

@router.post("/register/student", status_code=201)
def register_student(
    data: StudentRegister,
    db: Session = Depends(get_db)
):
    email = data.email.strip().lower()
    validate_email(email)

    existing_user = db.query(models.User).filter(
        models.User.email == email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="This email address is already registered."
        )

    otp = generate_otp()

    user = models.User(
        email=email,
        password_hash=hash_password(data.password),
        role=models.UserRole.student,
        is_active=False
    )

    user.student_profile = models.StudentProfile(
        full_name=data.full_name.strip(),
        university=(data.university or "").strip() or None
    )

    verification = models.EmailVerification(
        code_hash=bcrypt.hashpw(
            otp.encode("utf-8"),
            bcrypt.gensalt()
        ).decode("utf-8"),
        expires_at=datetime.utcnow() + timedelta(
            minutes=OTP_EXPIRE_MINUTES
        ),
        attempts=0,
        is_used=False
    )

    user_email = user.email
    user_verifications = verification

    try:
        db.add(user)
        db.flush()

        verification.user_id = user.id
        db.add(user_verifications)

        # Send the OTP before committing the registration.
        send_otp_email(user_email, otp)

        db.commit()

    except Exception:
        db.rollback()
        raise

    return {
        "message": "Registration successful. Please check your email for the OTP."
    }


# --------------------------------------------------
# Organization registration
# --------------------------------------------------

@router.post("/register/organization", status_code=201)
def register_organization(
    data: OrganizationRegister,
    db: Session = Depends(get_db)
):
    email = data.contact_email.strip().lower()
    validate_email(email)

    existing_user = db.query(models.User).filter(
        models.User.email == email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="This email address is already registered."
        )

    user = models.User(
        email=email,
        password_hash=hash_password(data.password),
        role=models.UserRole.organization,
        is_active=True
    )

    user.organization_profile = models.OrganizationProfile(
        name=data.organization_name.strip(),
        industry=data.industry,
        contact_email=email,
        approval_status=models.ReviewStatus.pending
    )

    try:
        db.add(user)
        notify_admins(db, f"New organization awaiting approval: {user.organization_profile.name}.")
        db.commit()

    except Exception:
        db.rollback()
        raise

    return {
        "message": "Organization registration submitted. Your account is pending admin approval."
    }


# --------------------------------------------------
# Verify student email OTP
# --------------------------------------------------

@router.post("/verify-email")
def verify_email(
    data: VerifyOTP,
    db: Session = Depends(get_db)
):
    email = data.email.strip().lower()

    user = db.query(models.User).filter(
        models.User.email == email,
        models.User.role == models.UserRole.student
    ).first()

    if not user:
        raise HTTPException(
            status_code=404,
            detail="Student account not found."
        )

    if user.is_active:
        return {"message": "Email is already verified."}

    verification = db.query(models.EmailVerification).filter(
        models.EmailVerification.user_id == user.id,
        models.EmailVerification.is_used == False
    ).order_by(
        models.EmailVerification.created_at.desc()
    ).first()

    if not verification:
        raise HTTPException(
            status_code=400,
            detail="No active verification code found."
        )

    if verification.expires_at < datetime.utcnow():
        raise HTTPException(
            status_code=400,
            detail="OTP has expired. Please register again."
        )

    if verification.attempts >= OTP_MAX_ATTEMPTS:
        raise HTTPException(
            status_code=429,
            detail="Too many incorrect attempts."
        )

    if not bcrypt.checkpw(
        data.otp.encode("utf-8"),
        verification.code_hash.encode("utf-8")
    ):
        verification.attempts += 1
        db.commit()

        raise HTTPException(
            status_code=400,
            detail="Incorrect OTP."
        )

    verification.is_used = True
    user.is_active = True

    db.commit()

    return {
        "message": "Email verified successfully. Your account is now active."
    }


# --------------------------------------------------
# Resend the email verification code
# --------------------------------------------------

RESEND_WAIT_SECONDS = 60


@router.post("/resend-otp")
def resend_otp(
    data: ResendOTP,
    db: Session = Depends(get_db)
):
    """Send a new code to a student who has not verified the email yet."""
    email = data.email.strip().lower()

    # The same answer is returned for every email, so this endpoint does not
    # reveal which emails are registered.
    answer = {
        "message": "If this account is waiting for verification, a new code has been sent."
    }

    user = db.query(models.User).filter(
        models.User.email == email,
        models.User.role == models.UserRole.student,
        models.User.is_active == False
    ).first()

    if not user:
        return answer

    # Only an account that never finished verification gets a new code.
    # (A student deactivated by an admin has a used code, so this stops here.)
    already_verified = db.query(models.EmailVerification).filter(
        models.EmailVerification.user_id == user.id,
        models.EmailVerification.is_used == True
    ).first()

    last = db.query(models.EmailVerification).filter(
        models.EmailVerification.user_id == user.id
    ).order_by(
        models.EmailVerification.created_at.desc()
    ).first()

    # No verification on file at all (for example a seeded account that an
    # administrator deactivated) also means: do not send a code.
    if already_verified or not last:
        return answer

    if last and last.created_at > datetime.utcnow() - timedelta(
        seconds=RESEND_WAIT_SECONDS
    ):
        raise HTTPException(
            status_code=429,
            detail="Please wait a minute before asking for another code."
        )

    otp = generate_otp()
    user_email = user.email

    try:
        db.query(models.EmailVerification).filter(
            models.EmailVerification.user_id == user.id,
            models.EmailVerification.is_used == False
        ).delete()

        db.add(models.EmailVerification(
            user_id=user.id,
            code_hash=bcrypt.hashpw(
                otp.encode("utf-8"),
                bcrypt.gensalt()
            ).decode("utf-8"),
            expires_at=datetime.utcnow() + timedelta(
                minutes=OTP_EXPIRE_MINUTES
            ),
            attempts=0,
            is_used=False
        ))
        db.flush()

        send_otp_email(user_email, otp)

        db.commit()

    except Exception:
        db.rollback()
        raise

    return answer


# --------------------------------------------------
# Login
# --------------------------------------------------

@router.post("/login")
def login(
    data: LoginRequest,
    db: Session = Depends(get_db)
):
    email = data.email.strip().lower()

    if len(_recent_failures(email)) >= MAX_LOGIN_FAILURES:
        raise HTTPException(
            status_code=429,
            detail="Too many failed login attempts. Please try again in 15 minutes."
        )

    user = db.query(models.User).filter(
        models.User.email == email
    ).first()

    if not user or not verify_password(
        data.password,
        user.password_hash
    ):
        LOGIN_FAILURES.setdefault(email, []).append(datetime.utcnow())
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password."
        )

    LOGIN_FAILURES.pop(email, None)

    if not user.is_active:
        # A student who has not verified the email still has an unused code.
        # Anyone else was deactivated by an administrator.
        waiting_for_code = db.query(models.EmailVerification).filter(
            models.EmailVerification.user_id == user.id,
            models.EmailVerification.is_used == False
        ).first()

        if waiting_for_code:
            raise HTTPException(
                status_code=403,
                detail="Please verify your email before logging in."
            )

        raise HTTPException(
            status_code=403,
            detail="Your account has been deactivated. Please contact the administrator."
        )

    token = create_access_token(user)

    return {
        "access_token": token,
        "token_type": "bearer",
        "user_id": user.id,
        "email": user.email,
        "role": user.role.value
    }


# --------------------------------------------------
# Current logged-in user
# --------------------------------------------------

@router.get("/me")
def get_my_account(
    current_user: models.User = Depends(get_current_user)
):
    return {
        "id": current_user.id,
        "email": current_user.email,
        "role": current_user.role.value
    }


# --------------------------------------------------
# Logout
# --------------------------------------------------

@router.post("/logout")
def logout(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    current_user: models.User = Depends(get_current_user)
):
    # The token is valid here (get_current_user checked it). Remember it so it
    # stops working immediately, even though it has not expired yet.
    payload = jwt.decode(
        credentials.credentials,
        JWT_SECRET_KEY,
        algorithms=[JWT_ALGORITHM]
    )
    _forget_old_revoked_tokens()
    if payload.get("jti"):
        REVOKED_TOKENS[payload["jti"]] = datetime.utcfromtimestamp(
            payload["exp"]
        )

    return {
        "message": "Logged out successfully."
    }
