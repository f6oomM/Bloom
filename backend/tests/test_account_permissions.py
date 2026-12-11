"""T05: object ownership and role restrictions using isolated pytest fixtures."""
from datetime import datetime, timedelta, timezone

from app import models


def test_student_account_data_isolation(client, db, make_user, login):
    org = make_user('org@bloom.test', role='organization')
    a = make_user('alice@bloom.test', name='Alice')
    b = make_user('bob@bloom.test', name='Bob')
    aid, bid = a.id, b.id
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    opp = models.Opportunity(
        organization_id=org.id, title='Ownership test', description='Test',
        type=models.OpportunityType.hackathon, city='Dammam',
        start_date=now + timedelta(days=5), end_date=now + timedelta(days=6),
        application_deadline=now + timedelta(days=3),
        status=models.ReviewStatus.approved,
    )
    db.add(opp)
    db.commit()
    oid = opp.id
    records = {}
    for uid in (aid, bid):
        app = models.Application(student_id=uid, opportunity_id=oid,
                                 status=models.ApplicationStatus.submitted)
        event = models.SavedEvent(student_id=uid, opportunity_id=oid,
                                  remind_at=now + timedelta(days=1))
        notice = models.Notification(user_id=uid, opportunity_id=oid,
                                     type=models.NotificationType.application_update,
                                     message=f'Private notice {uid}', is_read=False)
        db.add_all([app, event, notice])
        db.commit()
        records[uid] = (app.id, event.id, notice.id)
    ah, bh = login('alice@bloom.test'), login('bob@bloom.test')
    for uid, headers, name in ((aid, ah, 'Alice'), (bid, bh, 'Bob')):
        response = client.get('/students/me/profile', headers=headers)
        assert response.status_code == 200, response.text
        assert response.json()['user_id'] == uid
        assert response.json()['full_name'] == name
        for (path, key), expected in zip(
            (('/students/applications', 'application_id'),
             ('/students/calendar', 'event_id'),
             ('/students/notifications', 'notification_id')), records[uid]
        ):
            response = client.get(path, headers=headers)
            assert response.status_code == 200, response.text
            assert {r[key] for r in response.json()} == {expected}
    app_id, event_id, notice_id = records[bid]
    for method, path, data in (
        ('PATCH', f'/students/applications/{app_id}/withdraw', None),
        ('PATCH', f'/students/calendar/{event_id}/reminder', {'remind_at': None}),
        ('DELETE', f'/students/calendar/{event_id}', None),
        ('PATCH', f'/students/notifications/{notice_id}/read', None),
    ):
        kwargs = {'headers': ah}
        if data is not None:
            kwargs['json'] = data
        response = client.request(method, path, **kwargs)
        assert response.status_code == 404, response.text
    # An injected user_id must not redirect a profile update to another account.
    response = client.put('/students/me/profile', headers=ah,
                          json={'bio': 'Alice only', 'user_id': bid})
    assert response.status_code == 200, response.text
    db.expire_all()
    assert db.get(models.StudentProfile, aid).bio == 'Alice only'
    assert db.get(models.StudentProfile, bid).bio is None
    assert db.get(models.Application, app_id).status == models.ApplicationStatus.submitted
    assert db.get(models.SavedEvent, event_id).remind_at == now + timedelta(days=1)
    assert not db.get(models.Notification, notice_id).is_read


def test_student_private_endpoints_require_student_role(client, make_user, login):
    make_user('org@bloom.test', role='organization')
    make_user('admin@bloom.test', role='admin')
    for email in ('org@bloom.test', 'admin@bloom.test'):
        headers = login(email)
        for path in ('/students/me/profile', '/students/applications',
                     '/students/calendar', '/students/notifications'):
            response = client.get(path, headers=headers)
            assert response.status_code == 403, response.text
