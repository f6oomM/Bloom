"""Small helper that creates in-app notifications.

It only adds the row to the session. The route that calls it commits, so the
notification is saved together with the change that caused it (or not at all).
"""
from . import models


def notify(db, user_id, type_, message, opportunity_id=None):
    db.add(
        models.Notification(
            user_id=user_id,
            type=type_,
            message=message[:500],
            opportunity_id=opportunity_id,
        )
    )
