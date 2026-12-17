"""Train + save the role classifier and write evaluation_report.json. Run from ai-service/:
    .venv/Scripts/python scripts/train_role_classifier.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from asv_ai import evaluation, role_classifier  # noqa: E402

if __name__ == "__main__":
    m = role_classifier.train(save=True)
    print("Role classifier trained on SYNTHETIC data.")
    print(f"  CV accuracy={m['accuracy']}  macro-F1={m['macro_f1']}")
    rep = evaluation.build_report(write=True)
    se = rep["skill_extraction"]
    print(f"Skill extraction (tiny hand-labelled set): P={se['precision']} R={se['recall']} F1={se['f1']}")
    print("Saved models/role_classifier.joblib and models/evaluation_report.json")
