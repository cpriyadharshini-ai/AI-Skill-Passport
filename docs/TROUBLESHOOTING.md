# Troubleshooting (Windows)
| Problem | Fix |
|---|---|
| `JWT_SECRET is missing...` | Run `node scripts\init-env.js` or `scripts\setup.bat` so `backend\.env` exists. |
| `MongoDB is not running` / ECONNREFUSED | `net start MongoDB` in an Administrator CMD, or start MongoDB Compass/service. Check `MONGO_URI`. |
| `python` not found | Reinstall Python and tick *Add to PATH*; reopen CMD. |
| `pip install` fails on torch/sentence-transformers | Use Python 3.10-3.12. Or skip NLP: the service falls back to TF-IDF/regex. You can also set `DISABLE_EMBEDDINGS=1`. |
| Sentence Transformers tries to download and hangs | First use needs internet to fetch the model from Hugging Face. Set `DISABLE_EMBEDDINGS=1` to avoid it. |
| spaCy model missing | `ai-service\.venv\Scripts\python -m spacy download en_core_web_sm` (optional). |
| "AI service is not reachable" (503) | Start `scripts\start-ai.bat`; check http://127.0.0.1:8001/health. Make sure `AI_SERVICE_KEY` is identical in both `.env` files (setup generates it). |
| 502 from AI service after editing keys | Keys differ; copy the same value to both `.env` files and restart both. |
| OCR errors | Install Tesseract and set `TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe` in `ai-service\.env`. Text PDFs/DOCX do not need OCR. |
| GitHub "rate limit reached" | Wait an hour or set `GITHUB_TOKEN` (no scopes). |
| Login works but pages show "Cannot reach the server" | Backend not running on port 5000; frontend dev server proxies `/api` to it. |
| Port already in use | Change `PORT` (backend), `AI_SERVICE_PORT` (AI) and update `AI_SERVICE_URL` / `vite.config.js` proxy target. |
| Certificate shows "page found - not confirmed" | The page may render details with JavaScript or use a different name spelling. It is deliberately not treated as verified. |
| Seed password forgotten | `cd backend && npm run seed:reset` then `npm run seed` (clears data) or register a new account. |
| `npm install` errors | Use Node 18+; delete `node_modules` and run again. |
