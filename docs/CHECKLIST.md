# Feature checklist
Legend: [x] implemented and unit-tested · [~] implemented, NOT run end-to-end / depends on external services · [ ] not implemented

- [~] 1 Registration, login, JWT auth, role-based authorization (student / hr / college)
- [~] 2 Career role selection + required skills
- [x] 3 Skill assessments (215 seeded questions (43 skills), server-side grading logic unit-tested; HTTP layer untested)
- [x] 4 Scoring + strong/developing/weak analysis (rule-based)
- [~] 5 GitHub public repo analysis + ownership code (logic tested with mocks; live API untested)
- [~] 6 Certificate verification (official-host content check; logic tested with mocks; live sites untested)
- [x] 7 Resume text extraction (DOCX, TXT, OCR image tested) + ATS-style analysis (PDF text layer: code present, not tested with a real PDF)
- [x] 8 Digital Skill Passport with separate evidence + statuses (builder unit-tested)
- [~] 9 Job recommendations (AI service + Node fallback)
- [~] 10 HR module: jobs, candidate screening, filters, shortlist/reject, compare
- [~] 11 College module (minimal, read-only; not in approved documents)
- [~] 12 Dashboards and Chart.js charts (student, HR, college), printable passport, model metrics page
- [x] AI: semantic similarity with fallback, role classifier (synthetic data, labelled), P/R/F1 evaluation
- [~] Optional: Gemini tips, spaCy NER, Sentence Transformers (untested here)
- [ ] Roadmap module (excluded by instruction)
- [ ] Trust score, interview questions, practical/coding assessments (in PPT diagram only; not built)
- [ ] Proctoring, email verification, password reset, refresh tokens, production deployment config
