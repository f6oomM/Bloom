"""Withdraw an application, organization profile, team join answers, skills."""
from datetime import datetime, timedelta

from app import models


def approved_opportunity(db, org_id):
    opp = models.Opportunity(
        organization_id=org_id,
        title="Test Hackathon",
        description="Desc",
        type=models.OpportunityType.hackathon,
        application_deadline=datetime.utcnow() + timedelta(days=30),
        status=models.ReviewStatus.approved,
    )
    db.add(opp)
    db.commit()
    db.refresh(opp)
    return opp


def test_student_can_withdraw_an_application(client, db, make_user, login):
    org = make_user("org@bloom.test", role="organization")
    make_user("stu@bloom.test")
    opp = approved_opportunity(db, org.id)
    h = login("stu@bloom.test")

    client.post("/students/applications", json={"opportunity_id": opp.id}, headers=h)
    app_id = db.query(models.Application).one().id

    ok = client.patch(f"/students/applications/{app_id}/withdraw", headers=h)
    assert ok.status_code == 200 and ok.json()["status"] == "withdrawn"

    again = client.patch(f"/students/applications/{app_id}/withdraw", headers=h)
    assert again.status_code == 409


def test_student_cannot_withdraw_someone_elses_application(
    client, db, make_user, login
):
    org = make_user("org@bloom.test", role="organization")
    make_user("a@bloom.test")
    make_user("b@bloom.test")
    opp = approved_opportunity(db, org.id)
    client.post(
        "/students/applications",
        json={"opportunity_id": opp.id},
        headers=login("a@bloom.test"),
    )
    app_id = db.query(models.Application).one().id
    response = client.patch(
        f"/students/applications/{app_id}/withdraw",
        headers=login("b@bloom.test"),
    )
    assert response.status_code == 404


def test_organization_profile_view_and_edit(client, make_user, login):
    make_user("org@bloom.test", role="organization", name="Old Name")
    h = login("org@bloom.test")

    assert client.get("/organizations/me/profile", headers=h).json()["name"] == "Old Name"

    updated = client.put(
        "/organizations/me/profile",
        json={"name": "New Name", "city": "Dammam", "website": "https://example.com"},
        headers=h,
    )
    assert updated.status_code == 200
    assert updated.json()["city"] == "Dammam"
    assert client.get("/organizations/me/profile", headers=h).json()["name"] == "New Name"


def test_student_cannot_open_organization_profile(client, make_user, login):
    make_user("stu@bloom.test")
    response = client.get("/organizations/me/profile", headers=login("stu@bloom.test"))
    assert response.status_code == 403


def make_team(client, db, make_user, login):
    org = make_user("org@bloom.test", role="organization")
    make_user("leader@bloom.test", name="Lina")
    make_user("member@bloom.test", name="Mona")
    opp = approved_opportunity(db, org.id)
    lh, mh = login("leader@bloom.test"), login("member@bloom.test")
    team = client.post(
        "/students/teams",
        json={"opportunity_id": opp.id, "name": "Team A", "max_members": 2},
        headers=lh,
    )
    assert team.status_code == 201, team.text
    team_id = db.query(models.Team).one().id
    client.post(f"/students/teams/{team_id}/join-requests", json={}, headers=mh)
    request_id = db.query(models.TeamJoinRequest).one().id
    return team_id, request_id, lh, mh


def test_leader_accepts_join_request(client, db, make_user, login):
    team_id, request_id, lh, mh = make_team(client, db, make_user, login)

    listed = client.get(f"/students/teams/{team_id}/join-requests", headers=lh)
    assert listed.status_code == 200
    assert listed.json()[0]["student_name"] == "Mona"

    answer = client.patch(
        f"/students/teams/join-requests/{request_id}",
        json={"decision": "accepted"},
        headers=lh,
    )
    assert answer.status_code == 200, answer.text
    assert db.query(models.TeamMember).count() == 2  # leader + new member

    notes = client.get("/students/notifications", headers=mh).json()
    assert any(n["type"] == "team_update" for n in notes)

    again = client.patch(
        f"/students/teams/join-requests/{request_id}",
        json={"decision": "declined"},
        headers=lh,
    )
    assert again.status_code == 409


def test_only_the_leader_can_answer(client, db, make_user, login):
    team_id, request_id, lh, mh = make_team(client, db, make_user, login)
    response = client.patch(
        f"/students/teams/join-requests/{request_id}",
        json={"decision": "accepted"},
        headers=mh,
    )
    assert response.status_code == 403


def test_skills_and_interests_are_saved(client, make_user, login):
    make_user("stu@bloom.test")
    h = login("stu@bloom.test")

    saved = client.put("/students/me/skills", json={"names": ["Python", "python", "SQL"]}, headers=h)
    assert saved.status_code == 200
    assert saved.json()["skills"] == ["Python", "SQL"]

    client.put("/students/me/interests", json={"names": ["AI"]}, headers=h)
    profile = client.get("/students/me/profile", headers=h).json()
    assert profile["skills"] == ["Python", "SQL"]
    assert profile["interests"] == ["AI"]
