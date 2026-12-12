"""Notifications are created when something important happens."""
from datetime import datetime, timedelta

from app import models


def make_opportunity(db, org_id, status="approved"):
    opp = models.Opportunity(
        organization_id=org_id,
        title="Test Hackathon",
        description="Desc",
        type=models.OpportunityType.hackathon,
        application_deadline=datetime.utcnow() + timedelta(days=30),
        status=models.ReviewStatus(status),
    )
    db.add(opp)
    db.commit()
    db.refresh(opp)
    return opp


def notes(client, headers, url):
    response = client.get(url, headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def test_student_is_notified_when_application_status_changes(
    client, db, make_user, login
):
    org = make_user("org@bloom.test", role="organization")
    student = make_user("stu@bloom.test")
    opp = make_opportunity(db, org.id)

    s_headers = login("stu@bloom.test")
    o_headers = login("org@bloom.test")

    applied = client.post(
        "/students/applications",
        json={"opportunity_id": opp.id},
        headers=s_headers,
    )
    assert applied.status_code == 201, applied.text
    app_id = db.query(models.Application).one().id

    changed = client.patch(
        f"/organizations/me/applications/{app_id}/status",
        json={"status": "accepted"},
        headers=o_headers,
    )
    assert changed.status_code == 200, changed.text

    result = notes(client, s_headers, "/students/notifications")
    assert len(result) == 1
    assert result[0]["type"] == "application_update"
    assert "accepted" in result[0]["message"]
    assert student.id  # student exists


def test_team_leader_is_notified_of_join_request(client, db, make_user, login):
    org = make_user("org@bloom.test", role="organization")
    make_user("leader@bloom.test", name="Lina Leader")
    make_user("member@bloom.test", name="Mona Member")
    opp = make_opportunity(db, org.id)

    l_headers = login("leader@bloom.test")
    m_headers = login("member@bloom.test")

    team = client.post(
        "/students/teams",
        json={"opportunity_id": opp.id, "name": "Team A", "max_members": 4},
        headers=l_headers,
    )
    assert team.status_code == 201, team.text
    team_id = team.json().get("team_id") or db.query(models.Team).one().id

    joined = client.post(
        f"/students/teams/{team_id}/join-requests",
        json={"message": "Hi"},
        headers=m_headers,
    )
    assert joined.status_code == 201, joined.text

    result = notes(client, l_headers, "/students/notifications")
    assert len(result) == 1
    assert result[0]["type"] == "team_request"
    assert "Mona Member" in result[0]["message"]


def test_organization_is_notified_when_admin_reviews(
    client, db, make_user, login
):
    make_user("admin@bloom.test", role="admin")
    org = make_user("org@bloom.test", role="organization")
    org.organization_profile.approval_status = models.ReviewStatus.pending
    db.commit()
    a_headers = login("admin@bloom.test")
    o_headers = login("org@bloom.test")

    review = client.patch(
        f"/admin/organizations/{org.id}/review",
        json={"decision": "approved"},
        headers=a_headers,
    )
    assert review.status_code == 200, review.text

    opp = make_opportunity(db, org.id, status="pending")
    review = client.patch(
        f"/admin/opportunities/{opp.id}/review",
        json={"decision": "rejected", "rejection_reason": "Too vague"},
        headers=a_headers,
    )
    assert review.status_code == 200, review.text

    result = notes(client, o_headers, "/organizations/me/notifications")
    assert len(result) == 2
    assert all(n["type"] == "approval_update" for n in result)
    assert "rejected" in result[0]["message"]
    assert "Too vague" in result[0]["message"]
    assert "approved" in result[1]["message"]


def test_organization_is_notified_of_new_application(client, db, make_user, login):
    org = make_user("owner@bloom.test", role="organization")
    make_user("other@bloom.test", role="organization")
    make_user("applicant@bloom.test")
    opp = make_opportunity(db, org.id)
    s_headers = login("applicant@bloom.test")
    o_headers = login("owner@bloom.test")
    other_headers = login("other@bloom.test")

    applied = client.post(
        "/students/applications", json={"opportunity_id": opp.id}, headers=s_headers
    )
    assert applied.status_code == 201, applied.text
    duplicate = client.post(
        "/students/applications", json={"opportunity_id": opp.id}, headers=s_headers
    )
    assert duplicate.status_code == 409, duplicate.text

    result = notes(client, o_headers, "/organizations/me/notifications")
    assert len(result) == 1
    assert result[0]["type"] == "application_update"
    assert result[0]["opportunity_id"] == opp.id
    assert opp.title in result[0]["message"]
    assert result[0]["is_read"] is False
    assert notes(client, other_headers, "/organizations/me/notifications") == []


def test_organization_can_mark_only_its_own_notification_read(client, db, make_user, login):
    owner = make_user("owner@bloom.test", role="organization")
    other = make_user("other@bloom.test", role="organization")
    make_user("student@bloom.test")
    for user in (owner, other):
        db.add(models.Notification(user_id=user.id,
            type=models.NotificationType.approval_update, message="Test notification"))
    db.commit()
    headers = login("owner@bloom.test")
    other_headers = login("other@bloom.test")
    student_headers = login("student@bloom.test")
    url = "/organizations/me/notifications"
    own = notes(client, headers, url)[0]
    foreign = notes(client, other_headers, url)[0]
    assert own["is_read"] is False
    own_path = f"{url}/{own['notification_id']}/read"
    foreign_path = f"{url}/{foreign['notification_id']}/read"
    assert client.patch(foreign_path, headers=headers).status_code == 404
    assert client.patch(own_path, headers=student_headers).status_code == 403
    assert client.patch(own_path, headers=headers).status_code == 200
    assert notes(client, headers, url)[0]["is_read"] is True
    assert notes(client, other_headers, url)[0]["is_read"] is False
    assert client.patch(own_path, headers=headers).status_code == 200



def test_admins_are_notified_of_registration_and_new_opportunity(client, db, make_user, login):
    make_user("admin@bloom.test", role="admin")
    make_user("second-admin@bloom.test", role="admin")
    inactive = make_user("inactive-admin@bloom.test", role="admin", active=False)
    make_user("approved-org@bloom.test", role="organization")
    make_user("student@bloom.test")
    admin_headers = login("admin@bloom.test")
    second_headers = login("second-admin@bloom.test")
    org_headers = login("approved-org@bloom.test")
    student_headers = login("student@bloom.test")
    url = "/admin/notifications"
    payload = {"organization_name": "New QA Organization", "industry": "Technology",
               "contact_email": "new-qa@bloom.test", "password": "Demo@1234"}
    registered = client.post("/auth/register/organization", json=payload)
    assert registered.status_code == 201, registered.text
    assert client.post("/auth/register/organization", json=payload).status_code == 409
    start = datetime.utcnow() + timedelta(days=10)
    created = client.post("/organizations/opportunities", headers=org_headers, json={
        "title": "New QA Hackathon", "type": "hackathon", "description": "QA test",
        "city": "Riyadh", "start_date": start.isoformat(),
        "end_date": (start + timedelta(days=1)).isoformat(),
        "application_deadline": (start - timedelta(days=1)).isoformat(),
    })
    assert created.status_code == 201, created.text
    for headers in (admin_headers, second_headers):
        result = notes(client, headers, url)
        assert len(result) == 2
        assert "New QA Hackathon" in result[0]["message"]
        assert result[0]["opportunity_id"] == created.json()["opportunity_id"]
        assert "New QA Organization" in result[1]["message"]
        assert all(not n["is_read"] for n in result)
    assert db.query(models.Notification).filter_by(user_id=inactive.id).count() == 0
    assert client.get(url, headers=org_headers).status_code == 403
    assert client.get(url, headers=student_headers).status_code == 403
    assert notes(client, org_headers, "/organizations/me/notifications") == []
    assert notes(client, student_headers, "/students/notifications") == []


def test_admin_can_mark_only_own_notifications_read(client, db, make_user, login):
    admin = make_user("admin@bloom.test", role="admin")
    other = make_user("other-admin@bloom.test", role="admin")
    make_user("student@bloom.test")
    for user in (admin, other):
        db.add(models.Notification(user_id=user.id,
            type=models.NotificationType.approval_update, message="Review required"))
    db.commit()
    headers = login("admin@bloom.test")
    other_headers = login("other-admin@bloom.test")
    student_headers = login("student@bloom.test")
    url = "/admin/notifications"
    own = notes(client, headers, url)[0]
    foreign = notes(client, other_headers, url)[0]
    own_path = f"{url}/{own['notification_id']}/read"
    foreign_path = f"{url}/{foreign['notification_id']}/read"
    assert client.patch(foreign_path, headers=headers).status_code == 404
    assert client.patch(own_path, headers=student_headers).status_code == 403
    assert client.patch(own_path, headers=headers).status_code == 200
    assert notes(client, headers, url)[0]["is_read"] is True
    assert notes(client, other_headers, url)[0]["is_read"] is False



def test_applicant_profile_is_available_only_to_own_approved_organization(client, db, make_user, login):
    owner = make_user("owner@bloom.test", role="organization")
    other = make_user("other@bloom.test", role="organization")
    student = make_user("applicant@bloom.test", name="QA Applicant")
    student.student_profile.major = "AI"
    student.student_profile.bio = "QA profile"
    student.student_profile.skills = [models.Skill(name="Python")]
    student.student_profile.interests = [models.Interest(name="AI")]
    db.commit()
    opp = make_opportunity(db, owner.id)
    sh = login("applicant@bloom.test")
    oh = login("owner@bloom.test")
    otherh = login("other@bloom.test")
    applied = client.post("/students/applications", json={"opportunity_id": opp.id, "message": "My application"}, headers=sh)
    assert applied.status_code == 201, applied.text
    app_id = db.query(models.Application).one().id
    path = f"/organizations/me/applications/{app_id}/student-profile"
    response = client.get(path, headers=oh)
    assert response.status_code == 200, response.text
    profile = response.json()
    assert profile["full_name"] == "QA Applicant"
    assert profile["major"] == "AI"
    assert profile["bio"] == "QA profile"
    assert profile["skills"] == ["Python"]
    assert profile["interests"] == ["AI"]
    assert profile["message"] == "My application"
    assert "password_hash" not in profile
    assert client.get(path, headers=otherh).status_code == 404
    assert client.get(path, headers=sh).status_code == 403
    assert client.get(path).status_code == 401
    assert client.get("/organizations/me/applications/999999/student-profile", headers=oh).status_code == 404
    owner.organization_profile.approval_status = models.ReviewStatus.pending
    db.commit()
    assert client.get(path, headers=oh).status_code == 403


def test_under_review_status_is_saved_and_student_notified(client, db, make_user, login):
    owner = make_user("owner@bloom.test", role="organization")
    make_user("other@bloom.test", role="organization")
    make_user("applicant@bloom.test")
    opp = make_opportunity(db, owner.id)
    sh = login("applicant@bloom.test")
    oh = login("owner@bloom.test")
    otherh = login("other@bloom.test")
    response = client.post("/students/applications", json={"opportunity_id": opp.id}, headers=sh)
    assert response.status_code == 201, response.text
    app_id = db.query(models.Application).one().id
    path = f"/organizations/me/applications/{app_id}/status"
    body = {"status": "under_review"}
    assert client.patch(path, json=body, headers=otherh).status_code == 404
    assert client.patch(path, json=body, headers=sh).status_code == 403
    response = client.patch(path, json=body, headers=oh)
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "under_review"
    db.expire_all()
    assert db.get(models.Application, app_id).status == models.ApplicationStatus.under_review
    result = notes(client, sh, "/students/notifications")
    assert len(result) == 1
    assert "under review" in result[0]["message"]
    response = client.patch(path, json={"status": "accepted"}, headers=oh)
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "accepted"
