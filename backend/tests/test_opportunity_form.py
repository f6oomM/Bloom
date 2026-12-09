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
        },
        headers=headers,
    )
    assert response.status_code == 422
