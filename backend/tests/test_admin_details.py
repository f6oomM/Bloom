"""Admin review details, profile privacy, role filtering and resubmission."""
from datetime import datetime, timedelta, timezone
from app import models


def test_admin_organization_and_user_details(client, db, make_user, login):
    make_user('admin@bloom.test', role='admin')
    student = make_user('student@bloom.test', name='QA Student')
    org = make_user('org@bloom.test', role='organization', name='QA Organization')
    org.organization_profile.approval_status = models.ReviewStatus.pending
    student.student_profile.major = 'Computer Science'
    student.student_profile.skills = [models.Skill(name='Python')]
    db.commit()
    sid, oid = student.id, org.id
    a = login('admin@bloom.test')
    h = login('student@bloom.test')
    pending = client.get('/admin/organizations/pending', headers=a).json()
    assert pending[0]['email'] == 'org@bloom.test'
    users = client.get('/admin/users', headers=a, params={'role': 'student'}).json()
    assert len(users) == 1 and users[0]['name'] == 'QA Student'
    for uid in (sid, oid):
        url = f'/admin/users/{uid}/profile'
        assert client.get(url, headers=h).status_code == 403
        response = client.get(url, headers=a)
        assert response.status_code == 200, response.text
        data = response.json()
        assert 'password_hash' not in data and 'password' not in data
        assert 'password_hash' not in data['profile']
        if uid == sid:
            assert data['profile']['skills'] == ['Python']
            assert data['profile']['major'] == 'Computer Science'
        else:
            assert data['profile']['name'] == 'QA Organization'
            assert data['profile']['approval_status'] == 'pending'
    assert client.get('/admin/users/999999/profile', headers=a).status_code == 404


def test_opportunity_review_details_and_resubmission_notification(client, db, make_user, login):
    make_user('admin@bloom.test', role='admin')
    make_user('org@bloom.test', role='organization', name='QA Organization')
    a, h = login('admin@bloom.test'), login('org@bloom.test')
    start = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(days=10)
    body = {'title': 'QA review', 'description': 'Test', 'type': 'hackathon', 'city': 'Dammam',
            'is_online': False, 'requires_application': True, 'max_team_size': 4,
            'start_date': start.isoformat(), 'end_date': (start + timedelta(days=2)).isoformat(),
            'application_deadline': (start - timedelta(days=2)).isoformat()}
    response = client.post('/organizations/opportunities', headers=h, json=body)
    assert response.status_code == 201, response.text
    oid = response.json()['opportunity_id']
    pending = client.get('/admin/opportunities/pending', headers=a).json()[0]
    assert pending['organization_name'] == 'QA Organization'
    assert pending['city'] == 'Dammam' and pending['max_team_size'] == 4
    assert pending['requires_application'] is True and pending['is_online'] is False
    assert pending['start_date'] and pending['end_date']
    review = f'/admin/opportunities/{oid}/review'
    assert client.patch(review, headers=a, json={'decision': 'approved'}).status_code == 200
    edit = f'/organizations/me/opportunities/{oid}'
    assert client.put(edit, headers=h, json={**body, 'title': 'QA revised'}).status_code == 200
    assert client.get(f'/opportunities/{oid}').status_code == 404
    pending = client.get('/admin/opportunities/pending', headers=a).json()[0]
    assert pending['title'] == 'QA revised'
    assert client.put(edit, headers=h, json={**body, 'title': 'QA revised again'}).status_code == 200
    notifications = client.get('/admin/notifications', headers=a).json()
    updated = [n for n in notifications if n['opportunity_id'] == oid and n['message'].startswith('Updated opportunity awaiting review:')]
    assert len(updated) == 1
    assert client.patch(review, headers=a, json={'decision': 'approved'}).status_code == 200
    assert client.get(f'/opportunities/{oid}').json()['title'] == 'QA revised again'
