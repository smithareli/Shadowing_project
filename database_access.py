import os
from contextlib import contextmanager
from dotenv import load_dotenv
import psycopg2
from psycopg2.extras import RealDictCursor
from datetime import timedelta
from statistics import mean

MAX_LATE_DAYS = 45  
load_dotenv()
TODAY_ET = "(NOW() AT TIME ZONE 'America/New_York')::date"


@contextmanager
def get_cursor():
    conn = psycopg2.connect(os.getenv("DATABASE_URL"))
    try:
        with conn:  # commits on success, rolls back on error
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                yield cur
    finally:
        conn.close()  # runs after the transaction is finished


def pull_data(user_id):
    with get_cursor() as cur:
        cur.execute("""
            SELECT start_date, end_date, is_predicted
            FROM cycle WHERE userid = %s ORDER BY start_date;
        """, (user_id,))
        rows = [dict(r) for r in cur.fetchall()]
    today = get_current_date()

    predicted = [r for r in rows if r["is_predicted"]]
    first = min((r["start_date"] for r in predicted), default=None)
    late = (today - first).days if first else 0

    shift = timedelta(days=min(late, MAX_LATE_DAYS)) if late > 0 else timedelta(0)
    for r in rows:
        r["late_start"] = r["late_end"] = None
        if r["is_predicted"]:
            if late > 0 and r["start_date"] == first:
                r["late_start"] = r["start_date"]
                r["late_end"] = today - timedelta(days=1)   # grey from the expected day to yesterday
            r["start_date"] += shift
            r["end_date"] += shift
        r["is_current"] = (not r["is_predicted"]) and r["start_date"] <= today <= r["end_date"]
    return rows
def pull_history(user_id):
    with get_cursor() as cur:
        cur.execute("SELECT start_date, end_date, is_predicted FROM cycle WHERE is_predicted = FALSE AND userid = %s ORDER BY start_date;", (user_id,))
        return cur.fetchall()
def replace_current_cycle(start, end, user_id):
    with get_cursor() as cur:
        # predictions are regenerated from the new history
        cur.execute("DELETE FROM cycle WHERE is_predicted = TRUE AND userid = %s;", (user_id,))
        # editing: replace only the actual period this range overlaps or sits next to (10-day buffer)
        cur.execute("""
            DELETE FROM cycle
            WHERE userid = %s AND is_predicted = FALSE
              AND start_date <= %s::date + 10 AND end_date >= %s::date - 10;
        """, (user_id, end, start))
        cur.execute("""
            INSERT INTO cycle (start_date, end_date, is_predicted, is_current, created_at, userid)
            VALUES (%s, %s, FALSE, FALSE, now(), %s);
        """, (start, end, user_id))

def check_cycle(user_id):
    with get_cursor() as cur:
        cur.execute("SELECT COUNT(*) FROM cycle WHERE is_predicted = TRUE AND userid = %s;", (user_id,))
        num_predicted = cur.fetchone()["count"]
        return max(0, 2 - num_predicted)


def add_new_cycle(start_date, end_date, predicted, created_at, user_id):
    with get_cursor() as cur:
        cur.execute(
            """INSERT INTO cycle (user_id, start_date, end_date, ovulation_phase_sd,
                                  luteal_phase_sd, is_predicted, created_at, userid)
               VALUES (NULL, %s, %s, NULL, NULL, %s, %s, %s);""",
            (start_date, end_date, predicted, created_at, user_id),
        )
def get_current_date():
    with get_cursor() as cur:
        cur.execute(f"SELECT {TODAY_ET} AS current_date;")
        return cur.fetchone()["current_date"]


def add_daily_insight(phase, user_id, symptom=None, Tips=None, Reccommendations=None, Task_ids=None):
    with get_cursor() as cur:
        cur.execute("SELECT pg_advisory_xact_lock(4301, 1);")
        cur.execute(
            f"""INSERT INTO daily_insights (symptoms, recommendations, tips, task_ids, phase, daily_date, userid)
                SELECT %s, %s, %s, %s, %s, {TODAY_ET}, %s
                WHERE NOT EXISTS (
                    SELECT 1 FROM daily_insights WHERE daily_date = {TODAY_ET} AND userid = %s
                );""",
            (symptom, Reccommendations, Tips, Task_ids, phase, user_id, user_id),
        )


def get_daily_insight(user_id):
    with get_cursor() as cur:
        cur.execute(
            f"""SELECT * FROM daily_insights
                WHERE daily_date = {TODAY_ET} AND userid = %s
                LIMIT 1;""",
            (user_id,),
        )
        return cur.fetchall()


def delete_todays_insight(user_id):
    with get_cursor() as cur:
        cur.execute(
            f"DELETE FROM daily_insights WHERE daily_date = {TODAY_ET} AND userid = %s;",
            (user_id,),
        )


def check_daily_insight(user_id):
    with get_cursor() as cur:
        cur.execute(
            f"SELECT COUNT(*) FROM daily_insights WHERE daily_date = {TODAY_ET} AND userid = %s;",
            (user_id,),
        )
        return cur.fetchone()["count"] > 0

    
def add_task(task_name, task_description, task_location, task_start_date, task_end_date, task_start_time, task_end_time,user_id,external_id=None, source="manual"):
    with get_cursor() as cur:
        cur.execute(
            """INSERT INTO task (name, description, location, start_date, end_date, start_time, end_time, external_id, source, userid, done)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s,%s, false)
               ON CONFLICT (external_id) DO UPDATE SET
               name=EXCLUDED.name,
               description= EXCLUDED.description,
               location= EXCLUDED.location,
               start_date= EXCLUDED.start_date,
               end_date= EXCLUDED.end_date,
               start_time= EXCLUDED.start_time,
               end_time = EXCLUDED.end_time;""",
            (task_name, task_description, task_location, task_start_date, task_end_date, task_start_time, task_end_time, external_id, source, user_id),
        )
def get_tasks(user_id):
    with get_cursor() as cur:
        cur.execute("""
            SELECT * FROM task
            WHERE (start_date <= (NOW() AT TIME ZONE 'America/New_York')::date
            AND end_date   >= (NOW() AT TIME ZONE 'America/New_York')::date AND userid= %s) OR (end_date <=(NOW() AT TIME ZONE 'America/New_York')::date AND done=false AND userid=%s) ORDER BY start_time;
        """, (user_id,user_id))       
        return cur.fetchall()
def task_for_recs(user_id):
    with get_cursor() as cur:
        cur.execute("""
            SELECT id, name, start_time, end_time
            FROM task
            WHERE userid = %s
              AND done = false
              AND source IS DISTINCT FROM 'google'
              AND start_time IS NOT NULL AND end_time IS NOT NULL
              AND end_date >= (NOW() AT TIME ZONE 'America/New_York')::date - 7
            ORDER BY start_time
            LIMIT 30;
        """, (user_id,))
        return cur.fetchall()
def set_task_done(task_id, done, user_id):
    with get_cursor() as cur:
        cur.execute("UPDATE task SET done = %s WHERE id = %s AND userid = %s;", (done, task_id, user_id))
        return cur.rowcount
def add_goals(productivity, fitness, energy, learning, user_id):
    with get_cursor() as cur:
        cur.execute(""" UPDATE profile SET goals = ARRAY[%s, %s, %s, %s]::text[] WHERE userid = %s;""", (productivity, fitness, energy, learning, user_id)
        )
        return cur.rowcount   
def get_goals(user_id): 
    with get_cursor() as cur:
        cur.execute("SELECT goals FROM profile WHERE userid = %s;", (user_id,))
        row=cur.fetchone()
        g = (row["goals"] if row and row["goals"] else [None] * 4)
        return {"productivity": g[0], "fitness": g[1], "energy": g[2], "learning": g[3]}

def get_group(user_id):
    with get_cursor() as cur:
        cur.execute("SELECT * FROM recommendation_group WHERE userid=%s AND for_date = (NOW() AT TIME ZONE 'America/New_York')::date;", (user_id,))
        return cur.fetchone()

def get_pending_recommendations(user_id):
    with get_cursor() as cur:
        cur.execute("""
            SELECT r.id, r.task_id, r.reason,
                   r.start_date, r.end_date, r.start_time, r.end_time,
                   t.name AS task_name
            FROM recommendation r
            JOIN recommendation_group g ON g.id = r.group_id
            JOIN task t ON t.id = r.task_id AND t.userid = r.userid
            WHERE g.userid = %s
              AND g.for_date = (NOW() AT TIME ZONE 'America/New_York')::date
              AND r.status = 'pending'
              AND t.done = false
            ORDER BY r.start_time;
        """, (user_id,))
        return cur.fetchall()

def save_group(user_id, fingerprint, recs):
    with get_cursor() as cur:
        # create today's group, or update it if one exists (UNIQUE (userid, for_date))
        cur.execute("""
            INSERT INTO recommendation_group (userid, for_date, fingerprint)
            VALUES (%s, (NOW() AT TIME ZONE 'America/New_York')::date, %s)
            ON CONFLICT (userid, for_date)
            DO UPDATE SET fingerprint = EXCLUDED.fingerprint, generated_at = now()
            RETURNING id;
        """, (user_id, fingerprint))
        group_id = cur.fetchone()["id"]

        # clear the old recommendations for this group, then insert the new ones
        cur.execute("DELETE FROM recommendation WHERE group_id = %s;", (group_id,))
        for r in recs:
            cur.execute("""
                INSERT INTO recommendation
                  (group_id, task_id, userid, reason,
                   start_date, end_date, start_time, end_time)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s);
            """, (group_id, r["task_id"], user_id, r["reason"],
                  r["start_date"], r["end_date"], r["start_time"], r["end_time"]))
        return group_id

def todays_task_ids(user_id):
    with get_cursor() as cur:
        cur.execute("""
            SELECT id FROM task
            WHERE userid = %s
              AND start_date <= (NOW() AT TIME ZONE 'America/New_York')::date
              AND end_date   >= (NOW() AT TIME ZONE 'America/New_York')::date;
        """, (user_id,))
        return [row["id"] for row in cur.fetchall()]

def dismiss_recommendation(rec_id, user_id):
    with get_cursor() as cur:
        cur.execute(
            "UPDATE recommendation SET status = 'dismissed' WHERE id = %s AND userid = %s AND status = 'pending';",
            (rec_id, user_id),
        )
        return cur.rowcount
def apply_recommendation(rec_id, user_id):
    with get_cursor() as cur:
        cur.execute("""
            UPDATE task t
            SET start_date = r.start_date,
                end_date   = r.end_date,
                start_time = r.start_time,
                end_time   = r.end_time
            FROM recommendation r
            WHERE r.id = %s AND r.userid = %s AND r.status = 'pending'
              AND t.id = r.task_id AND t.userid = %s AND t.done = false;
        """, (rec_id, user_id, user_id))
        if cur.rowcount == 0:
            return False
        cur.execute(
            "UPDATE recommendation SET status = 'applied' WHERE id = %s AND userid = %s;",
            (rec_id, user_id),
        )
        return True
    
def get_tasks_between(user_id, start, end):
    with get_cursor() as cur:
        cur.execute("""
            SELECT id, name, description, location, source, start_date, end_date,
                   start_time, end_time, done
            FROM task
            WHERE userid = %s AND start_date <= %s AND end_date >= %s
            ORDER BY start_time NULLS LAST;
        """, (user_id, end, start))
        return cur.fetchall()
def predict_from_history(history, n=2):
    actual = sorted((h for h in history if not h["is_predicted"]), key=lambda c: c["start_date"])
    if not actual:
        return []
    starts = [c["start_date"] for c in actual]
    gaps = [(b - a).days for a, b in zip(starts, starts[1:])]
    cycle_len = round(mean(gaps[-6:])) if gaps else 28        # 28 until there's real data
    cycle_len = min(max(cycle_len, 21), 45)
    period_len = max(round(mean((c["end_date"] - c["start_date"]).days + 1 for c in actual[-6:])), 1)
    out, nxt = [], starts[-1]
    for _ in range(n):
        nxt = nxt + timedelta(days=cycle_len)
        out.append((nxt, nxt + timedelta(days=period_len - 1)))
    return out


def refresh_predictions(user_id, history, n=2):
    cycles = predict_from_history(history, n)
    if not cycles:
        return
    with get_cursor() as cur:
        cur.execute("DELETE FROM cycle WHERE is_predicted = TRUE AND userid = %s;", (user_id,))
        for start, end in cycles:
            cur.execute("""
                INSERT INTO cycle (start_date, end_date, is_predicted, is_current, created_at, userid)
                VALUES (%s, %s, TRUE, FALSE, now(), %s);
            """, (start, end, user_id))

def update_task(task_id, name, description, location, start_date, end_date,
                start_time, end_time, user_id):
    with get_cursor() as cur:
        cur.execute("""
            UPDATE task
            SET name=%s, description=%s, location=%s, start_date=%s, end_date=%s,
                start_time=%s, end_time=%s
            WHERE id=%s AND userid=%s AND source IS DISTINCT FROM 'google';
        """, (name, description, location, start_date, end_date,
              start_time, end_time, task_id, user_id))
        updated = cur.rowcount
        if updated:   # a pending suggestion built on the old time is now stale
            cur.execute("""UPDATE recommendation SET status='dismissed'
                           WHERE task_id=%s AND userid=%s AND status='pending';""",
                        (task_id, user_id))
        return updated