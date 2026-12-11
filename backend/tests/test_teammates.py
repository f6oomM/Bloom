"""Teammate discovery respects profile opt-in and student access."""
from app import models

PATH = "/students/teams/teammates"


def test_teammates_only_show_active_opted_in_other_students(client, db, make_user, login):
    viewer = make_user("viewer@bloom.test", name="Viewer")
    seeker = make_user("seeker@bloom.test", name="Seeker")
    make_user("private@bloom.test", name="Private")
    inactive = make_user("inactive@bloom.test", active=False, name="Inactive")
    viewer.student_profile.looking_for_team = True
    seeker.student_profile.looking_for_team = True
    seeker.student_profile.major = "AI"
    seeker.student_profile.skills = [models.Skill(name="Python")]
    seeker.student_profile.interests = [models.Interest(name="Data Science")]
    inactive.student_profile.looking_for_team = True
    db.commit()
    response = client.get(PATH, headers=login("viewer@bloom.test"))
    assert response.status_code == 200, response.text
    rows = response.json()
    assert len(rows) == 1
    assert rows[0]["full_name"] == "Seeker"
    assert rows[0]["major"] == "AI"
    assert rows[0]["skills"] == ["Python"]
    assert rows[0]["interests"] == ["Data Science"]
    assert "email" not in rows[0]
    assert "password_hash" not in rows[0]


def test_teammates_follow_profile_toggle(client, make_user, login):
    make_user("viewer@bloom.test")
    make_user("seeker@bloom.test")
    viewer = login("viewer@bloom.test")
    seeker = login("seeker@bloom.test")
    assert client.get(PATH, headers=viewer).json() == []
    for value in [True, False]:
        response = client.put("/students/me/profile", json={"looking_for_team": value}, headers=seeker)
        assert response.status_code == 200, response.text
        rows = client.get(PATH, headers=viewer).json()
        assert len(rows) == int(value)


def test_teammates_require_student_authentication(client, make_user, login):
    make_user("org@bloom.test", role="organization")
    make_user("admin@bloom.test", role="admin")
    assert client.get(PATH).status_code == 401
    assert client.get(PATH, headers=login("org@bloom.test")).status_code == 403
    assert client.get(PATH, headers=login("admin@bloom.test")).status_code == 403
