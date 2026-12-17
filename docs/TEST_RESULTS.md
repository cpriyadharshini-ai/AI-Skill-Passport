# Test results (build environment, 2026-10-15)
Environment: Linux sandbox, Python 3.12, Node 22, **no internet, no MongoDB, no npm packages installed**.

## Actually executed - passed
| Suite | Command | Result |
|---|---|---|
| AI service unit/API tests (Flask test client, DOCX extraction, Tesseract OCR on a generated image, skill rules, ATS, matching, classifier training in a temp dir, API-key enforcement) | `python -m unittest discover -s tests -v` | **28 tests, all passed** |
| Backend unit tests (scoring, matching, GitHub analysis with mocked API, certificate verification with mocked pages/DNS incl. SSRF/redirect cases, passport rules, validators) | `npm test` (`node --test`) | **16 tests, all passed** |
| Role-classifier training + evaluation script | `python scripts/train_role_classifier.py` | CV accuracy 0.979, macro-F1 0.979 on the **synthetic** 10-role corpus; skill extraction on the 6 hand-labelled resumes: P=0.97, R=1.00, F1=0.99 (tiny, author-labelled, optimistic) |
| Syntax checks | `node --check` on all backend files; TypeScript parser on all 24 frontend `.jsx/.js` files; `python -m compileall` | no errors |
| Route wiring | all 39 route handlers resolve to existing controller functions (third-party modules stubbed) | no missing handlers |
| Seed data | 215 questions / 43 skills, 4 options each, answer positions balanced, every role skill has questions | OK |

## NOT tested (could not be, in the build environment)
* `npm install`, `vite build`, running the React app in a browser (frontend only syntax-checked).
* Running Express + Mongoose against a real MongoDB; seed script execution; `tests/e2e-smoke.mjs` (written, **never run**).
* Sentence Transformers and spaCy code paths (packages unavailable; only the fallbacks were tested).
* GitHub API calls and certificate checks against live provider sites (mocked only).
* Gemini API call; PDF text-layer extraction with a real PDF (test skipped: no PDF writer installed; the scanned-PDF/OCR path is also untested).
* Windows `.bat` scripts (written carefully, never executed).
Expect to fix small integration issues on first run; send the error text and they can be resolved.
