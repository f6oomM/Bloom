"""Team request duplication and capacity checks (isolated test database)."""
from app import models
from test_team_browse import approved_opportunity


def test_team_capacity_and_duplicate_requests(client, db, make_user, login):
    org = make_user('org@bloom.test', role='organization')
    leader = make_user('leader@bloom.test')
    first = make_user('first@bloom.test')
    second = make_user('second@bloom.test')
    third = make_user('third@bloom.test')
    opp = approved_opportunity(db, org.id)
    opp.max_team_size = 2
    db.commit()
    lh, fh, sh, th = [login(u.email) for u in (leader, first, second, third)]
    payload = {'opportunity_id': opp.id, 'name': 'QA Team', 'max_members': 2}
    response = client.post('/students/teams', json=payload, headers=lh)
    assert response.status_code == 201, response.text
    team_id = response.json()['team_id']
    path = f'/students/teams/{team_id}/join-requests'
    r1 = client.post(path, json={}, headers=fh)
    r2 = client.post(path, json={}, headers=sh)
    assert r1.status_code == r2.status_code == 201
    assert client.post(path, json={}, headers=fh).status_code == 409
    def decide(r, decision):
        return client.patch(f"/students/teams/join-requests/{r.json()['request_id']}", json={'decision': decision}, headers=lh)
    assert decide(r1, 'accepted').status_code == 200
    assert decide(r2, 'accepted').status_code == 400
    assert client.post(path, json={}, headers=th).status_code == 400
    assert db.query(models.TeamMember).filter_by(team_id=team_id).count() == 2
    assert db.query(models.TeamJoinRequest).filter_by(team_id=team_id, student_id=third.id).count() == 0
    assert decide(r2, 'declined').status_code == 200
    assert client.post(path, json={}, headers=sh).status_code == 409


def test_team_opportunity_options_and_size_limit(client, db, make_user, login):
    org = make_user('org@bloom.test', role='organization')
    make_user('leader@bloom.test')
    h = login('leader@bloom.test')
    hack = approved_opportunity(db, org.id, 'Hackathon')
    hack.max_team_size = 3
    workshop = approved_opportunity(db, org.id, 'Workshop')
    workshop.type = models.OpportunityType.workshop
    db.commit()
    options = client.get('/opportunities/').json()
    assert next(o for o in options if o['id'] == hack.id)['max_team_size'] == 3
    assert client.post('/students/teams', json={'opportunity_id': hack.id, 'name': 'Too large', 'max_members': 4}, headers=h).status_code == 400
    assert client.post('/students/teams', json={'opportunity_id': workshop.id, 'name': 'No teams', 'max_members': 3}, headers=h).status_code == 400
    assert db.query(models.Team).count() == 0
