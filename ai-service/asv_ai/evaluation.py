"""Performance monitoring: precision / recall / F1 for the skill-extraction rules, plus the
role-classifier cross-validation metrics. Evaluated on a SMALL hand-labelled sample set
(data/eval_resumes.json) written by the project author -- treat the numbers as a sanity check,
not as a benchmark. The sample set was written by the same person who wrote the alias dictionary,
so results are optimistic."""
import json
from datetime import datetime, timezone

from . import config
from .role_classifier import METRICS_FILE
from .taxonomy import extract_skills


def evaluate_skill_extraction():
    data = json.loads((config.DATA_DIR / "eval_resumes.json").read_text(encoding="utf-8"))
    tp = fp = fn = 0
    per_doc = []
    for item in data:
        gold = set(item["gold_skills"])
        pred = {s["skill"] for s in extract_skills(item["text"])}
        tp += len(gold & pred)
        fp += len(pred - gold)
        fn += len(gold - pred)
        per_doc.append({"id": item["id"], "missed": sorted(gold - pred), "extra": sorted(pred - gold)})
    p = tp / (tp + fp) if tp + fp else 0.0
    r = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * p * r / (p + r) if p + r else 0.0
    return {"method": "rule-based dictionary extraction", "documents": len(data),
            "precision": round(p, 4), "recall": round(r, 4), "f1": round(f1, 4),
            "true_positives": tp, "false_positives": fp, "false_negatives": fn, "per_document": per_doc,
            "caveat": "Tiny hand-labelled set authored by the project owner; optimistic, not a benchmark."}


def build_report(write=True):
    report = {"generated_at": datetime.now(timezone.utc).isoformat(),
              "skill_extraction": evaluate_skill_extraction(), "role_classifier": None}
    mpath = config.MODEL_DIR / METRICS_FILE
    if mpath.exists():
        report["role_classifier"] = json.loads(mpath.read_text(encoding="utf-8"))
    if write:
        config.MODEL_DIR.mkdir(parents=True, exist_ok=True)
        (config.MODEL_DIR / "evaluation_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


def load_report():
    p = config.MODEL_DIR / "evaluation_report.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None
