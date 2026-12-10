"""Shared test setup.

The tests always use a throw-away SQLite file, never the real MySQL database,
so they can be run safely on any laptop:  python -m pytest
"""
import os
import tempfile

# These must be set BEFORE the app is imported.
_tmp = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/test_bloom.db"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-for-pytest-only"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import models  # noqa: E402
from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.routers.auth import hash_password  # noqa: E402

PASSWORD = "Demo@1234"


@pytest.fixture(autouse=True)
def fresh_database():
    """Empty tables before every test."""
    from app.routers import auth as auth_module

    auth_module.LOGIN_FAILURES.clear()
    auth_module.REVOKED_TOKENS.clear()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def db():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def sent_codes(monkeypatch):
    """Replaces the real email sending. Maps email -> last code that was sent."""
    codes = {}

    def fake_send(receiver_email, otp):
        codes[receiver_email] = otp

    monkeypatch.setattr("app.routers.auth.send_otp_email", fake_send)
    return codes


@pytest.fixture
def make_user(db):
    """Creates a user (and the matching profile) directly in the database."""

    def _make(email, role="student", active=True, name="Test User"):
        user = models.User(
            email=email,
            password_hash=hash_password(PASSWORD),
            role=models.UserRole(role),
            is_active=active,
        )
        if role == "student":
            user.student_profile = models.StudentProfile(full_name=name)
        elif role == "organization":
            user.organization_profile = models.OrganizationProfile(
                name=name,
                approval_status=models.ReviewStatus.approved,
            )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    return _make


@pytest.fixture
def login(client):
    """Logs in and returns the Authorization header."""

    def _login(email, password=PASSWORD):
        response = client.post(
            "/auth/login", json={"email": email, "password": password}
        )
        assert response.status_code == 200, response.text
        return {"Authorization": f"Bearer {response.json()['access_token']}"}

    return _login
