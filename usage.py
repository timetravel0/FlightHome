"""Request accounting uses UTC days independently of upstream Retry-After."""
import sqlite3
from contextlib import closing

from providers import FI, LOL

LIMIT = 400
RESERVE = 50


class Usage:
    def __init__(self, path):
        self.path = path
        with closing(sqlite3.connect(path)) as db, db:
            db.execute("""CREATE TABLE IF NOT EXISTS feed_usage(
                day INTEGER, provider TEXT, requests INTEGER NOT NULL,
                PRIMARY KEY(day,provider))""")

    def reserve(self, provider, search, now):
        day = int(now // 86400)
        cap = LIMIT if search else LIMIT - RESERVE
        with closing(sqlite3.connect(self.path)) as db, db:
            # Charge before dispatch, including errors. SQLite serializes writers.
            return db.execute("""INSERT INTO feed_usage VALUES(?,?,1)
                ON CONFLICT(day,provider) DO UPDATE SET requests=requests+1
                WHERE provider<>? OR requests<?""",
                (day, provider.name, LOL.name, cap)).rowcount == 1

    def status(self, now):
        day = int(now // 86400)
        with closing(sqlite3.connect(self.path)) as db:
            counts = dict(db.execute("SELECT provider,requests FROM feed_usage WHERE day=?", (day,)))
        used = counts.get(LOL.name, 0)
        return dict(primary=counts.get(FI.name, 0), backup=used, limit=LIMIT,
                    remaining=max(0, LIMIT-used), polls=max(0, LIMIT-RESERVE-used),
                    reset=(day+1)*86400)


class Cadence:
    def __init__(self, interval):
        self.interval = max(10, interval)
        self.seen = self.last = -float('inf')

    def heartbeat(self, now):
        self.seen = now

    def slow(self, now):
        return now - self.seen > 120

    def period(self, now):
        return 300 if self.slow(now) else self.interval

    def wait(self, now):
        return max(0, self.last + self.period(now) - now)
