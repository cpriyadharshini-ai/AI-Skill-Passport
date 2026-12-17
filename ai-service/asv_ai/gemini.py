"""Optional Gemini call: writes plain-language improvement tips for a resume summary.
Used ONLY for suggestions. Never used for scoring, skill verification or certificate checks.
Requires GEMINI_API_KEY. Failures are returned as a status, never raised."""
import requests

from . import config


def improvement_tips(summary):
    if not config.GEMINI_API_KEY:
        return {"available": False, "reason": "GEMINI_API_KEY not set", "tips": None}
    prompt = ("You are a career coach. Based ONLY on this structured resume summary, give 5 short, concrete "
              "suggestions to improve ATS readability. Do not invent facts about the candidate.\n\n" + summary)
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{config.GEMINI_MODEL}:generateContent"
    try:
        r = requests.post(url, headers={"x-goog-api-key": config.GEMINI_API_KEY, "Content-Type": "application/json"},
                          json={"contents": [{"parts": [{"text": prompt}]}]}, timeout=30)
        if r.status_code != 200:
            return {"available": False, "reason": f"Gemini API returned HTTP {r.status_code}", "tips": None}
        parts = r.json()["candidates"][0]["content"]["parts"]
        return {"available": True, "reason": None, "tips": "".join(p.get("text", "") for p in parts).strip(),
                "model": config.GEMINI_MODEL}
    except Exception as exc:
        return {"available": False, "reason": f"Gemini call failed: {exc}", "tips": None}
