import json
import os
import re
from typing import Any

import httpx
import yt_dlp


def fetch_url_via_ytdlp(url: str) -> dict[str, Any]:
    """Extract metadata from a public video URL via yt-dlp without downloading heavy media."""
    ydl_opts = {
        "quiet": True,
        "no_warnings": True,
        "skip_download": True,
        "socket_timeout": 8,
    }
    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=False)
            tags = info.get("tags") or []
            comments = [c.get("text", "") for c in (info.get("comments") or [])[:5]]
            return {
                "ok": True,
                "title": info.get("title") or "Shared Video Adventure",
                "caption": (info.get("description") or "")[:600],
                "tags": tags[:10],
                "comments": comments,
                "uploader": info.get("uploader") or "@creator",
                "thumbnail": info.get("thumbnail") or "",
            }
    except Exception as exc:
        return {
            "ok": False,
            "error": str(exc),
        }


async def extract_with_ollama_if_available(raw_text: str) -> dict[str, Any] | None:
    """Optionally call local Ollama qwen2.5:3b if running; return None cleanly in cloud deployments."""
    ollama_url = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434/v1/chat/completions")
    if os.getenv("DISABLE_OLLAMA", "").lower() in ("1", "true"):
        return None

    prompt = (
        "Extract structured travel-activity JSON from this Reel metadata. "
        "Return ONLY JSON with keys: activity (one of: bungee, rafting, paragliding, adventure, scuba, camping, swing), "
        "hub (city/region string or null), claimed_price (integer or null), clues (array of short strings).\n\n"
        f"Metadata:\n{raw_text[:1000]}"
    )
    payload = {
        "model": os.getenv("OLLAMA_MODEL", "qwen2.5:3b"),
        "messages": [{"role": "user", "content": prompt}],
        "response_format": {"type": "json_object"},
        "temperature": 0.1,
    }
    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            resp = await client.post(ollama_url, json=payload)
            if resp.status_code == 200:
                content = resp.json()["choices"][0]["message"]["content"]
                return json.loads(content)
    except Exception:
        return None
    return None


def extract_claimed_price(text: str) -> int | None:
    match = re.search(r"(?:₹|rs\.?\s*|inr\s*)(\d{3,5})", text, re.IGNORECASE)
    if match:
        return int(match.group(1))
    return None


def match_experiences(text: str, experiences: list[dict[str, Any]], llm_hint: dict[str, Any] | None = None) -> dict[str, Any]:
    """Score Reel clues against Bucketlistt's SQLite catalog with deterministic grounding + confidence."""
    lower_text = text.lower()
    if llm_hint:
        hint_parts = [str(llm_hint.get("activity") or ""), str(llm_hint.get("hub") or "")]
        lower_text = f"{lower_text} {' '.join(hint_parts).lower()}"

    tokens = set(re.findall(r"[a-z0-9]+", lower_text))
    scored: list[tuple[float, dict[str, Any], list[str]]] = []

    for exp in experiences:
        kw_tokens = set(re.findall(r"[a-z0-9]+", exp["keywords"].lower()))
        overlap = sorted(tokens & kw_tokens)
        score = float(len(overlap))

        if exp["hub"].lower() in lower_text:
            score += 2.5
        if exp["category"].lower() in lower_text:
            score += 2.0
        if llm_hint and llm_hint.get("activity") == exp["category"]:
            score += 1.5
        if llm_hint and llm_hint.get("hub") and str(llm_hint["hub"]).lower() in exp["hub"].lower():
            score += 2.0

        scored.append((score, exp, overlap))

    scored.sort(key=lambda item: item[0], reverse=True)
    best_score, best_exp, best_clues = scored[0]
    second_score = scored[1][0] if len(scored) > 1 else 0.0

    # Check if location hub is ambiguous (e.g., bungee without Rishikesh vs Lonavala)
    hub_explicit = any(e["hub"].lower().split()[0] in lower_text for e in experiences)
    raw_conf = min(0.97, max(0.45, 0.52 + (best_score - second_score) * 0.09 + (0.14 if hub_explicit else -0.05)))

    is_unmatched = best_score < 1.5
    needs_disambig = is_unmatched or (not hub_explicit) or (best_score - second_score < 1.5)
    if is_unmatched:
        # Fallback when scraped Reel can't be matched confidently: surface partial matches + up to 4 diverse Bucketlistt options
        seen_ids: list[str] = [item[1]["id"] for item in scored if item[0] > 0][:4]
        seen_cats: set[str] = {
            item[1]["category"] for item in scored if item[1]["id"] in seen_ids
        }
        for _, exp, _ in scored:
            if len(seen_ids) >= 4:
                break
            if exp["id"] not in seen_ids and exp["category"] not in seen_cats:
                seen_ids.append(exp["id"])
                seen_cats.add(exp["category"])
        for _, exp, _ in scored:
            if len(seen_ids) >= 4:
                break
            if exp["id"] not in seen_ids:
                seen_ids.append(exp["id"])
        candidates = seen_ids
    else:
        candidates = [item[1]["id"] for item in scored[:2] if item[0] > 0] or [best_exp["id"]]

    claimed_price = (llm_hint or {}).get("claimed_price") or extract_claimed_price(text)

    return {
        "matched_id": best_exp["id"],
        "confidence": round(raw_conf, 2),
        "needs_disambiguation": needs_disambig,
        "candidate_ids": candidates,
        "claimed_price": claimed_price,
        "clues": best_clues[:6] or [best_exp["category"], best_exp["hub"]],
        "is_unmatched": is_unmatched,
    }
