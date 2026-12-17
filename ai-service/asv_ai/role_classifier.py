"""Career-role classifier (REAL ML: TF-IDF + LinearSVC, trained locally).

HONESTY NOTE: there is no labelled real-world resume dataset in this project. The training corpus is
SYNTHETIC: documents generated from the role/skill taxonomy with random sampling and filler phrases.
The reported accuracy therefore measures how well the model separates *synthetic* role documents,
NOT real recruiter decisions. It demonstrates the pipeline (train -> save -> load -> predict -> metrics).
Replace generate_corpus() with a real labelled resume dataset for meaningful accuracy.
The model only exists after you run scripts/train_role_classifier.py (setup.bat does this).
"""
import json
import random

import joblib
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import classification_report
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.svm import LinearSVC

from . import config
from .taxonomy import ROLE_SKILLS, SKILL_ALIASES

MODEL_FILE = "role_classifier.joblib"
METRICS_FILE = "role_classifier_metrics.json"
FILLER = ["built a project using {a}", "worked with {a} and {b}", "developed an application with {a}",
          "internship experience in {a}", "familiar with {a}, {b}", "academic project on {a}",
          "completed a course on {a}", "implemented features using {a} and {b}"]
NOISE = ["Git", "Python", "SQL", "HTML", "CSS"]


def generate_corpus(per_role=150, seed=42):
    rng = random.Random(seed)
    docs, labels = [], []
    for role, skills in ROLE_SKILLS.items():
        for _ in range(per_role):
            k = rng.randint(max(2, len(skills) // 2), len(skills))
            chosen = rng.sample(skills, k)
            if rng.random() < 0.35:
                chosen.append(rng.choice(NOISE))
            chosen = [rng.choice(SKILL_ALIASES[s]) for s in chosen]
            lines = ["skills: " + ", ".join(chosen)]
            for _ in range(rng.randint(1, 3)):
                a, b = rng.choice(chosen), rng.choice(chosen)
                lines.append(rng.choice(FILLER).format(a=a, b=b))
            rng.shuffle(lines)
            docs.append(". ".join(lines))
            labels.append(role)
    return docs, labels


def _pipeline():
    return make_pipeline(TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True), LinearSVC(C=1.0))


def train(save=True, per_role=150):
    docs, labels = generate_corpus(per_role)
    pipe = _pipeline()
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    pred = cross_val_predict(pipe, docs, labels, cv=cv)
    rep = classification_report(labels, pred, output_dict=True, zero_division=0)
    pipe.fit(docs, labels)
    metrics = {
        "model": "TF-IDF (1-2 grams) + LinearSVC",
        "trained": True,
        "training_data": f"SYNTHETIC corpus generated from taxonomy ({len(docs)} documents, {len(set(labels))} roles)",
        "evaluation": "5-fold stratified cross-validation on the same synthetic corpus",
        "accuracy": round(rep["accuracy"], 4),
        "macro_precision": round(rep["macro avg"]["precision"], 4),
        "macro_recall": round(rep["macro avg"]["recall"], 4),
        "macro_f1": round(rep["macro avg"]["f1-score"], 4),
        "per_role": {r: {k: round(v, 4) for k, v in rep[r].items() if k != "support"} for r in ROLE_SKILLS},
        "caveat": "Synthetic labels: numbers show pipeline behaviour, not real-world hiring accuracy.",
    }
    if save:
        config.MODEL_DIR.mkdir(parents=True, exist_ok=True)
        joblib.dump(pipe, config.MODEL_DIR / MODEL_FILE)
        (config.MODEL_DIR / METRICS_FILE).write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    return metrics


_cached = None


def load():
    global _cached
    path = config.MODEL_DIR / MODEL_FILE
    if _cached is None and path.exists():
        _cached = joblib.load(path)
    return _cached


def reset_cache():
    global _cached
    _cached = None


def classify(text, top_n=2):
    """Return {'trained': bool, 'predictions': [{'role', 'score'}], 'note': str}. Scores are raw SVM margins."""
    model = load()
    if model is None:
        return {"trained": False, "predictions": [],
                "note": "Role classifier not trained yet. Run scripts\\train_role_classifier.py."}
    scores = model.decision_function([text])[0]
    classes = model.classes_
    order = np.argsort(scores)[::-1][:top_n]
    return {"trained": True,
            "predictions": [{"role": str(classes[i]), "score": round(float(scores[i]), 3)} for i in order],
            "note": "Scores are SVM decision margins (not probabilities). Model trained on synthetic data."}
