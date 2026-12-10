"""Only links that point to a file we saved ourselves are accepted."""
import re

IMAGE_URL_PATTERN = re.compile(r"^/uploads/[a-f0-9]{32}\.(jpg|png|webp)$")


def check_image_url(value):
    if value in (None, ""):
        return None
    if not IMAGE_URL_PATTERN.match(value):
        raise ValueError("Invalid picture link.")
    return value
