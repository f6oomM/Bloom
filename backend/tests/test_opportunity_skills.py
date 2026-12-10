"""M10: opportunity skill and interest links, permissions, and student discovery."""
from datetime import datetime, timedelta, timezone
from app import models


def test_opportunity_options_and_links(client, db, make_user, login):
    make_user("org@bloom.test", role="organization")
    make_user("other@bloom.test", role="organization")
    make_user("admin@bloom.test", role="admin")
    make_user("student@bloom.test")
    skill = models.Skill(name="Python")
    interest = models.Interest(name="Artificial Intelligence")
    db.add_all([skill, interest]); db.commit()
    sid, iid = skill.id, interest.id
    h = login("org@bloom.test")
    a = login("admin@bloom.test")
    options = client.get("/organizations/opportunity-options", headers=h)
    assert options.status_code == 200
    assert {"id": sid, "name": "Python"} in options.json()["skills"]
    assert {"id": iid, "name": "Artificial Intelligence"} in options.json()["interests"]
    assert client.get("/organizations/opportunity-options", headers=login("student@bloom.test")).status_code == 403
    start = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(days=10)
    body = {"title": "Skills test", "description": "QA", "type": "hackathon", "city": "Dammam",
            "start_date": start.isoformat(), "end_date": (start+timedelta(days=2)).isoformat(),
            "application_deadline": (start-timedelta(days=2)).isoformat(),
            "skill_ids": [sid, sid], "interest_ids": [iid]}
    url = "/organizations/opportunities"
    assert client.post(url, headers=h, json={**body, "skill_ids": [999999]}).status_code == 422
    created = client.post(url, headers=h, json=body)
    assert created.status_code == 201, created.text
    oid = created.json()["opportunity_id"]
    edit = f"/organizations/me/opportunities/{oid}"
    listed = client.get("/organizations/me/opportunities", headers=h).json()[0]
    assert listed["skill_ids"] == [sid] and listed["interest_ids"] == [iid]
    pending = client.get("/admin/opportunities/pending", headers=a).json()[0]
    assert pending["required_skills"] == ["Python"] and pending["interests"] == ["Artificial Intelligence"]
    assert client.get(f"/opportunities/{oid}").status_code == 404
    approved = client.patch(f"/admin/opportunities/{oid}/review", headers=a, json={"decision": "approved"})
    assert approved.status_code == 200, approved.text
    details = client.get(f"/opportunities/{oid}").json()
    assert details["required_skills"] == ["Python"] and details["interests"] == ["Artificial Intelligence"]
    assert any(x["id"] == oid for x in client.get("/opportunities/", params={"interest": "Artificial Intelligence"}).json())
    assert client.put(edit, headers=login("other@bloom.test"), json=body).status_code == 404
    assert client.put(edit, headers=h, json={**body, "interest_ids": [999999]}).status_code == 422
    # Older clients omitting the new fields do not erase previously selected links.
    assert client.put(edit, headers=h, json={k:v for k,v in body.items() if k not in ("skill_ids", "interest_ids")}).status_code == 200
    assert client.get("/organizations/me/opportunities", headers=h).json()[0]["skill_ids"] == [sid]
    assert client.put(edit, headers=h, json={**body, "skill_ids": [], "interest_ids": []}).status_code == 200
    listed = client.get("/organizations/me/opportunities", headers=h).json()[0]
    assert listed["skill_ids"] == [] and listed["interest_ids"] == []
    db.expire_all()
    assert db.get(models.Skill, sid) is not None and db.get(models.Interest, iid) is not None
