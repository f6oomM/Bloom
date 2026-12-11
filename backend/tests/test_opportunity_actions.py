"""Opportunity actions use server state, never another student's records."""
from datetime import datetime, timedelta

from app import models


def opportunity(db, org, *, requires_application=True, expired=False):
    row = models.Opportunity(
        organization_id=org.id, title="QA event", description="QA test",
        type=models.OpportunityType.workshop, status=models.ReviewStatus.approved,
        requires_application=requires_application,
        application_deadline=datetime.utcnow() + timedelta(days=-1 if expired else 2),
        start_date=datetime.utcnow() + timedelta(days=3),
        end_date=datetime.utcnow() + timedelta(days=4),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def test_action_state_is_private_and_tracks_existing_records(client, db, make_user, login):
    org = make_user("org@bloom.test", role="organization")
    make_user("first@bloom.test")
    make_user("second@bloom.test")
    opp = opportunity(db, org)
    first, second = login("first@bloom.test"), login("second@bloom.test")
    path = f"/students/opportunities/{opp.id}/action-state"
    assert client.get(path, headers=first).json() == {"already_applied": False, "already_saved": False}
    payload = {"opportunity_id": opp.id}
    app = client.post("/students/applications", json=payload, headers=first)
    assert app.status_code == 201, app.text
    saved = client.post("/students/calendar", json=payload, headers=first)
    assert saved.status_code == 201, saved.text
    assert client.get(path, headers=first).json() == {"already_applied": True, "already_saved": True}
    assert client.get(path, headers=second).json() == {"already_applied": False, "already_saved": False}
    assert client.post("/students/applications", json=payload, headers=first).status_code == 409
    assert client.post("/students/calendar", json=payload, headers=first).status_code == 409
    assert client.delete(f"/students/calendar/{saved.json()['event_id']}", headers=first).status_code == 200
    assert client.get(path, headers=first).json() == {"already_applied": True, "already_saved": False}
    assert client.get(path, headers=login("org@bloom.test")).status_code == 403
    assert client.get(path).status_code == 401


def test_no_application_required_rejects_direct_request(client, db, make_user, login):
    org = make_user("org@bloom.test", role="organization")
    make_user("student@bloom.test")
    opp = opportunity(db, org, requires_application=False)
    headers = login("student@bloom.test")
    result = client.post("/students/applications", json={"opportunity_id": opp.id}, headers=headers)
    assert result.status_code == 400
    assert result.json()["detail"] == "This opportunity does not require an application."
    assert db.query(models.Application).count() == 0


def test_expired_opportunity_rejects_direct_request(client, db, make_user, login):
    org = make_user("org@bloom.test", role="organization")
    make_user("student@bloom.test")
    opp = opportunity(db, org, expired=True)
    result = client.post("/students/applications", json={"opportunity_id": opp.id}, headers=login("student@bloom.test"))
    assert result.status_code == 400
    assert result.json()["detail"] == "The application deadline has passed."
    assert db.query(models.Application).count() == 0
