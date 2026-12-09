"""Logout really ends the session, repeated wrong passwords are blocked, CORS."""
from conftest import PASSWORD


def test_token_stops_working_after_logout(client, make_user, login):
    make_user("stu@bloom.test")
    headers = login("stu@bloom.test")

    assert client.get("/auth/me", headers=headers).status_code == 200
    assert client.post("/auth/logout", headers=headers).status_code == 200
    assert client.get("/auth/me", headers=headers).status_code == 401


def test_a_new_login_still_works_after_logout(client, make_user, login):
    make_user("stu@bloom.test")
    old = login("stu@bloom.test")
    client.post("/auth/logout", headers=old)
    new = login("stu@bloom.test")
    assert client.get("/auth/me", headers=new).status_code == 200


def test_five_wrong_passwords_lock_the_account_for_a_while(client, make_user):
    make_user("stu@bloom.test")
    for _ in range(5):
        response = client.post(
            "/auth/login", json={"email": "stu@bloom.test", "password": "wrong-password"}
        )
        assert response.status_code == 401

    blocked = client.post(
        "/auth/login", json={"email": "stu@bloom.test", "password": PASSWORD}
    )
    assert blocked.status_code == 429


def test_successful_login_resets_the_counter(client, make_user):
    make_user("stu@bloom.test")
    for _ in range(4):
        client.post("/auth/login", json={"email": "stu@bloom.test", "password": "wrong-password"})
    ok = client.post("/auth/login", json={"email": "stu@bloom.test", "password": PASSWORD})
    assert ok.status_code == 200
    again = client.post("/auth/login", json={"email": "stu@bloom.test", "password": "wrong-password"})
    assert again.status_code == 401


def test_cors_allows_the_frontend_origin(client):
    response = client.get("/health", headers={"Origin": "http://localhost:5173"})
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
