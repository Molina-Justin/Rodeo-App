from alembic import context

from app.db import engine
from app.models import Base

with engine.connect() as connection:
    # batch mode lets autogenerate emit SQLite-compatible ALTERs
    context.configure(connection=connection, target_metadata=Base.metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()
