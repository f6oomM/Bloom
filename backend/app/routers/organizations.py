
"""Organization features for Bloom.

Owner: Ghofrane.
"""

import re

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, field_validator
from ..image_url import check_image_url
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import OrganizationProfile, ReviewStatus

router = APIRouter(
    prefix="/organizations",
    tags=["Organizations"]
)


class OrganizationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: int
    name: str
    description: str | None
    website: str | None
    city: str | None
    logo_url: str | None
    approval_status: ReviewStatus




# ---------- Organization opportunity creation ----------

from datetime import datetime, timezone
from pydantic import Field
from ..models import Opportunity, OpportunityType, Skill, Interest


class OpportunityCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1)
    type: OpportunityType
    city: str | None = Field(default=None, max_length=100)
    image_url: str | None = Field(default=None, max_length=255)
    is_online: bool = False
    start_date: datetime | None = None
    end_date: datetime | None = None
    application_deadline: datetime | None = None
    requires_application: bool = True
    max_team_size: int | None = Field(
        default=None, ge=1, le=32767
    )

    skill_ids: list[int] | None = Field(default=None, max_length=200)
    interest_ids: list[int] | None = Field(default=None, max_length=200)

    @field_validator("image_url")
    @classmethod
    def _check_image_url(cls, value):
        return check_image_url(value)



# ---------- Opportunity date validation ----------

from fastapi import HTTPException


def validate_opportunity_dates(data: OpportunityCreate):
    # The database and existing application checks use naive UTC timestamps.
    for field in ("start_date", "end_date", "application_deadline"):
        value = getattr(data, field)
        if value is None:
            raise HTTPException(status_code=422, detail=f"{field.replace('_', ' ').capitalize()} is required")
        if value.tzinfo is not None:
            setattr(data, field, value.astimezone(timezone.utc).replace(tzinfo=None))
    if data.end_date < data.start_date:
        raise HTTPException(status_code=422, detail="End date cannot be earlier than start date")
    if data.application_deadline > data.start_date:
        raise HTTPException(status_code=422, detail="Application deadline cannot be after start date")
    data.title = data.title.strip()
    data.description = data.description.strip()
    data.city = data.city.strip() or None if data.city else None
    if not data.title or not data.description:
        raise HTTPException(status_code=422, detail="Title and description are required")
    if not data.is_online and not data.city:
        raise HTTPException(status_code=422, detail="City is required for an in-person opportunity")


# ---------- Create opportunity endpoint ----------

from fastapi import status
from ..models import User



from .auth import require_roles
from ..models import NotificationType
from ..notifications import notify, notify_admins
from ..models import UserRole

get_current_organization = require_roles(UserRole.organization)



@router.get("/opportunity-options")
def opportunity_options(
    current_user: User = Depends(get_current_organization),
    db: Session = Depends(get_db),
):
    return {
        "skills": [{"id": item.id, "name": item.name} for item in db.query(Skill).order_by(Skill.name).all()],
        "interests": [{"id": item.id, "name": item.name} for item in db.query(Interest).order_by(Interest.name).all()],
    }


def resolve_opportunity_options(db, model, ids, label):
    if ids is None:
        return None
    ids = set(ids)
    items = db.query(model).filter(model.id.in_(ids)).all() if ids else []
    if len(items) != len(ids):
        raise HTTPException(status_code=422, detail=f"Unknown {label} selected")
    return items


@router.post("/opportunities", status_code=status.HTTP_201_CREATED)
def create_opportunity(
    data: OpportunityCreate,
    current_user: User = Depends(get_current_organization),
    db: Session = Depends(get_db)
):
    organization = db.get(OrganizationProfile, current_user.id)

    if organization is None:
        raise HTTPException(
            status_code=404,
            detail="Organization profile not found"
        )

    if organization.approval_status != ReviewStatus.approved:
        raise HTTPException(
            status_code=403,
            detail="Organization is not approved"
        )

    validate_opportunity_dates(data)

    skills = resolve_opportunity_options(db, Skill, data.skill_ids, "skill")
    interests = resolve_opportunity_options(db, Interest, data.interest_ids, "interest")
    opportunity = Opportunity(
        **data.model_dump(exclude={"skill_ids", "interest_ids"}),
        organization_id=current_user.id,
        status=ReviewStatus.pending
    )

    opportunity.skills = skills or []
    opportunity.interests = interests or []
    db.add(opportunity)
    db.flush()
    notify_admins(db, f"New opportunity awaiting review: {opportunity.title}.", opportunity.id)
    db.commit()
    db.refresh(opportunity)

    return {
        "message": "Opportunity submitted for admin approval",
        "opportunity_id": opportunity.id,
        "status": opportunity.status
    }


# ---------- View organization's opportunities ----------

@router.get("/me/opportunities")
def list_my_opportunities(
    current_user: User = Depends(get_current_organization),
    db: Session = Depends(get_db)
):
    organization = db.get(
        OrganizationProfile,
        current_user.id
    )

    if organization is None:
        raise HTTPException(
            status_code=404,
            detail="Organization profile not found"
        )

    opportunities = (
        db.query(Opportunity)
        .filter(Opportunity.organization_id == current_user.id)
        .order_by(Opportunity.created_at.desc())
        .all()
    )

    return [
        {
            "id": opportunity.id,
            "title": opportunity.title,
            "description": opportunity.description,
            "type": opportunity.type,
            "city": opportunity.city,
            "image_url": opportunity.image_url,
            "start_date": opportunity.start_date,
            "end_date": opportunity.end_date,
            "application_deadline": opportunity.application_deadline,
            "is_online": opportunity.is_online,
            "requires_application": opportunity.requires_application,
            "max_team_size": opportunity.max_team_size,
            "status": opportunity.status,
            "skill_ids": sorted(s.id for s in opportunity.skills),
            "interest_ids": sorted(i.id for i in opportunity.interests),
            "required_skills": sorted(s.name for s in opportunity.skills),
            "interests": sorted(i.name for i in opportunity.interests),
            "rejection_reason": opportunity.rejection_reason
        }
        for opportunity in opportunities
    ]


# ---------- Edit an organization's opportunity ----------

from fastapi import Path


@router.put("/me/opportunities/{opportunity_id}")
def update_my_opportunity(
    data: OpportunityCreate,
    opportunity_id: int = Path(ge=1),
    current_user: User = Depends(get_current_organization),
    db: Session = Depends(get_db)
):
    opportunity = db.get(Opportunity, opportunity_id)

    if (
        opportunity is None
        or opportunity.organization_id != current_user.id
    ):
        raise HTTPException(
            status_code=404,
            detail="Opportunity not found"
        )

    organization = db.get(
        OrganizationProfile,
        current_user.id
    )

    if (
        organization is None
        or organization.approval_status != ReviewStatus.approved
    ):
        raise HTTPException(
            status_code=403,
            detail="Organization is not approved"
        )

    validate_opportunity_dates(data)

    skills = resolve_opportunity_options(db, Skill, data.skill_ids, "skill")
    interests = resolve_opportunity_options(db, Interest, data.interest_ids, "interest")
    for field, value in data.model_dump(exclude={"skill_ids", "interest_ids"}).items():
        setattr(opportunity, field, value)
    if skills is not None:
        opportunity.skills = skills
    if interests is not None:
        opportunity.interests = interests

    # Edited opportunities must be reviewed again.
    was_pending = opportunity.status == ReviewStatus.pending
    opportunity.status = ReviewStatus.pending
    opportunity.reviewed_by = None
    opportunity.reviewed_at = None
    opportunity.rejection_reason = None

    if not was_pending:
        notify_admins(db, f"Updated opportunity awaiting review: {opportunity.title}.", opportunity.id)
    db.commit()
    db.refresh(opportunity)

    return {
        "message": "Opportunity updated and submitted for approval",
        "opportunity_id": opportunity.id,
        "status": opportunity.status
    }


# ---------- Close applications without deleting the opportunity ----------

@router.patch("/me/opportunities/{opportunity_id}/close")
def close_my_opportunity(
    opportunity_id: int = Path(ge=1),
    current_user: User = Depends(get_current_organization),
    db: Session = Depends(get_db),
):
    organization = db.get(OrganizationProfile, current_user.id)
    if organization is None or organization.approval_status != ReviewStatus.approved:
        raise HTTPException(status_code=403, detail="Organization is not approved")
    opportunity = db.get(Opportunity, opportunity_id)
    if opportunity is None or opportunity.organization_id != current_user.id:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    if opportunity.status != ReviewStatus.approved:
        raise HTTPException(status_code=409, detail="Only approved opportunities can be closed")
    if not opportunity.requires_application:
        raise HTTPException(status_code=409, detail="This opportunity does not accept applications")
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    if opportunity.application_deadline is None or opportunity.application_deadline > now:
        opportunity.application_deadline = now
        db.commit()
        db.refresh(opportunity)
    return {"message": "Applications closed successfully", "application_deadline": opportunity.application_deadline}


# ---------- Delete an organization's opportunity ----------

@router.delete("/me/opportunities/{opportunity_id}")
def delete_my_opportunity(
    opportunity_id: int = Path(ge=1),
    current_user: User = Depends(get_current_organization),
    db: Session = Depends(get_db)
):
    organization = db.get(
        OrganizationProfile,
        current_user.id
    )

    if (
        organization is None
        or organization.approval_status != ReviewStatus.approved
    ):
        raise HTTPException(
            status_code=403,
            detail="Organization is not approved"
        )

    opportunity = db.get(Opportunity, opportunity_id)

    if (
        opportunity is None
        or opportunity.organization_id != current_user.id
    ):
        raise HTTPException(
            status_code=404,
            detail="Opportunity not found"
        )

    db.delete(opportunity)
    db.commit()

    return {
        "message": "Opportunity deleted successfully"
    }


# ---------- View student applications ----------

from ..models import Application, StudentProfile


@router.get("/me/opportunities/{opportunity_id}/applications")
def list_opportunity_applications(
    opportunity_id: int = Path(ge=1),
    current_user: User = Depends(get_current_organization),
    db: Session = Depends(get_db)
):
    opportunity = db.get(Opportunity, opportunity_id)

    if (
        opportunity is None
        or opportunity.organization_id != current_user.id
    ):
        raise HTTPException(
            status_code=404,
            detail="Opportunity not found"
        )

    applications = (
        db.query(Application, StudentProfile)
        .join(
            StudentProfile,
            Application.student_id == StudentProfile.user_id
        )
        .filter(Application.opportunity_id == opportunity_id)
        .order_by(Application.applied_at.desc())
        .all()
    )

    return [
        {
            "application_id": application.id,
            "student_id": student.user_id,
            "student_name": student.full_name,
            "university": student.university,
            "major": student.major,
            "message": application.message,
            "status": application.status,
            "applied_at": application.applied_at
        }
        for application, student in applications
    ]


@router.get("/me/applications/{application_id}/student-profile")
def get_applicant_profile(
    application_id: int = Path(ge=1),
    current_user: User = Depends(get_current_organization),
    db: Session = Depends(get_db),
):
    application = db.get(Application, application_id)
    if application is None:
        raise HTTPException(status_code=404, detail="Application not found")
    opportunity = db.get(Opportunity, application.opportunity_id)
    if opportunity is None or opportunity.organization_id != current_user.id:
        raise HTTPException(status_code=404, detail="Application not found")
    organization = db.get(OrganizationProfile, current_user.id)
    if organization is None or organization.approval_status != ReviewStatus.approved:
        raise HTTPException(status_code=403, detail="Organization approval required")
    student = db.get(StudentProfile, application.student_id)
    if student is None:
        raise HTTPException(status_code=404, detail="Student profile not found")
    return {
        "application_id": application.id,
        "student_id": student.user_id,
        "full_name": student.full_name,
        "university": student.university,
        "major": student.major,
        "year_level": student.year_level,
        "city": student.city,
        "bio": student.bio,
        "github_url": student.github_url,
        "linkedin_url": student.linkedin_url,
        "photo_url": student.photo_url,
        "skills": sorted(skill.name for skill in student.skills),
        "interests": sorted(interest.name for interest in student.interests),
        "message": application.message,
        "opportunity_title": opportunity.title,
    }


# ---------- Update student application status ----------

from pydantic import Field
from ..models import ApplicationStatus


class ApplicationStatusUpdate(BaseModel):
    status: ApplicationStatus


@router.patch("/me/applications/{application_id}/status")
def update_application_status(
    data: ApplicationStatusUpdate,
    application_id: int = Path(ge=1),
    current_user: User = Depends(get_current_organization),
    db: Session = Depends(get_db)
):
    application = db.get(Application, application_id)

    if application is None:
        raise HTTPException(
            status_code=404,
            detail="Application not found"
        )

    opportunity = db.get(
        Opportunity,
        application.opportunity_id
    )

    if (
        opportunity is None
        or opportunity.organization_id != current_user.id
    ):
        raise HTTPException(
            status_code=404,
            detail="Application not found"
        )

    allowed_statuses = {
        ApplicationStatus.under_review,
        ApplicationStatus.accepted,
        ApplicationStatus.rejected
    }

    if data.status not in allowed_statuses:
        raise HTTPException(
            status_code=422,
            detail="Organizations can only set under_review, accepted, or rejected"
        )

    application.status = data.status
    application.status_updated_at = datetime.utcnow()

    notify(
        db, application.student_id, NotificationType.application_update,
        f'Your application for "{opportunity.title}" is now: '
        + data.status.value.replace("_", " "),
        opportunity.id
    )

    db.commit()
    db.refresh(application)

    return {
        "message": "Application status updated successfully",
        "application_id": application.id,
        "status": application.status
    }


@router.get("/{organization_id}", response_model=OrganizationResponse)
def get_organization(
    organization_id: int,
    db: Session = Depends(get_db)
):
    organization = db.get(OrganizationProfile, organization_id)

    if organization is None:
        raise HTTPException(
            status_code=404,
            detail="Organization not found"
        )

    if organization.approval_status != ReviewStatus.approved:
        raise HTTPException(
            status_code=404,
            detail="Organization not found"
        )

    return organization

# --------------------------------------------------
# Organization notifications (approval results)
# --------------------------------------------------

@router.get("/me/notifications")
def get_my_notifications(
    current_user: User = Depends(get_current_organization),
    db: Session = Depends(get_db)
):
    from ..models import Notification

    notifications = db.query(Notification).filter(
        Notification.user_id == current_user.id
    ).order_by(
        Notification.created_at.desc(),
        Notification.id.desc()
    ).all()

    return [
        {
            "notification_id": n.id,
            "type": n.type.value,
            "message": n.message,
            "opportunity_id": n.opportunity_id,
            "is_read": n.is_read,
            "created_at": n.created_at
        }
        for n in notifications
    ]


@router.patch("/me/notifications/{notification_id}/read")
def mark_my_notification_as_read(
    notification_id: int,
    current_user: User = Depends(get_current_organization),
    db: Session = Depends(get_db),
):
    from ..models import Notification

    notification = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.user_id == current_user.id,
    ).first()
    if notification is None:
        raise HTTPException(status_code=404, detail="Notification not found.")

    notification.is_read = True
    db.commit()
    return {"message": "Notification marked as read."}


# --------------------------------------------------
# Organization profile (view and edit)
# --------------------------------------------------

class OrganizationProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    industry: str | None = Field(default=None, max_length=100)
    contact_email: str | None = Field(default=None, max_length=255)
    description: str | None = None
    website: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=100)
    logo_url: str | None = Field(default=None, max_length=255)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value):
        if value is not None:
            value = value.strip()
            if len(value) < 2:
                raise ValueError("Organization name must contain at least 2 characters.")
        return value

    @field_validator("industry")
    @classmethod
    def validate_industry(cls, value):
        if value is None:
            return None
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Industry must contain at least 2 characters.")
        return value

    @field_validator("contact_email")
    @classmethod
    def validate_contact_email(cls, value):
        if value is None:
            return None
        value = value.strip()
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
            raise ValueError("Please enter a valid contact email address.")
        return value

    @field_validator("logo_url")
    @classmethod
    def validate_logo(cls, value):
        return check_image_url(value)


def _profile_json(org):
    return {
        "user_id": org.user_id,
        "email": org.user.email,
        "industry": org.industry,
        "contact_email": org.contact_email or org.user.email,
        "name": org.name,
        "description": org.description,
        "website": org.website,
        "city": org.city,
        "logo_url": org.logo_url,
        "approval_status": org.approval_status,
    }


@router.get("/me/profile")
def get_my_organization_profile(
    current_user: User = Depends(get_current_organization),
    db: Session = Depends(get_db)
):
    org = db.get(OrganizationProfile, current_user.id)

    if org is None:
        raise HTTPException(
            status_code=404,
            detail="Organization profile not found"
        )

    return _profile_json(org)


@router.put("/me/profile")
def update_my_organization_profile(
    data: OrganizationProfileUpdate,
    current_user: User = Depends(get_current_organization),
    db: Session = Depends(get_db)
):
    org = db.get(OrganizationProfile, current_user.id)

    if org is None:
        raise HTTPException(
            status_code=404,
            detail="Organization profile not found"
        )

    if org.approval_status != ReviewStatus.approved:
        raise HTTPException(status_code=403, detail="Your organization must be approved before you can update its profile.")

    for field, value in data.model_dump(exclude_unset=True).items():
        if field == "name" and value is None:
            continue
        setattr(org, field, value)

    db.commit()
    db.refresh(org)

    return {
        "message": "Organization profile updated successfully",
        **_profile_json(org)
    }
