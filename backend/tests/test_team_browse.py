"""Browse open teams."""
from datetime import datetime, timedelta

from app import models


def approved_opportunity(db, org_id, title="Hack"):
    opp = models.Opportunity(
        organization_id=org_id,
        title=title,
        description="x",
        type=models.OpportunityType.hackathon,
        application_deadline=datetime.utcnow() + timedelta(days=30),
        status=models.ReviewStatus.approved,
    )
    db.add(opp)
    db.commit()
    db.refresh(opp)
    return opp


def test_browse_shows_other_students_open_teams(client, db, make_user, login):
    org = make_user("org@bloom.test", role="organization")
    make_user("leader@bloom.test", name="Lina")
    make_user("other@bloom.test", name="Omar")
    opp = approved_opportunity(db, org.id)

    lh, oh = login("leader@bloom.test"), login("other@bloom.test")
    client.post(
        "/students/teams",
        json={"opportunity_id": opp.id, "name": "Team A", "max_members": 3},
        headers=lh,
    )

    seen = client.get("/students/teams/browse", headers=oh).json()
    assert len(seen) == 1
    assert seen[0]["name"] == "Team A"
    assert seen[0]["member_count"] == 1
    assert seen[0]["max_members"] == 3

    # The leader already belongs to the team, so it is not offered again.
    assert client.get("/students/teams/browse", headers=lh).json() == []


def test_browse_can_filter_by_opportunity(client, db, make_user, login):
    org = make_user("org@bloom.test", role="organization")
    make_user("leader@bloom.test")
    make_user("other@bloom.test")
    first = approved_opportunity(db, org.id, "First")
    second = approved_opportunity(db, org.id, "Second")

    lh, oh = login("leader@bloom.test"), login("other@bloom.test")
    client.post("/students/teams", json={"opportunity_id": first.id, "name": "Team A"}, headers=lh)
    client.post("/students/teams", json={"opportunity_id": second.id, "name": "Team B"}, headers=lh)

    only_second = client.get(
        f"/students/teams/browse?opportunity_id={second.id}", headers=oh
    ).json()
    assert [t["name"] for t in only_second] == ["Team B"]


def test_my_teams_include_member_count(client, db, make_user, login):
    org = make_user("org@bloom.test", role="organization")
    make_user("leader@bloom.test")
    opp = approved_opportunity(db, org.id)
    lh = login("leader@bloom.test")
    client.post("/students/teams", json={"opportunity_id": opp.id, "name": "Team A"}, headers=lh)
    mine = client.get("/students/teams", headers=lh).json()
    assert mine[0]["member_count"] == 1
    assert mine[0]["role"] == "leader"
