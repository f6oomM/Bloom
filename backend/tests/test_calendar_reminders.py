"""Calendar categories, reminder validation, ownership and delivery."""
from datetime import datetime, timedelta, timezone
from app import models


def setup_event(db, make_user, login, client):
    org = make_user('org@bloom.test', role='organization')
    student = make_user('student@bloom.test')
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    opp = models.Opportunity(organization_id=org.id, title='QA Calendar Test', description='Test',
        type=models.OpportunityType.hackathon, status=models.ReviewStatus.approved,
        start_date=now + timedelta(days=3), end_date=now + timedelta(days=4))
    db.add(opp)
    db.commit()
    headers = login(student.email)
    response = client.post('/students/calendar', headers=headers, json={'opportunity_id': opp.id})
    assert response.status_code == 201, response.text
    return student.id, opp.id, response.json()['event_id'], headers, now


def test_category_and_reminder_update(client, db, make_user, login):
    _, _, event_id, headers, now = setup_event(db, make_user, login, client)
    path = f'/students/calendar/{event_id}/reminder'
    future = (now + timedelta(days=1)).replace(tzinfo=timezone.utc).isoformat()
    response = client.patch(path, headers=headers, json={'remind_at': future})
    assert response.status_code == 200, response.text
    row = client.get('/students/calendar', headers=headers).json()[0]
    assert row['type'] == 'hackathon'
    assert datetime.fromisoformat(row['remind_at']) == datetime.fromisoformat(future)
    assert client.patch(path, headers=headers, json={'remind_at': None}).status_code == 200
    assert client.get('/students/calendar', headers=headers).json()[0]['remind_at'] is None


def test_invalid_reminders_and_ownership(client, db, make_user, login):
    _, _, event_id, headers, now = setup_event(db, make_user, login, client)
    path = f'/students/calendar/{event_id}/reminder'
    for date in [now - timedelta(minutes=1), now + timedelta(days=5)]:
        assert client.patch(path, headers=headers, json={'remind_at': date.isoformat()}).status_code == 422
    make_user('other@bloom.test')
    assert client.patch(path, headers=login('other@bloom.test'), json={'remind_at': None}).status_code == 404


def test_due_reminder_delivered_once_only_to_owner(client, db, make_user, login):
    student_id, opp_id, event_id, headers, now = setup_event(db, make_user, login, client)
    path = f'/students/calendar/{event_id}/reminder'
    assert client.patch(path, headers=headers, json={'remind_at': (now + timedelta(days=1)).isoformat()}).status_code == 200
    assert client.get('/students/notifications', headers=headers).json() == []
    # Simulate the reminder time passing without waiting in a test.
    db.query(models.SavedEvent).filter_by(id=event_id).update({'remind_at': now - timedelta(seconds=1)})
    db.commit()
    make_user('other@bloom.test')
    assert client.get('/students/notifications', headers=login('other@bloom.test')).json() == []
    for _ in range(2):
        response = client.get('/students/notifications', headers=headers)
        assert response.status_code == 200, response.text
        notes = response.json()
        assert len(notes) == 1 and notes[0]['type'] == 'event_reminder'
        assert notes[0]['opportunity_id'] == opp_id
        assert not notes[0]['is_read']
    assert client.get('/students/calendar', headers=headers).json()[0]['remind_at'] is None
    assert db.query(models.Notification).filter_by(user_id=student_id).count() == 1
