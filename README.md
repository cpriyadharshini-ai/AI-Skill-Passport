# AI Skill Verification System
**Advanced Resume Screening with Artificial Intelligence to Enhance Recruitment Process** - Digital Skill Passport

Students pick a career role, take skill assessments, add GitHub / certificate / resume evidence, and get a
**Digital Skill Passport** that keeps every kind of evidence *separate and labelled*. Recruiters (HR) screen candidates
by **verified** skills. Built from scratch as a college project: React + Express + MongoDB + a Python AI service.

> Honest status: unit tests pass (see `docs/TEST_RESULTS.md`), but the full stack was **not** run end-to-end
> (no npm/MongoDB/internet in the build environment). First run on your PC may need small fixes - see `docs/TROUBLESHOOTING.md`.

## Folder structure
```
AI-Skill-Verification-System/
  README.md
  scripts/            setup.bat, seed.bat, start-all.bat, start-ai/backend/frontend.bat, run-tests.bat, init-env.js
  frontend/           React + Vite + Chart.js   (http://localhost:5173)
    src/pages/        Login, Register, Dashboard, Career, Assessments, Github, Certificates, Resume, Passport,
                      Jobs, HrDashboard, HrJobs, HrCandidates, StudentPassport, College, Metrics
    src/components/   Layout, ChartCanvas, PassportView, ui
  backend/            Node + Express + Mongoose  (http://localhost:5000/api)
    src/models/       User, CareerRole, Question, AssessmentAttempt, GithubAnalysis, Certificate,
                      ResumeAnalysis, Job, Application
    src/controllers/  one per module        src/routes/index.js   all endpoints
    src/services/     assessmentScoring, githubService, certificateService, passportBuilder, matchService, aiClient ...
    src/seed/         roles, 215 questions, demo jobs, seed.js      tests/  node:test unit tests
  ai-service/         Python Flask (http://127.0.0.1:8001)
    asv_ai/           taxonomy, text_extract (PDF/DOCX/OCR), resume_parser, ats, similarity, matching,
                      role_classifier, evaluation, certificate_extract, gemini
    scripts/          train_role_classifier.py, evaluate.py       tests/  unittest tests     data/ eval_resumes.json
  tests/              e2e-smoke.mjs (needs everything running)
  docs/               API.md, AI_MODELS.md, SCOPE_MAPPING.md, TEST_CASES.md, TEST_RESULTS.md, TROUBLESHOOTING.md, CHECKLIST.md
```

## Prerequisites (install once)
| Tool | Version | Notes |
|---|---|---|
| Node.js | 18 or newer (22 tested for unit tests) | https://nodejs.org |
| Python | 3.10 - 3.12 recommended | tick **Add Python to PATH** |
| MongoDB | Community Server (you already have it) | must be running on `mongodb://127.0.0.1:27017` |
| Tesseract OCR | optional | only for scanned PDFs / image resumes & certificates. Windows installer: UB-Mannheim build. Then set `TESSERACT_CMD` in `ai-service\.env` |

## Install and run (Windows CMD)
Open **Command Prompt** (not PowerShell) in the folder where you unzipped the project:
```bat
cd AI-Skill-Verification-System
scripts\setup.bat
scripts\seed.bat
scripts\start-all.bat
```
Then open **http://localhost:5173**. `start-all.bat` opens 3 windows (AI service, backend, frontend). Wait ~15 s for the AI service.

Manual alternative (3 CMD windows):
```bat
:: window 1
cd ai-service && .venv\Scripts\activate && python app.py
:: window 2
cd backend && npm start
:: window 3
cd frontend && npm run dev
```
Run tests: `scripts\run-tests.bat`. End-to-end smoke test (everything running): `node tests\e2e-smoke.mjs`.

### Demo accounts
`scripts\seed.bat` creates `student@demo.local`, `hr@demo.local`, `college@demo.local` and **prints the password once**
(random unless you set `SEED_DEFAULT_PASSWORD` in `backend\.env`). Students and HR can also register on the website; college accounts exist only via seed.

## MongoDB configuration
1. Check the service: `net start | findstr /i mongo` (should list MongoDB Server). If not: `net start MongoDB` (run CMD as Administrator).
2. Default connection used: `MONGO_URI=mongodb://127.0.0.1:27017/ai_skill_verification` in `backend\.env`. The database and collections are created automatically.
3. Using MongoDB Atlas or a user/password? Put the full connection string in `backend\.env` only. Never share it.
4. Reset demo data: `cd backend && npm run seed:reset` (**deletes** this app's collections).

## Optional API keys (leave empty if you don't want them)
| Key | File | Effect |
|---|---|---|
| `GITHUB_TOKEN` | `backend\.env` | GitHub limit 60 -> 5000 requests/hour. Create a token with **no scopes** (public data only). |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | `ai-service\.env` | Extra resume improvement tips only. Check Google's current model names. Never used for scoring or verification. |
| `TESSERACT_CMD` | `ai-service\.env` | Path to `tesseract.exe` if not on PATH. |
Restart the service after editing a `.env`.

## Tanglish setup guide (simple explanation)
1. **Install pannunga**: Node.js, Python (Add to PATH tick pannunga), MongoDB (already iruku). Tesseract optional.
2. **scripts\setup.bat** run pannunga. Idhu `.env` files create pannum (secret keys automatic), backend + frontend `npm install` pannum, Python virtual environment create panni AI packages install pannum. Spacy/Sentence-Transformers romba periya download - time aagum, wait pannunga. Fail aanalum project run aagum (fallback irukku).
3. **MongoDB start aagi irukka** nu check pannunga (`net start MongoDB`). Illa na backend "MongoDB is not running" nu sollum.
4. **scripts\seed.bat** run pannunga. Idhu roles, 215 questions, demo jobs, 3 demo users create pannum. Password screen la oru thadavai dhaan varum - copy panni vechukkonga.
5. **scripts\start-all.bat** run pannunga. 3 window open aagum. 15 second wait panni browser la `http://localhost:5173` open pannunga.
6. Student ah login panni: Career & Skills -> Assessments -> GitHub -> Certificates -> Resume -> Skill Passport -> Jobs nu order la poga.
7. HR ah login panni: Jobs create pannunga, candidates screen panni compare pannunga.
8. Error vandha `docs\TROUBLESHOOTING.md` paarunga. Gemini / GitHub token optional - theva illa na vittudunga.

## How the system decides things (summary - details in docs/AI_MODELS.md)
- **Skill status**: *Verified* = assessment >= 70%; *Developing* 50-69; *Weak* < 50; *Supported* = repo or official-certificate evidence but not assessed; *Unverified* = only claimed.
- **Job match %** = verified required skills / required skills (rule-based). A second "with evidence" number also counts supported skills.
- **Certificates**: only an official issuer page (allow-listed hosts) showing the holder name (+ID) gives "Officially verified". An uploaded file is never proof.
- **GitHub**: public repos only. Username ownership is verified only if the student puts a one-time code in their GitHub bio.
- **Rule-based vs ML** is documented per feature in `docs/AI_MODELS.md`. The role classifier is trained on **synthetic** data and says so everywhere.

## Security notes
JWT auth (7 days) kept in browser localStorage (acceptable for a college demo; use httpOnly cookies for production), bcrypt password hashes, role checks on every route, rate limits, helmet, 100 KB JSON limit, 5 MB uploads (kept in memory, not stored), certificate fetches restricted to allow-listed https hosts with private-IP blocking. Secrets live only in `.env` (git-ignored).
