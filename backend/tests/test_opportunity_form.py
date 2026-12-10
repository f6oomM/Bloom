"""The Create Opportunity form sends every field and the list returns them."""
from app import models


def test_create_and_list_returns_all_form_fields(client, make_user, login):
    make_user("org@bloom.test", role="organization")
    headers = login("org@bloom.test")

    body = {
        "title": "Spring Hackathon",
        "description": "48 hours of building",
        "type": "hackathon",
        "city": "Dammam",
        "is_online": False,
        "start_date": "2027-03-10T00:00:00",
        "end_date": "2027-03-12T23:59:59",
        "application_deadline": "2027-03-01T23:59:59",
        "requires_application": True,
        "max_team_size": 4,
    }
    created = client.post("/organizations/opportunities", json=body, headers=headers)
    assert created.status_code == 201, created.text

    listed = client.get("/organizations/me/opportunities", headers=headers).json()
    assert len(listed) == 1
    item = listed[0]
    assert item["city"] == "Dammam"
    assert item["is_online"] is False
    assert item["requires_application"] is True
    assert item["max_team_size"] == 4
    assert item["start_date"].startswith("2027-03-10")


def test_end_date_before_start_date_is_rejected(client, make_user, login):
    make_user("org@bloom.test", role="organization")
    headers = login("org@bloom.test")
    response = client.post(
        "/organizations/opportunities",
        json={
            "title": "Bad dates",
            "description": "x",
            "type": "workshop",
            "start_date": "2027-03-10T00:00:00",
            "end_date": "2027-03-01T00:00:00",
            "application_deadline": "2027-02-25T23:59:59",
            "city": "Dammam",
        },
        headers=headers,
    )
    assert response.status_code == 422


from datetime import datetime, timedelta, timezone


def valid_form():
    start = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(days=10)
    return {"title": "QA opportunity", "description": "QA description", "type": "hackathon",
            "city": "Dammam", "start_date": start.isoformat(),
            "end_date": (start + timedelta(days=1)).isoformat(),
            "application_deadline": (start - timedelta(days=1)).isoformat()}


def test_create_edit_require_location_and_dates(client, make_user, login):
    make_user("org@bloom.test", role="organization")
    h = login("org@bloom.test")
    url = "/organizations/opportunities"
    good = valid_form()
    created = client.post(url, json=good, headers=h)
    assert created.status_code == 201, created.text
    edit = f"/organizations/me/opportunities/{created.json()['opportunity_id']}"
    for changes in ({"city": "   "}, {"start_date": None}, {"end_date": None}, {"application_deadline": None},
                    {"application_deadline": good["end_date"]}, {"end_date": good["application_deadline"]}, {"title": "   "}):
        invalid = {**good, **changes}
        assert client.post(url, json=invalid, headers=h).status_code == 422, changes
        assert client.put(edit, json=invalid, headers=h).status_code == 422, changes
    assert len(client.get("/organizations/me/opportunities", headers=h).json()) == 1
    online = {**good, "city": None, "is_online": True, "application_deadline": good["start_date"], "end_date": good["start_date"]}
    assert client.put(edit, json=online, headers=h).status_code == 200
    assert client.post(url, json=online, headers=h).status_code == 201


def test_close_preserves_existing_applications_and_blocks_new_ones(client, db, make_user, login):
    org = make_user("org@bloom.test", role="organization")
    make_user("other@bloom.test", role="organization")
    make_user("first@bloom.test")
    make_user("second@bloom.test")
    h = login("org@bloom.test")
    created = client.post("/organizations/opportunities", json=valid_form(), headers=h)
    assert created.status_code == 201, created.text
    oid = created.json()["opportunity_id"]
    close = f"/organizations/me/opportunities/{oid}/close"
    assert client.patch(close, headers=h).status_code == 409
    opp = db.get(models.Opportunity, oid)
    opp.status = models.ReviewStatus.approved
    db.commit()
    assert client.post("/students/applications", json={"opportunity_id": oid}, headers=login("first@bloom.test")).status_code == 201
    assert client.patch(close, headers=login("other@bloom.test")).status_code == 404
    assert client.patch(close, headers=login("second@bloom.test")).status_code == 403
    result = client.patch(close, headers=h)
    assert result.status_code == 200, result.text
    again = client.patch(close, headers=h)
    assert again.json()["application_deadline"] == result.json()["application_deadline"]
    denied = client.post("/students/applications", json={"opportunity_id": oid}, headers=login("second@bloom.test"))
    assert denied.status_code == 400 and "deadline" in denied.json()["detail"].lower()
    db.expire_all()
    assert db.get(models.Opportunity, oid).status == models.ReviewStatus.approved
    assert db.query(models.Application).filter_by(opportunity_id=oid).count() == 1
    assert client.get(f"/opportunities/{oid}").status_code == 200
