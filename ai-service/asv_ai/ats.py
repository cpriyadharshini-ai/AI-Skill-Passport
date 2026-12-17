"""ATS-style resume score.

RULE-BASED HEURISTIC (transparent point system), plus one semantic-similarity component.
It is NOT a trained model and does not reproduce any commercial ATS.
"""
from .similarity import similarity
from .taxonomy import extract_skills


def _suggestions(parsed, missing, breakdown):
    tips = []
    c = parsed["contact"]
    if not c["email"]:
        tips.append("Add a professional email address.")
    if not c["phone"]:
        tips.append("Add a phone number.")
    if not (c["github"] or c["linkedin"]):
        tips.append("Add your GitHub and/or LinkedIn link.")
    for sec in ("skills", "education", "projects"):
        if sec not in parsed["sections_found"]:
            tips.append(f"Add a clearly named '{sec.title()}' section heading.")
    if not parsed["experience"]["has_experience_section"] and not parsed["experience"]["internship_mentioned"]:
        tips.append("Add an Experience or Internships section (or describe project/hackathon work).")
    elsewhere = [x["skill"] for x in parsed["skills"] if not x.get("in_skills_section")]
    if "skills" in parsed["sections_found"] and elsewhere:
        tips.append("Found in your projects/summary but not in your Skills section: " + ", ".join(elsewhere[:8]) +
                    ". If you genuinely use them, add them to the Skills section so ATS keyword search can find them.")
    if missing:
        tips.append("Keywords for the target not found: " + ", ".join(missing[:10]) +
                    ". Add them only if you genuinely have the skill.")
    wc = parsed["word_count"]
    if wc < 250:
        tips.append("Resume looks short; add project details with the tools you used.")
    if wc > 900:
        tips.append("Resume looks long; aim for 1-2 pages.")
    return tips


def ats_analyze(parsed, text, target_skills=None, jd_text=None):
    target_skills = list(dict.fromkeys(target_skills or []))
    jd_skills = [s["skill"] for s in extract_skills(jd_text)] if jd_text else []
    targets = list(dict.fromkeys(target_skills + jd_skills))
    resume_skills = {s["skill"] for s in parsed["skills"]}

    breakdown = []

    def add(name, earned, mx, detail):
        breakdown.append({"name": name, "earned": round(earned, 1), "max": mx, "detail": detail})

    c = parsed["contact"]
    add("Contact details", 5 * bool(c["email"]) + 5 * bool(c["phone"]) + 5 * bool(c["github"] or c["linkedin"]), 15,
        "email (5) + phone (5) + GitHub/LinkedIn link (5)")

    secs = parsed["sections_found"]
    sec_pts = 5 * ("skills" in secs) + 5 * ("education" in secs) + 5 * ("projects" in secs) + \
        5 * (("experience" in secs) or parsed["experience"]["internship_mentioned"])
    add("Section completeness", sec_pts, 20, "skills, education, projects, experience/internship (5 each)")

    n = len(resume_skills)
    add("Skill coverage", min(n, 8) / 8 * 10, 10, f"{n} recognised skills (full marks at 8+)")

    matched, missing = [], []
    if targets:
        matched = [t for t in targets if t in resume_skills]
        missing = [t for t in targets if t not in resume_skills]
        add("Target keyword match", len(matched) / len(targets) * 35, 35,
            f"{len(matched)}/{len(targets)} target skills found in resume")

        target_text = jd_text if jd_text else "Required skills: " + ", ".join(targets)
        sim, method = similarity.score(text[:4000], target_text)
        add("Semantic relevance", min(1.0, sim / 0.6) * 10, 10, f"similarity {sim:.2f} via {method} (scaled; 0.6 = full marks)")
        sim_method = method
    else:
        sim, sim_method = None, None

    wc = parsed["word_count"]
    if 250 <= wc <= 900:
        length_pts = 10
    elif 120 <= wc < 250 or 900 < wc <= 1300:
        length_pts = 5
    else:
        length_pts = 0
    add("Length", length_pts, 10, f"{wc} words (best 250-900)")

    earned = sum(b["earned"] for b in breakdown)
    possible = sum(b["max"] for b in breakdown)
    score = round(earned / possible * 100, 1) if possible else 0.0
    return {
        "score": score,
        "breakdown": breakdown,
        "target_skills": targets,
        "matched_keywords": matched,
        "missing_keywords": missing,
        "semantic_similarity": None if sim is None else round(sim, 3),
        "semantic_method": sim_method,
        "suggestions": _suggestions(parsed, missing, breakdown),
        "method": "rule-based heuristic point system (not a trained model)",
        "scored_out_of": possible,
    }
