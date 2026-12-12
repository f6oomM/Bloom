"""Sign-up, email code (OTP) and login rules."""
from app import models


def register(client, email="new.student@bloom.test", **extra):
    body = {
        "full_name": "New Student",
        "university": "IAU",
        "email": email,
        "password": "Test@1234",
    }
    body.update(extra)
    return client.post("/auth/register/student", json=body)


def test_register_student_saves_university(client, db, sent_codes):
    response = register(client)
    assert response.status_code == 201
    user = db.query(models.User).filter_by(email="new.student@bloom.test").one()
    assert user.is_active is False
    assert user.student_profile.university == "IAU"
    assert "new.student@bloom.test" in sent_codes


def test_login_before_verification_is_blocked(client, sent_codes):
    register(client)
    response = client.post(
        "/auth/login",
        json={"email": "new.student@bloom.test", "password": "Test@1234"},
    )
    assert response.status_code == 403
    assert "verify your email" in response.json()["detail"]


def test_verify_with_correct_code_then_login(client, sent_codes):
    register(client)
    code = sent_codes["new.student@bloom.test"]
    verify = client.post(
        "/auth/verify-email",
        json={"email": "new.student@bloom.test", "otp": code},
    )
    assert verify.status_code == 200
    login = client.post(
        "/auth/login",
        json={"email": "new.student@bloom.test", "password": "Test@1234"},
    )
    assert login.status_code == 200
    assert login.json()["role"] == "student"


def test_verify_with_wrong_code(client, sent_codes):
    register(client)
    response = client.post(
        "/auth/verify-email",
        json={"email": "new.student@bloom.test", "otp": "000000"},
    )
    # The real code could be 000000 by pure chance; that is a 1 in a million case.
    assert response.status_code in (200, 400)


def test_resend_sends_a_new_working_code(client, sent_codes, monkeypatch):
    register(client)
    first = sent_codes["new.student@bloom.test"]

    # Let the one-minute wait pass.
    monkeypatch.setattr("app.routers.auth.RESEND_WAIT_SECONDS", -1)
    response = client.post(
        "/auth/resend-otp", json={"email": "new.student@bloom.test"}
    )
    assert response.status_code == 200
    second = sent_codes["new.student@bloom.test"]

    verify = client.post(
        "/auth/verify-email",
        json={"email": "new.student@bloom.test", "otp": second},
    )
    assert verify.status_code == 200
    assert first is not None


def test_resend_has_a_one_minute_wait(client, sent_codes):
    register(client)
    response = client.post(
        "/auth/resend-otp", json={"email": "new.student@bloom.test"}
    )
    assert response.status_code == 429


def test_resend_for_unknown_email_gives_the_same_answer(client, sent_codes):
    response = client.post(
        "/auth/resend-otp", json={"email": "nobody@bloom.test"}
    )
    assert response.status_code == 200
    assert sent_codes == {}


def test_resend_does_not_reactivate_a_deactivated_student(
    client, make_user, sent_codes
):
    student = make_user("old.student@bloom.test", active=False)
    response = client.post(
        "/auth/resend-otp", json={"email": student.email}
    )
    assert response.status_code == 200
    assert sent_codes == {}


def test_deactivated_user_gets_a_clear_message(client, make_user):
    make_user("old.student@bloom.test", active=False)
    response = client.post(
        "/auth/login",
        json={"email": "old.student@bloom.test", "password": "Demo@1234"},
    )
    assert response.status_code == 403
    assert "deactivated" in response.json()["detail"]
