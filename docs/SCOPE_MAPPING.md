# Scope mapping: approved report/PPT -> implementation
| Approved item | Implemented in |
|---|---|
| User registration / login | backend authController, frontend Login/Register |
| Career selection & required skills | careerController, `Career.jsx`, seeded roles |
| Skill assessment + scoring + strong/weak | assessmentController, assessmentScoring.js, `Assessments.jsx` |
| Resume upload & analysis (ATS-style) | resumeController -> ai-service `/resume/analyze`, `Resume.jsx` |
| GitHub analysis | githubService.js, `Github.jsx` |
| Certificate verification | certificateService.js, `Certificates.jsx` |
| Skill verification / Digital Skill Passport | passportBuilder.js, `Passport.jsx`, `PassportView.jsx` |
| Job matching / recommendations | jobController, matchService.js, ai-service matching.py, `Jobs.jsx` |
| HR screening & comparison | hrController, `HrJobs.jsx`, `HrCandidates.jsx` |
| Dashboard / charts | `Dashboard.jsx`, `HrDashboard.jsx` (Chart.js) |
| Performance monitoring (accuracy/precision/recall/F1) | ai-service evaluation.py, `Metrics.jsx` |

## Items that differ from, or are missing against, the documents - please review
1. **College module** - the build brief lists it, but the report/PPT cover students and HR only. A minimal read-only analytics view was added and clearly marked; delete `collegeController.js`, its route line and `College.jsx` to remove it.
2. **Roadmap** (PPT slide 6 diagram) - NOT implemented, per your instruction.
3. Also shown in the PPT methodology diagram but **not implemented**: *Trust Score*, *interview questions*, *practical (coding) assessments*, a separate "analytics & reports" page beyond the dashboards/printable passport. The passport shows separate evidence statuses instead of a single trust number.
4. "Apply to companies" is implemented as applying to jobs posted by HR users (plus clearly marked demo jobs).
