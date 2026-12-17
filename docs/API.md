# API reference (base `http://localhost:5000/api`)
Auth: `Authorization: Bearer <token>` (from login/register). Errors: `{ "error": "message" }` with 400/401/403/404/409/429/502/503.

| Method & path | Role | Purpose |
|---|---|---|
| GET `/health` | public | API, DB and AI-service status |
| POST `/auth/register` | public | `{role: student\|hr, name, email, password, collegeName?, department?, company? (hr)}` |
| POST `/auth/login` | public | `{email,password}` -> `{token,user}` |
| GET/PATCH `/auth/me` | any | profile (PATCH also `emailNotifications: bool`) |
| GET `/careers` | any | career roles + required skills |
| PUT `/careers/select` | student | `{careerRole, claimedSkills[]}` (skills must belong to the role) |
| GET `/assessments/skills` | student | claimed skills + latest result |
| POST `/assessments/:skill/start` | student | 5 random questions, **no answers included** |
| POST `/assessments/:skill/submit` | student | `{answers:[{questionId,selected}]}` -> score, level (2-min retake cooldown) |
| GET `/assessments/results` | student | latest per skill + history |
| GET `/github/challenge` | student | one-time ownership code for the GitHub bio |
| POST `/github/analyze` | student | `{username}` -> public repo analysis (rate-limited) |
| GET `/github/me` | student | last analysis |
| GET `/certificates/providers` | student | allow-listed official providers |
| POST `/certificates/extract` | student | multipart `file` -> QR/URL/ID/OCR candidates (not verification) |
| POST `/certificates` | student | multipart: title, providerId, credentialId, verificationUrl, holderName, skills, file? -> verified immediately |
| GET `/certificates` / POST `/certificates/:id/reverify` / DELETE `/certificates/:id` | student | manage |
| POST `/resume` | student | multipart `file`, `targetRole?`, `jobDescription?`, `includeAiTips?` |
| GET `/resume/me` | student | last analysis |
| GET `/passport/me` | student | full passport + sharing flag |
| PATCH `/passport/sharing` | student | `{share: bool}` |
| GET `/passport/student/:id` | hr, college | allowed if student applied to your job or shared (college: same college + shared) |
| GET `/jobs` | any | active jobs |
| GET `/jobs/recommendations` | student | ranked jobs with verified/evidence match and missing skills |
| GET `/jobs/live?role=&where=&q=` | student | live postings from Adzuna (cached 24 h, local call counter, skill match estimate); needs ADZUNA_* keys |
| POST `/jobs/:id/apply` · GET `/jobs/applications/me` | student | apply / list |
| POST `/jobs` · GET `/jobs/mine` · PATCH `/jobs/:id` · GET `/jobs/skill-options` | hr | manage own jobs |
| GET `/hr/jobs/:jobId/candidates?minMatch&skill&includeShared` | hr | screened candidates, sorted by verified match |
| PATCH `/hr/applications/:id` | hr | `{status: applied\|shortlisted\|rejected}` -> also returns `email: {status: sent\|skipped\|failed, reason}` (fixed-template mail to the student; needs MAIL_USER / MAIL_APP_PASSWORD) |
| GET `/hr/compare?ids=a,b,c&jobId=` | hr | 2-4 candidates side by side |
| GET `/hr/stats` | hr | pipeline counts |
| GET `/college/overview` | college | aggregate cohort analytics (optional module) |
| GET `/metrics/model` | hr, college | precision/recall/F1 report from the AI service |

## AI service (`http://127.0.0.1:8001`, header `X-AI-Service-Key`)
`GET /health` · `POST /skills/extract {text}` · `POST /skills/extract-batch {texts}` · `POST /resume/analyze` (multipart) · `POST /resume/analyze-text {text,...}` ·
`POST /match/jobs {candidate:{verified,supported}, jobs:[{id,title,description,required_skills}]}` ·
`POST /certificate/extract` (multipart) · `GET /metrics`.
