"""Picture upload (opportunity covers and profile photos)."""
import io
from datetime import datetime, timedelta

from app import models
from app.routers import uploads

# Smallest valid-looking files (only the first bytes matter to the check).
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 50
JPG = b"\xff\xd8\xff\xe0" + b"0" * 50
WEBP = b"RIFF" + b"0000" + b"WEBP" + b"0" * 20


def upload(client, headers, content, name="pic.png", mime="image/png"):
    return client.post(
        "/uploads/image",
        files={"file": (name, io.BytesIO(content), mime)},
        headers=headers,
    )


def remove_file(url):
    (uploads.UPLOAD_DIR / url.split("/")[-1]).unlink(missing_ok=True)


def test_upload_png_jpg_webp(client, make_user, login):
    make_user("stu@bloom.test")
    h = login("stu@bloom.test")
    for content in (PNG, JPG, WEBP):
        response = upload(client, h, content)
        assert response.status_code == 201, response.text
        url = response.json()["url"]
        assert url.startswith("/uploads/")
        served = client.get(url)
        assert served.status_code == 200
        assert served.content == content
        remove_file(url)


def test_upload_needs_login(client):
    assert upload(client, {}, PNG).status_code in (401, 403)


def test_fake_image_is_rejected_even_with_image_name(client, make_user, login):
    make_user("stu@bloom.test")
    h = login("stu@bloom.test")
    response = upload(client, h, b"<script>alert(1)</script>", "evil.png", "image/png")
    assert response.status_code == 415


def test_big_file_is_rejected(client, make_user, login):
    make_user("stu@bloom.test")
    h = login("stu@bloom.test")
    big = b"\x89PNG\r\n\x1a\n" + b"0" * (2 * 1024 * 1024 + 10)
    assert upload(client, h, big).status_code == 413


def test_opportunity_cover_is_saved_and_shown(client, db, make_user, login):
    org = make_user("org@bloom.test", role="organization")
    h = login("org@bloom.test")
    url = upload(client, h, JPG, "c.jpg", "image/jpeg").json()["url"]
    try:
        created = client.post(
            "/organizations/opportunities",
            json={
                "title": "With cover",
                "description": "x",
                "type": "workshop",
                "image_url": url,
                "city": "Dammam",
                "start_date": "2027-03-10T00:00:00",
                "end_date": "2027-03-12T23:59:59",
                "application_deadline": "2027-03-01T23:59:59",
            },
            headers=h,
        )
        assert created.status_code == 201, created.text
        opp = db.query(models.Opportunity).one()
        opp.status = models.ReviewStatus.approved
        db.commit()

        listed = client.get("/opportunities/").json()
        assert listed[0]["image_url"] == url
        assert client.get(f"/opportunities/{opp.id}").json()["image_url"] == url
        mine = client.get("/organizations/me/opportunities", headers=h).json()
        assert mine[0]["image_url"] == url
        assert org.id
    finally:
        remove_file(url)


def test_cover_link_must_point_to_our_uploads(client, make_user, login):
    make_user("org@bloom.test", role="organization")
    h = login("org@bloom.test")
    for bad in ("http://evil.com/x.png", "/uploads/../../etc/passwd", "/uploads/abc.png"):
        response = client.post(
            "/organizations/opportunities",
            json={"title": "T", "description": "x", "type": "workshop", "image_url": bad},
            headers=h,
        )
        assert response.status_code == 422, bad


def test_profile_photo_is_saved(client, make_user, login):
    make_user("stu@bloom.test")
    h = login("stu@bloom.test")
    url = upload(client, h, PNG).json()["url"]
    try:
        saved = client.put("/students/me/profile", json={"photo_url": url}, headers=h)
        assert saved.status_code == 200, saved.text
        assert saved.json()["photo_url"] == url
        assert client.get("/students/me/profile", headers=h).json()["photo_url"] == url
    finally:
        remove_file(url)


def test_profile_photo_link_is_checked(client, make_user, login):
    make_user("stu@bloom.test")
    h = login("stu@bloom.test")
    response = client.put(
        "/students/me/profile", json={"photo_url": "http://evil.com/a.png"}, headers=h
    )
    assert response.status_code == 422
