"""M02: organization profile, validation and access control."""
from app import models


def test_approved_organization_can_update_own_profile(client, db, make_user, login):
    org = make_user("profile@bloom.test", role="organization", name="Original Organization")
    other = make_user("other@bloom.test", role="organization", name="Other Organization")
    headers = login("profile@bloom.test")
    initial = client.get("/organizations/me/profile", headers=headers)
    assert initial.status_code == 200
    assert initial.json()["email"] == "profile@bloom.test"
    logo = "/uploads/" + "a" * 32 + ".png"
    payload = {"name": "Updated Organization", "description": "Updated description", "city": "Riyadh", "website": "https://example.com", "logo_url": logo}
    result = client.put("/organizations/me/profile", json=payload, headers=headers)
    assert result.status_code == 200, result.text
    saved = client.get("/organizations/me/profile", headers=headers).json()
    assert all(saved[key] == value for key, value in payload.items())
    assert saved["user_id"] == org.id
    db.expire_all()
    assert db.get(models.OrganizationProfile, other.id).name == "Other Organization"
    removed = client.put("/organizations/me/profile", json={"logo_url": None}, headers=headers)
    assert removed.status_code == 200 and removed.json()["logo_url"] is None


def test_unapproved_organizations_cannot_update_profile(client, db, make_user, login):
    for status in (models.ReviewStatus.pending, models.ReviewStatus.rejected):
        email = f"{status.value}@bloom.test"
        org = make_user(email, role="organization", name="Original Organization")
        org.organization_profile.approval_status = status
        db.commit()
        headers = login(email)
        response = client.put("/organizations/me/profile", json={"name": "Unauthorized change"}, headers=headers)
        assert response.status_code == 403, response.text
        assert client.get("/organizations/me/profile", headers=headers).json()["name"] == "Original Organization"


def test_profile_rejects_invalid_name_logo_and_student_access(client, make_user, login):
    make_user("profile@bloom.test", role="organization")
    make_user("student@bloom.test")
    h = login("profile@bloom.test")
    for invalid in ({"name": "   "}, {"logo_url": "https://example.com/invalid.png"}):
        assert client.put("/organizations/me/profile", json=invalid, headers=h).status_code == 422
    student = login("student@bloom.test")
    assert client.get("/organizations/me/profile", headers=student).status_code == 403
    assert client.put("/organizations/me/profile", json={"name": "Not permitted"}, headers=student).status_code == 403
