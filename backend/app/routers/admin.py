
"""Admin features for Bloom.

Owner: Ghofrane.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import (
    OrganizationProfile,
    ReviewStatus,
    User,
    UserRole,
)
router = APIRouter(
    prefix="/admin",
    tags=["Admin"]
)


# ---------- Authentication dependency ----------


from .auth import require_roles
from ..models import Notification, NotificationType
from ..notifications import notify

get_current_admin = require_roles(UserRole.admin)



# ---------- View pending organizations ----------

@router.get("/organizations/pending")
def list_pending_organizations(
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    organizations = (
        db.query(OrganizationProfile)
        .options(joinedload(OrganizationProfile.user))
        .filter(
            OrganizationProfile.approval_status
            == ReviewStatus.pending
        )
        .order_by(OrganizationProfile.created_at.desc())
        .all()
    )

    return [
        {
            "user_id": org.user_id,
            "name": org.name,
            "email": org.user.email,
            "industry": org.industry,
            "contact_email": org.contact_email or org.user.email,
            "logo_url": org.logo_url,
            "description": org.description,
            "website": org.website,
            "city": org.city,
            "approval_status": org.approval_status,
            "created_at": org.created_at
        }
        for org in organizations
    ]


# ---------- Approve or reject organizations ----------

from datetime import datetime, timezone
from fastapi import Path
from pydantic import BaseModel, Field


class OrganizationReview(BaseModel):
    decision: ReviewStatus
    rejection_reason: str | None = Field(
        default=None,
        max_length=255
    )


@router.patch("/organizations/{organization_id}/review")
def review_organization(
    data: OrganizationReview,
    organization_id: int = Path(ge=1),
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    if data.decision not in {
        ReviewStatus.approved,
        ReviewStatus.rejected
    }:
        raise HTTPException(
            status_code=422,
            detail="Decision must be approved or rejected"
        )

    if (
        data.decision == ReviewStatus.rejected
        and not (data.rejection_reason or "").strip()
    ):
        raise HTTPException(
            status_code=422,
            detail="Rejection reason is required"
        )

    organization = db.get(
        OrganizationProfile,
        organization_id
    )

    if organization is None:
        raise HTTPException(
            status_code=404,
            detail="Organization not found"
        )

    if organization.approval_status != ReviewStatus.pending:
        raise HTTPException(
            status_code=409,
            detail="Only pending organizations can be reviewed"
        )

    organization.approval_status = data.decision
    organization.reviewed_by = current_user.id
    organization.reviewed_at = datetime.now(timezone.utc).replace(
        tzinfo=None
    )
    organization.rejection_reason = (
        data.rejection_reason.strip()
        if data.decision == ReviewStatus.rejected
        else None
    )

    if data.decision == ReviewStatus.approved:
        notify(
            db, organization.user_id, NotificationType.approval_update,
            "Your organization has been approved. You can now post opportunities."
        )
    else:
        notify(
            db, organization.user_id, NotificationType.approval_update,
            "Your organization was not approved. Reason: "
            + organization.rejection_reason
        )

    db.commit()
    db.refresh(organization)

    return {
        "message": "Organization review completed",
        "organization_id": organization.user_id,
        "status": organization.approval_status
    }



# ---------- View pending opportunities ----------

from ..models import Opportunity


@router.get("/opportunities/pending")
def list_pending_opportunities(
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    opportunities = (
        db.query(Opportunity)
        .options(joinedload(Opportunity.organization))
        .filter(
            Opportunity.status == ReviewStatus.pending
        )
        .order_by(Opportunity.created_at.desc())
        .all()
    )

    return [
        {
            "id": opportunity.id,
            "organization_id": opportunity.organization_id,
            "organization_name": opportunity.organization.name,
            "is_online": opportunity.is_online,
            "requires_application": opportunity.requires_application,
            "max_team_size": opportunity.max_team_size,
            "image_url": opportunity.image_url,
            "title": opportunity.title,
            "description": opportunity.description,
            "type": opportunity.type,
            "city": opportunity.city,
            "start_date": opportunity.start_date,
            "end_date": opportunity.end_date,
            "application_deadline": opportunity.application_deadline,
            "status": opportunity.status,
            "required_skills": sorted(s.name for s in opportunity.skills),
            "interests": sorted(i.name for i in opportunity.interests),
            "created_at": opportunity.created_at
        }
        for opportunity in opportunities
    ]


# ---------- Approve or reject opportunities ----------

class OpportunityReview(BaseModel):
    decision: ReviewStatus
    rejection_reason: str | None = Field(
        default=None,
        max_length=255
    )


@router.patch("/opportunities/{opportunity_id}/review")
def review_opportunity(
    data: OpportunityReview,
    opportunity_id: int = Path(ge=1),
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    if data.decision not in {
        ReviewStatus.approved,
        ReviewStatus.rejected
    }:
        raise HTTPException(
            status_code=422,
            detail="Decision must be approved or rejected"
        )

    if (
        data.decision == ReviewStatus.rejected
        and not (data.rejection_reason or "").strip()
    ):
        raise HTTPException(
            status_code=422,
            detail="Rejection reason is required"
        )

    opportunity = db.get(Opportunity, opportunity_id)

    if opportunity is None:
        raise HTTPException(
            status_code=404,
            detail="Opportunity not found"
        )

    if opportunity.status != ReviewStatus.pending:
        raise HTTPException(
            status_code=409,
            detail="Only pending opportunities can be reviewed"
        )

    if data.decision == ReviewStatus.approved:
        organization = db.get(
            OrganizationProfile,
            opportunity.organization_id
        )

        if (
            organization is None
            or organization.approval_status != ReviewStatus.approved
        ):
            raise HTTPException(
                status_code=409,
                detail="Organization must be approved first"
            )

    opportunity.status = data.decision
    opportunity.reviewed_by = current_user.id
    opportunity.reviewed_at = datetime.now(timezone.utc).replace(
        tzinfo=None
    )
    opportunity.rejection_reason = (
        data.rejection_reason.strip()
        if data.decision == ReviewStatus.rejected
        else None
    )

    if data.decision == ReviewStatus.approved:
        notify(
            db, opportunity.organization_id, NotificationType.approval_update,
            f'Your opportunity "{opportunity.title}" was approved and is now public.',
            opportunity.id
        )
    else:
        notify(
            db, opportunity.organization_id, NotificationType.approval_update,
            f'Your opportunity "{opportunity.title}" was rejected. Reason: '
            + opportunity.rejection_reason,
            opportunity.id
        )

    db.commit()
    db.refresh(opportunity)

    return {
        "message": "Opportunity review completed",
        "opportunity_id": opportunity.id,
        "status": opportunity.status
    }



# ---------- View registered users ----------

from ..models import UserRole


@router.get("/users")
def list_users(
    role: UserRole | None = None,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    query = db.query(User).options(
        joinedload(User.student_profile), joinedload(User.organization_profile)
    )

    if role is not None:
        query = query.filter(User.role == role)

    users = query.order_by(User.id).all()

    return [
        {
            "id": user.id,
            "email": user.email,
            "name": (user.student_profile.full_name if user.student_profile else
                     user.organization_profile.name if user.organization_profile else None),
            "role": user.role,
            "is_active": user.is_active,
            "created_at": user.created_at
        }
        for user in users
    ]


# ---------- Read-only account profile for administrators ----------

@router.get("/users/{user_id}/profile")
def get_user_profile(
    user_id: int = Path(ge=1),
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    result = {"id": user.id, "email": user.email, "role": user.role,
              "is_active": user.is_active, "created_at": user.created_at,
              "profile": None}
    if user.student_profile is not None:
        p = user.student_profile
        result["profile"] = {
            "name": p.full_name, "university": p.university, "major": p.major,
            "year_level": p.year_level, "city": p.city, "bio": p.bio,
            "github_url": p.github_url, "linkedin_url": p.linkedin_url,
            "photo_url": p.photo_url, "looking_for_team": p.looking_for_team,
            "skills": sorted(s.name for s in p.skills),
            "interests": sorted(i.name for i in p.interests),
        }
    elif user.organization_profile is not None:
        p = user.organization_profile
        result["profile"] = {
            "name": p.name, "description": p.description, "website": p.website,
            "industry": p.industry, "contact_email": p.contact_email or user.email,
            "city": p.city, "logo_url": p.logo_url,
            "approval_status": p.approval_status, "rejection_reason": p.rejection_reason,
        }
    return result


# ---------- Activate or deactivate accounts ----------

class UserStatusUpdate(BaseModel):
    is_active: bool


@router.patch("/users/{user_id}/status")
def update_user_status(
    data: UserStatusUpdate,
    user_id: int = Path(ge=1),
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    user = db.get(User, user_id)

    if user is None:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    if user.id == current_user.id and not data.is_active:
        raise HTTPException(
            status_code=403,
            detail="You cannot deactivate your own account"
        )

    user.is_active = data.is_active

    db.commit()
    db.refresh(user)

    return {
        "message": "User account status updated successfully",
        "user_id": user.id,
        "is_active": user.is_active
    }


@router.get("/notifications")
def get_admin_notifications(
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    items = db.query(Notification).filter(
        Notification.user_id == current_user.id
    ).order_by(Notification.created_at.desc(), Notification.id.desc()).all()
    return [
        {"notification_id": n.id, "type": n.type.value, "message": n.message,
         "opportunity_id": n.opportunity_id, "is_read": n.is_read,
         "created_at": n.created_at}
        for n in items
    ]


@router.patch("/notifications/{notification_id}/read")
def mark_admin_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    notification = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.user_id == current_user.id,
    ).first()
    if notification is None:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notification.is_read = True
    db.commit()
    return {"message": "Notification marked as read."}
