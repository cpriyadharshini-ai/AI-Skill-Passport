# Manual test cases (expected results)
| # | Steps | Expected |
|---|---|---|
| 1 | Register student with weak password `abc` | Error: password needs 8+ chars with letters and numbers |
| 2 | Register same email twice | 409 "already exists" |
| 3 | Login with wrong password | "Invalid email or password." |
| 4 | Open `/passport` while logged out | Redirect to login |
| 5 | Career: pick Front End Development (10 roles available), claim HTML + CSS, save | Saved; Assessments lists HTML and CSS only |
| 6 | Start HTML test, answer all correctly | Score 100%, level strong, skill becomes **Verified** in passport |
| 7 | Retake immediately | "Please wait 2 minutes" |
| 8 | Answer all wrong / leave blank | Weak skill; passport shows weak, listed under weak/developing |
| 9 | GitHub: username `this-user-should-not-exist-123456` | "GitHub user not found." |
| 10 | GitHub: real public username | Stats, language chart, skill evidence; "ownership not verified" until code is placed in bio |
| 11 | Certificate with no link | Status Self-declared; skill NOT supported by it |
| 12 | Certificate with `http://` link or unknown host | check failed / unsupported provider; never verified |
| 13 | Certificate with a real Credly/Coursera/Udemy link and correct name | Officially verified (if the page text shows name/ID) else "page found - not confirmed" |
| 14 | Resume: upload sample PDF/DOCX with target role | ATS score + breakdown, matched/missing keywords, parsed details |
| 15 | Resume: upload `.exe` or >5 MB | Rejected with clear message |
| 16 | Resume with AI service stopped | "AI service is not reachable" |
| 17 | Jobs: open recommendations with no verified skills | 0% matches and a note to take assessments |
| 18 | After verifying React + CSS, Jobs page | Frontend jobs rank first; missing skills listed |
| 19 | HR registers, posts job, student applies | HR sees applicant with verified match %; can shortlist/reject |
| 20 | HR opens passport of a non-applicant who has not shared | 403 |
| 21 | Student enables sharing | HR (include shared) and college coordinator (same college) can see them |
| 22 | HR compares 2-4 candidates | Side-by-side table |
| 23 | HR/College -> Model Metrics | P/R/F1 with caveats (after `train_role_classifier.py`) |
| 24 | Student visits `/hr` URL | Redirected to student dashboard |
