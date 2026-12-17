"""Skill matching and job recommendation.

Headline number = RULE-BASED set overlap between a job's required skills and the candidate's
VERIFIED skills (assessment-passed). A second number also counts 'supported' skills
(repository / official-certificate evidence without an assessment).
Semantic similarity (pre-trained embeddings or TF-IDF) is reported as extra information and only
breaks ties; it never raises the match percentage.
"""
from .similarity import similarity


def skill_match(required, verified, supported=None):
    req = list(dict.fromkeys(required or []))
    v = set(verified or [])
    s = set(supported or []) - v
    matched_v = [r for r in req if r in v]
    matched_s = [r for r in req if r in s]
    missing = [r for r in req if r not in v]
    n = len(req)
    return {
        "verified_match_pct": round(100 * len(matched_v) / n, 1) if n else 0.0,
        "evidence_match_pct": round(100 * (len(matched_v) + len(matched_s)) / n, 1) if n else 0.0,
        "matched_verified": matched_v,
        "matched_supported_only": matched_s,
        "missing_skills": missing,
    }


def recommend(verified, supported, jobs, top_n=None):
    cand_text = " ".join(list(verified or []) + list(supported or []))
    results = []
    for job in jobs:
        m = skill_match(job.get("required_skills", []), verified, supported)
        job_text = " ".join([job.get("title", ""), job.get("description", ""), " ".join(job.get("required_skills", []))])
        sim, method = similarity.score(cand_text, job_text) if cand_text.strip() else (0.0, "no-candidate-skills")
        results.append({"job_id": job.get("id"), "title": job.get("title"), **m,
                        "semantic_similarity": round(sim, 3), "semantic_method": method})
    results.sort(key=lambda r: (-r["verified_match_pct"], -r["evidence_match_pct"], -r["semantic_similarity"]))
    for i, r in enumerate(results, 1):
        r["rank"] = i
    return results[:top_n] if top_n else results
