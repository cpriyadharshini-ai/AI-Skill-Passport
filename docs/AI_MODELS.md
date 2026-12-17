# AI / ML components - what is real, what is rule-based
| Feature | Technique | Type | Notes |
|---|---|---|---|
| Text extraction | pypdf, python-docx, Tesseract OCR (scanned PDF / images via pypdfium2 + pytesseract) | tooling | OCR needs Tesseract installed; method is reported per result |
| Skill extraction | Dictionary + regex with word boundaries (`asv_ai/taxonomy.py`) | **rule-based** | Not machine-learned. Handles Java vs JavaScript, NoSQL vs SQL, C++, Node.js aliases |
| Resume parsing (sections, contact, education, projects, experience) | Regex + heading heuristics | **rule-based** | Heuristic; unusual layouts can fail |
| Name / organisation entities | spaCy `en_core_web_sm` NER | pre-trained ML (optional) | Used only if installed; otherwise a name heuristic |
| ATS-style score | Transparent point system + one semantic component | **rule-based** | Not a trained model; not equal to any commercial ATS. Breakdown shown to the user |
| Semantic similarity | Sentence Transformers `all-MiniLM-L6-v2` cosine | pre-trained ML (optional) | Downloaded from Hugging Face on first use. Fallback: TF-IDF cosine (reported as `tfidf-cosine`) |
| Role classifier | TF-IDF (1-2 grams) + LinearSVC (scikit-learn) | **ML, trained locally** | Trained on a **synthetic** corpus (10 career roles x 150 documents) generated from the skill taxonomy. Metrics = pipeline behaviour on synthetic data, not real-world accuracy. Model exists only after `scripts/train_role_classifier.py` |
| Skill match / job recommendation | Set overlap of required vs verified skills; semantic similarity only as tie-breaker/info | **rule-based** (+ optional embedding info) | Match % never uses embeddings |
| Strong/weak analysis | Thresholds 70 / 50 on assessment score | **rule-based** | |
| Assessments | Seeded multiple-choice bank (43 skills x 5 = 215 questions) graded on the server | rule-based | Small demo bank (5 questions per skill); unproctored; add more questions for real use |
| GitHub analysis | Public REST API; language bytes, topics, README keywords | rule-based | Shows repo content, not skill level |
| Certificate verification | Official-host allow-list + fetch + name/ID text check | rule-based | See limits below |
| Gemini | Optional improvement tips text | external LLM | Never used for scores, verification or evidence |
| Performance monitoring | Precision/recall/F1 of skill extraction on `data/eval_resumes.json` (6 hand-labelled resumes) + CV metrics of the role classifier | evaluation | Tiny, author-labelled, optimistic |

## Certificate verification - limits
* "Officially verified" = trusted issuer host (credly.com, coursera.org, udemy.com, credential.net, hackerrank.com, freecodecamp.org, cloudskillsboost.google, learn.microsoft.com; extendable with `CERT_EXTRA_HOSTS`), HTTPS page loaded, and the page text contains the holder name (and the credential ID when given).
* It is a **content check of a public page**, not a cryptographic proof and not an official API integration. Pages rendered with JavaScript may show "page found - not confirmed".
* Link templates built from credential IDs (Credly, Coursera, Udemy, Accredible, HackerRank) follow publicly known URL patterns that providers may change.
* **Not tested against live provider sites** (no internet in the build environment); logic is unit-tested with mocked responses.
* Redirects off the allow-list, private IPs, http links and unknown hosts are refused. Unknown providers get "unsupported provider - manual review".

## Known limitations
Spaces for improvement: more questions, proctoring, real labelled resume dataset, OCR language packs, provider-specific verification APIs, refresh tokens/httpOnly cookies.
