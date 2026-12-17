"""Re-run performance evaluation only:  .venv/Scripts/python scripts/evaluate.py"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from asv_ai import evaluation  # noqa: E402

if __name__ == "__main__":
    print(json.dumps(evaluation.build_report(write=True), indent=2))
