"""Flask AI service. Run:  python app.py   (or waitress via scripts\\start-ai.bat)"""
import hmac
import json
import logging
import os
from functools import wraps
from pathlib import Path

from flask import Flask, jsonify, request

from asv_ai import config, evaluation, gemini, matching, role_classifier
from asv_ai.ats import ats_analyze
from asv_ai.certificate_extract import extract_certificate
from asv_ai.resume_parser import SKILL_SCAN_EXCLUDED, _get_spacy, _sectioned_lines, parse_resume
from asv_ai.similarity import similarity
from asv_ai.taxonomy import ROLE_SKILLS, canonical, extract_skills
from asv_ai.text_extract import ExtractError, extract_text

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


def _classifier_text(text):
    """Text given to the role classifier: the resume WITHOUT Education/Links sections, so a degree name such as
    'Artificial Intelligence and Machine Learning' does not push the prediction towards AI/ML."""
    kept = "\n".join(line for sec, line in _sectioned_lines(text) if sec not in SKILL_SCAN_EXCLUDED)
    return kept if kept.strip() else text


def create_app():
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = config.MAX_UPLOAD_BYTES

    def require_key(fn):
        @wraps(fn)
        def wrapper(*a, **kw):
            if config.AI_SERVICE_KEY:
                sent = request.headers.get("X-AI-Service-Key", "")
                if not hmac.compare_digest(sent, config.AI_SERVICE_KEY):
                    return jsonify(error="Unauthorized"), 401
            return fn(*a, **kw)
        return wrapper

    @app.errorhandler(413)
    def too_large(_):
        return jsonify(error=f"File too large (max {config.MAX_UPLOAD_BYTES // (1024 * 1024)} MB)."), 413

    @app.errorhandler(ExtractError)
    def extract_error(e):
        return jsonify(error=str(e)), 422

    def _upload(allowed):
        f = request.files.get("file")
        if not f or not f.filename:
            return None, (jsonify(error="No file uploaded (field name must be 'file')."), 400)
        ext = Path(f.filename).suffix.lower()
        if ext not in allowed:
            return None, (jsonify(error=f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(allowed))}"), 400)
        return (f.filename, f.read()), None

    def _targets():
        j = request.get_json(silent=True) if request.is_json else None
        src = j if j is not None else request.form
        role = (src.get("target_role") or "").strip()
        raw = src.get("target_skills") or []
        if isinstance(raw, str):
            try:
                raw = json.loads(raw)
            except ValueError:
                raw = [s for s in raw.split(",") if s.strip()]
        skills = [canonical(s) for s in raw if isinstance(s, str)]
        if role in ROLE_SKILLS and not skills:
            skills = ROLE_SKILLS[role]
        return role, skills, (src.get("job_description") or "").strip() or None

    def _analyze(text, method):
        role, skills, jd = _targets()
        parsed = parse_resume(text)
        ats = ats_analyze(parsed, text, skills, jd)
        summary = (f"Skills: {', '.join(s['skill'] for s in parsed['skills'])}. ATS score {ats['score']}. "
                   f"Missing keywords: {', '.join(ats['missing_keywords'])}. Sections: {', '.join(parsed['sections_found'])}.")
        out = {
            "extraction": {"method": method, "characters": len(text)},
            "parsed": parsed,
            "ats": ats,
            "role_classifier": role_classifier.classify(_classifier_text(text)),
            "target_role": role or None,
        }
        want_tips = (request.form.get("include_ai_tips") or (request.get_json(silent=True) or {}).get("include_ai_tips"))
        if str(want_tips).lower() in ("1", "true", "yes"):
            out["ai_tips"] = gemini.improvement_tips(summary)
        return out

    @app.get("/health")
    def health():
        spacy_on = _get_spacy() is not None
        return jsonify(
            status="ok",
            components={
                "spacy": {"active": spacy_on, "model": config.SPACY_MODEL if spacy_on else None},
                "embeddings": similarity.status(),
                "role_classifier_trained": role_classifier.load() is not None,
                "tesseract_cmd_configured": bool(config.TESSERACT_CMD),
                "gemini_key_set": bool(config.GEMINI_API_KEY),
            },
        )

    @app.post("/skills/extract")
    @require_key
    def skills_extract():
        text = (request.get_json(silent=True) or {}).get("text", "")
        if not isinstance(text, str) or not text.strip():
            return jsonify(error="'text' is required."), 400
        return jsonify(skills=extract_skills(text), method="rule-based dictionary matching")

    @app.post("/skills/extract-batch")
    @require_key
    def skills_extract_batch():
        texts = (request.get_json(silent=True) or {}).get("texts")
        if not isinstance(texts, list) or len(texts) > 50:
            return jsonify(error="'texts' must be a list of at most 50 strings."), 400
        results = [extract_skills(t[:5000]) if isinstance(t, str) else [] for t in texts]
        return jsonify(results=results, method="rule-based dictionary matching")

    @app.post("/resume/analyze")
    @require_key
    def resume_analyze():
        got, err = _upload(config.ALLOWED_RESUME_EXT)
        if err:
            return err
        text, method = extract_text(*got)
        if len(text.strip()) < 30:
            return jsonify(error="Could not extract readable text from this file."), 422
        return jsonify(_analyze(text, method))

    @app.post("/resume/analyze-text")
    @require_key
    def resume_analyze_text():
        text = (request.get_json(silent=True) or {}).get("text", "")
        if not isinstance(text, str) or len(text.strip()) < 30:
            return jsonify(error="'text' must have at least 30 characters."), 400
        return jsonify(_analyze(text, "provided-text"))

    @app.post("/match/jobs")
    @require_key
    def match_jobs():
        b = request.get_json(silent=True) or {}
        cand = b.get("candidate") or {}
        jobs = b.get("jobs")
        if not isinstance(jobs, list):
            return jsonify(error="'jobs' list is required."), 400
        res = matching.recommend(cand.get("verified", []), cand.get("supported", []), jobs)
        return jsonify(results=res, method="rule-based set overlap (+ semantic similarity as tie-breaker/info)")

    @app.post("/certificate/extract")
    @require_key
    def certificate_extract():
        got, err = _upload(config.ALLOWED_CERT_EXT)
        if err:
            return err
        return jsonify(extract_certificate(*got))

    @app.get("/metrics")
    @require_key
    def metrics():
        rep = evaluation.load_report()
        if rep is None:
            return jsonify(available=False, message="Evaluation not run yet. Run scripts\\train_role_classifier.py."), 200
        return jsonify(available=True, **rep)

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.getenv("AI_SERVICE_PORT", "8001"))
    from waitress import serve

    print(f"AI service listening on http://127.0.0.1:{port}")
    serve(app, host="127.0.0.1", port=port)
