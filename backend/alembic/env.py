from alembic import context

from app.db import engine
from app.models import Base

with engine.connect() as connection:
    # table rebuilds drop the old table, which must not cascade into its children;
    # SQLite ignores this pragma inside a transaction, hence the commits around it
    connection.exec_driver_sql("PRAGMA foreign_keys = OFF")
    connection.commit()
    # batch mode lets autogenerate emit SQLite-compatible ALTERs
    context.configure(connection=connection, target_metadata=Base.metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()
    # the pool hands this connection to the app next
    connection.exec_driver_sql("PRAGMA foreign_keys = ON")
    connection.commit()
