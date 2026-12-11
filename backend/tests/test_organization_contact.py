"""Organization registration and contact details, independent of login identity."""
from app import models


def test_registration_persists_industry_and_contact(client, db, make_user, login):
    make_user("admin@bloom.test", role="admin")
    payload = {"organization_name": "QA Contact Org", "industry": "Technology", "contact_email": "contact-org@bloom.test", "password": "Demo@1234"}
    result = client.post("/auth/register/organization", json=payload)
    assert result.status_code == 201, result.text
    user = db.query(models.User).filter_by(email=payload["contact_email"]).one()
    assert user.organization_profile.industry == "Technology"
    assert user.organization_profile.contact_email == payload["contact_email"]
    admin = login("admin@bloom.test")
    org = next(x for x in client.get("/admin/organizations/pending", headers=admin).json() if x["user_id"] == user.id)
    assert org["industry"] == "Technology"
    assert org["contact_email"] == payload["contact_email"]
    profile = client.get(f"/admin/users/{user.id}/profile", headers=admin).json()["profile"]
    assert profile["industry"] == "Technology"


def test_edit_contact_does_not_change_login_or_other_org(client, db, make_user, login):
    org = make_user("owner@bloom.test", role="organization")
    other = make_user("other@bloom.test", role="organization")
    oid, other_id = org.id, other.id
    h = login("owner@bloom.test")
    assert client.get("/organizations/me/profile", headers=h).json()["contact_email"] == "owner@bloom.test"
    payload = {"industry": "Education", "contact_email": "new-contact@example.com"}
    result = client.put("/organizations/me/profile", headers=h, json=payload)
    assert result.status_code == 200, result.text
    saved = client.get("/organizations/me/profile", headers=h).json()
    assert all(saved[k] == v for k, v in payload.items())
    assert saved["email"] == "owner@bloom.test"
    db.expire_all()
    assert db.get(models.User, oid).email == "owner@bloom.test"
    assert db.get(models.OrganizationProfile, other_id).contact_email is None
    assert login("owner@bloom.test")
    assert client.post("/auth/login", json={"email": "new-contact@example.com", "password": "Demo@1234"}).status_code == 401


def test_invalid_contact_and_unapproved_edit_rejected(client, db, make_user, login):
    org = make_user("org@bloom.test", role="organization")
    h = login("org@bloom.test")
    for invalid in ({"contact_email": "not-an-email"}, {"industry": "  "}):
        assert client.put("/organizations/me/profile", headers=h, json=invalid).status_code == 422
    org.organization_profile.approval_status = models.ReviewStatus.rejected
    db.commit()
    assert client.put("/organizations/me/profile", headers=h, json={"industry": "Education"}).status_code == 403


def test_registration_rejects_blank_industry(client):
    result = client.post("/auth/register/organization", json={"organization_name": "QA Org", "industry": "  ", "contact_email": "blank@bloom.test", "password": "Demo@1234"})
    assert result.status_code == 422
