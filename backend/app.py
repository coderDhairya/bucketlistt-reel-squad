import json
import uuid
from datetime import date
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .db import get_conn, init_db
from .extractor import extract_with_ollama_if_available, fetch_url_via_ytdlp, match_experiences

app = FastAPI(title="Bucketlistt Reel-to-Squad API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
STATIC_DIR = Path(__file__).resolve().parent / "static"


@app.on_event("startup")
def on_startup() -> None:
    init_db(reset=False)


class ExtractRequest(BaseModel):
    reel_id: str | None = None
    external_url: str | None = None
    source_channel: str = "ig_clone"
    custom_caption: str | None = None


class VoteRequest(BaseModel):
    friend_name: str
    holiday_ids: list[str]


class LockRequest(BaseModel):
    holiday_id: str
    lock_type: str = "partial_hold"


class HubConfirmRequest(BaseModel):
    experience_id: str


class EventRequest(BaseModel):
    type: str
    squad_id: str | None = None


# Funnel events the frontend may report. Server-side events (squad_created, vote) are logged directly.
CLIENT_EVENT_TYPES = {"squad_view", "share_whatsapp", "share_copy", "book_click"}


def _log_event(conn, event_type: str, squad_id: str | None) -> None:
    conn.execute("INSERT INTO events (event_type, squad_id) VALUES (?, ?)", (event_type, squad_id))


def _fetch_experience_bundle(conn, experience_id: str) -> dict[str, Any]:
    exp_row = conn.execute("SELECT * FROM experiences WHERE id = ?", (experience_id,)).fetchone()
    if not exp_row:
        raise HTTPException(status_code=404, detail="Experience not found")

    exp = dict(exp_row)
    exp["closed_months"] = json.loads(exp["closed_months"])

    monthly = [
        dict(r)
        for r in conn.execute(
            "SELECT month, month_name, season_type, avg_price, savings_pct FROM monthly_pricing WHERE experience_id = ? ORDER BY month",
            (experience_id,),
        ).fetchall()
    ]
    return {"experience": exp, "monthly_pricing": monthly}


def _compute_best_overlap(votes: dict[str, list[str]], holidays: list[dict[str, Any]]) -> dict[str, Any] | None:
    if not votes:
        return None
    counts: dict[str, int] = {h["id"]: 0 for h in holidays}
    for picked in votes.values():
        for hid in picked:
            if hid in counts:
                counts[hid] += 1
    best_id = max(counts, key=lambda k: counts[k])
    best_count = counts[best_id]
    if best_count == 0:
        return None
    hol = next(h for h in holidays if h["id"] == best_id)
    return {
        "holiday_id": best_id,
        "label": hol["label"],
        "date_range": hol["date_range"],
        "count": best_count,
        "total_voters": len(votes),
        "threshold_met": best_count >= 3,
    }


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/ig-reels")
def list_ig_reels() -> dict[str, Any]:
    conn = get_conn()
    rows = conn.execute("SELECT * FROM ig_reels").fetchall()
    conn.close()
    reels = []
    for r in rows:
        item = dict(r)
        item["sample_comments"] = json.loads(item["sample_comments"])
        reels.append(item)
    return {"reels": reels}


@app.get("/api/experiences")
def list_experiences() -> dict[str, Any]:
    conn = get_conn()
    rows = [dict(r) for r in conn.execute("SELECT id, title, hub, category, verified_price FROM experiences").fetchall()]
    conn.close()
    return {"experiences": rows}


@app.post("/api/extract")
async def extract_reel(req: ExtractRequest) -> dict[str, Any]:
    conn = get_conn()
    experiences = [dict(r) for r in conn.execute("SELECT * FROM experiences").fetchall()]

    steps: list[dict[str, str]] = []
    reel_title = ""
    raw_text = ""
    ytdlp_used = False

    if req.reel_id:
        row = conn.execute("SELECT * FROM ig_reels WHERE id = ?", (req.reel_id,)).fetchone()
        if not row:
            conn.close()
            raise HTTPException(status_code=404, detail="Reel not found")
        reel = dict(row)
        reel_title = reel["title"]
        comments = " ".join(json.loads(reel["sample_comments"]))
        raw_text = f"{reel['title']} {reel['caption']} {comments}"
        steps.append({"step": "ingest", "detail": f"Received Reel from {reel['creator']} via {req.source_channel}"})
    elif req.external_url:
        ytdlp_used = True
        steps.append({"step": "ytdlp", "detail": "Fetching metadata via yt-dlp..."})
        meta = fetch_url_via_ytdlp(req.external_url)
        if not meta["ok"]:
            conn.close()
            raise HTTPException(
                status_code=400,
                detail="Could not fetch gated URL directly (use a public YouTube Short or select a Reel from the IG Clone).",
            )
        reel_title = meta["title"]
        raw_text = f"{meta['title']} {meta['caption']} {' '.join(meta['tags'])} {' '.join(meta['comments'])}"
    elif req.custom_caption:
        reel_title = req.custom_caption[:60]
        raw_text = req.custom_caption
        steps.append({"step": "ingest", "detail": "Analyzing custom Reel caption & clues"})
    else:
        conn.close()
        raise HTTPException(status_code=400, detail="Provide reel_id, external_url, or custom_caption")

    steps.append({"step": "ai_parse", "detail": "Extracting activity, hub & reel price claims..."})
    llm_hint = await extract_with_ollama_if_available(raw_text)
    match = match_experiences(raw_text, experiences, llm_hint=llm_hint)

    if match["is_unmatched"]:
        conn.execute(
            "INSERT INTO unmatched_demand (raw_title, detected_hub, source_url) VALUES (?,?,?)",
            (reel_title, (llm_hint or {}).get("hub"), req.external_url or req.reel_id),
        )

    steps.append({"step": "okghumo", "detail": "Grounded in OkGhumo slots, safety rules & 4 upcoming holidays"})

    squad_id = f"sq-{uuid.uuid4().hex[:6]}"
    initial_votes = {}
    conn.execute(
        """
        INSERT INTO squad_polls
        (id, experience_id, reel_title, source_channel, confidence, needs_disambiguation,
         is_unmatched, candidate_ids_json, claimed_price, extracted_clues_json, votes_json)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)
        """,
        (
            squad_id,
            match["matched_id"],
            reel_title,
            req.source_channel,
            match["confidence"],
            1 if match["needs_disambiguation"] else 0,
            1 if match["is_unmatched"] else 0,
            json.dumps(match["candidate_ids"]),
            match["claimed_price"],
            json.dumps(match["clues"]),
            json.dumps(initial_votes),
        ),
    )
    _log_event(conn, "squad_created", squad_id)
    conn.commit()
    conn.close()

    return {
        "squad_id": squad_id,
        "ytdlp_used": ytdlp_used,
        "ai_mode": "ollama_qwen2.5:3b" if llm_hint else "grounded_nlp_matcher",
        "steps": steps,
        "confidence": match["confidence"],
        "needs_disambiguation": match["needs_disambiguation"],
        "is_unmatched": match["is_unmatched"],
    }


@app.get("/api/squad/{squad_id}")
def get_squad(squad_id: str) -> dict[str, Any]:
    conn = get_conn()
    poll_row = conn.execute("SELECT * FROM squad_polls WHERE id = ?", (squad_id,)).fetchone()
    if not poll_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Squad link not found")

    poll = dict(poll_row)
    bundle = _fetch_experience_bundle(conn, poll["experience_id"])

    # Current date + 4 upcoming holidays (shifted if simulated_offset_days > 0)
    base_date = date(2026, 12, 12)
    cutoff_iso = "2027-01-10" if poll["simulated_offset_days"] >= 30 else base_date.isoformat()

    holiday_rows = conn.execute(
        """
        SELECT h.*, s.slots_left, s.dynamic_price
        FROM holidays h
        JOIN okghumo_slots s ON s.holiday_id = h.id AND s.experience_id = ?
        WHERE h.start_date >= ?
        ORDER BY h.start_date ASC
        LIMIT 4
        """,
        (poll["experience_id"], cutoff_iso),
    ).fetchall()
    holidays = [dict(r) for r in holiday_rows]

    candidate_ids = json.loads(poll["candidate_ids_json"])
    candidates = []
    if candidate_ids:
        placeholders = ",".join("?" for _ in candidate_ids)
        rows_by_id = {
            r["id"]: dict(r)
            for r in conn.execute(
                f"SELECT id, title, hub, verified_price FROM experiences WHERE id IN ({placeholders})",
                candidate_ids,
            ).fetchall()
        }
        candidates = [rows_by_id[cid] for cid in candidate_ids if cid in rows_by_id]

    votes = json.loads(poll["votes_json"])
    reel_row = conn.execute(
        "SELECT video_url, creator FROM ig_reels WHERE title = ? OR target_experience_id = ? LIMIT 1",
        (poll["reel_title"], poll["experience_id"]),
    ).fetchone()
    conn.close()

    return {
        "squad": {
            "id": poll["id"],
            "reel_title": poll["reel_title"],
            "reel_video_url": reel_row["video_url"] if reel_row else None,
            "reel_creator": reel_row["creator"] if reel_row else None,
            "source_channel": poll["source_channel"],
            "confidence": poll["confidence"],
            "needs_disambiguation": bool(poll["needs_disambiguation"]),
            "is_unmatched": bool(poll["is_unmatched"]) if "is_unmatched" in poll else False,
            "claimed_price": poll["claimed_price"],
            "clues": json.loads(poll["extracted_clues_json"]),
            "lock_status": poll["lock_status"],
            "lock_type": poll["lock_type"],
            "locked_holiday_id": poll["locked_holiday_id"],
            "simulated_offset_days": poll["simulated_offset_days"],
            "current_reference_date": cutoff_iso,
        },
        "experience": bundle["experience"],
        "monthly_pricing": bundle["monthly_pricing"],
        "upcoming_holidays": holidays,
        "candidates": candidates,
        "votes": votes,
        "best_overlap": _compute_best_overlap(votes, holidays),
    }


@app.post("/api/squad/{squad_id}/confirm-hub")
def confirm_hub(squad_id: str, req: HubConfirmRequest) -> dict[str, Any]:
    conn = get_conn()
    conn.execute(
        "UPDATE squad_polls SET experience_id = ?, needs_disambiguation = 0, is_unmatched = 0 WHERE id = ?",
        (req.experience_id, squad_id),
    )
    conn.commit()
    conn.close()
    return get_squad(squad_id)


@app.post("/api/squad/{squad_id}/vote")
def vote_squad(squad_id: str, req: VoteRequest) -> dict[str, Any]:
    name = req.friend_name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Friend name is required")
    conn = get_conn()
    row = conn.execute("SELECT votes_json FROM squad_polls WHERE id = ?", (squad_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Squad not found")
    votes = json.loads(row["votes_json"])
    votes[name] = req.holiday_ids
    conn.execute("UPDATE squad_polls SET votes_json = ? WHERE id = ?", (json.dumps(votes), squad_id))
    _log_event(conn, "vote", squad_id)
    conn.commit()
    conn.close()
    return get_squad(squad_id)


@app.post("/api/squad/{squad_id}/lock")
def lock_squad(squad_id: str, req: LockRequest) -> dict[str, Any]:
    conn = get_conn()
    conn.execute(
        "UPDATE squad_polls SET lock_status = 'locked', lock_type = ?, locked_holiday_id = ? WHERE id = ?",
        (req.lock_type, req.holiday_id, squad_id),
    )
    conn.commit()
    conn.close()
    return get_squad(squad_id)


@app.post("/api/squad/{squad_id}/simulate-revival")
def simulate_revival(squad_id: str) -> dict[str, Any]:
    conn = get_conn()
    conn.execute("UPDATE squad_polls SET simulated_offset_days = 30 WHERE id = ?", (squad_id,))
    conn.commit()
    conn.close()
    return get_squad(squad_id)


@app.post("/api/event", status_code=204)
def record_event(req: EventRequest) -> None:
    if req.type not in CLIENT_EVENT_TYPES:
        raise HTTPException(status_code=400, detail="Unknown event type")
    squad_id = (req.squad_id or "")[:32] or None
    conn = get_conn()
    _log_event(conn, req.type, squad_id)
    conn.commit()
    conn.close()


@app.get("/api/stats")
def funnel_stats() -> dict[str, Any]:
    """Funnel numbers for the pitch: used -> shared -> voted -> clicked through to Bucketlistt."""
    conn = get_conn()
    events = {
        r["event_type"]: {"total": r["total"], "squads": r["squads"]}
        for r in conn.execute(
            "SELECT event_type, COUNT(*) AS total, COUNT(DISTINCT squad_id) AS squads FROM events GROUP BY event_type"
        ).fetchall()
    }
    voter_counts = []
    # Only squads created since tracking started, so old test data doesn't skew the funnel
    for r in conn.execute(
        "SELECT votes_json FROM squad_polls WHERE id IN (SELECT squad_id FROM events WHERE event_type = 'squad_created')"
    ).fetchall():
        votes = json.loads(r["votes_json"] or "{}")
        voter_counts.append(sum(1 for ids in votes.values() if ids))
    squads_shared = conn.execute(
        "SELECT COUNT(DISTINCT squad_id) FROM events WHERE event_type IN ('share_whatsapp', 'share_copy')"
    ).fetchone()[0]
    conn.close()

    def squads_with(event_type: str) -> int:
        return events.get(event_type, {}).get("squads", 0)

    created = squads_with("squad_created")
    squads_with_votes = sum(1 for n in voter_counts if n > 0)
    return {
        "squads_created": created,
        "squads_shared": squads_shared,
        "share_clicks": {
            "whatsapp": events.get("share_whatsapp", {}).get("total", 0),
            "copy_link": events.get("share_copy", {}).get("total", 0),
        },
        "squad_link_opens": events.get("squad_view", {}).get("total", 0),
        "squads_with_votes": squads_with_votes,
        "total_voters": sum(voter_counts),
        "avg_voters_per_voted_squad": round(sum(voter_counts) / squads_with_votes, 2) if squads_with_votes else 0,
        "squads_with_2plus_voters": sum(1 for n in voter_counts if n >= 2),
        "bucketlistt_clicks": events.get("book_click", {}).get("total", 0),
        "squads_clicked_through": squads_with("book_click"),
        "click_through_rate": round(squads_with("book_click") / created, 3) if created else 0,
        "events": events,
    }


@app.get("/api/demand-leads")
def demand_leads() -> dict[str, Any]:
    conn = get_conn()
    rows = [dict(r) for r in conn.execute("SELECT * FROM unmatched_demand ORDER BY id DESC LIMIT 10").fetchall()]
    conn.close()
    return {"leads": rows}


# Serve WhatsApp OpenGraph tags when social crawlers inspect /squad/{id}, else serve React SPA
@app.get("/squad/{squad_id}")
def serve_squad_og_or_spa(squad_id: str, request: Request):
    ua = (request.headers.get("user-agent") or "").lower()
    is_crawler = any(bot in ua for bot in ("whatsapp", "facebookexternalhit", "twitterbot", "slackbot", "telegram"))
    if is_crawler:
        conn = get_conn()
        row = conn.execute(
            """
            SELECT s.id, e.title, e.hub, e.verified_price, e.eligibility_rules, e.image_url
            FROM squad_polls s JOIN experiences e ON s.experience_id = e.id
            WHERE s.id = ?
            """,
            (squad_id,),
        ).fetchone()
        conn.close()
        if row:
            html = f"""<!doctype html>
<html><head>
<meta charset="utf-8" />
<meta property="og:title" content="{row['title']} — ₹{row['verified_price']}/head (Verified)" />
<meta property="og:description" content="{row['eligibility_rules']} • Vote on upcoming Long Weekends & lock your squad on Bucketlistt" />
<meta property="og:image" content="{row['image_url']}" />
<meta property="og:type" content="website" />
<title>{row['title']} | Bucketlistt Squad</title>
</head><body></body></html>"""
            return HTMLResponse(html)

    index_file = FRONTEND_DIST / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return HTMLResponse("Frontend build not found yet. Run Vite build or use :5173 in dev.")


if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")


@app.get("/{full_path:path}")
def spa_fallback(full_path: str):
    if full_path:
        dist_root = FRONTEND_DIST.resolve()
        candidate = (dist_root / full_path).resolve()
        if candidate.is_relative_to(dist_root) and candidate.is_file():
            return FileResponse(candidate)
    index_file = FRONTEND_DIST / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return HTMLResponse("Bucketlistt API is running. Start frontend dev server or build frontend/dist.")
