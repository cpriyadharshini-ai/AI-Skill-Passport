@echo off
setlocal
cd /d "%~dp0.."
echo ============================================================
echo  AI Skill Verification System - one-time setup (Windows)
echo ============================================================

where node >nul 2>nul || (echo [ERROR] Node.js not found. Install Node 18+ from https://nodejs.org & exit /b 1)
where npm >nul 2>nul || (echo [ERROR] npm not found. Reinstall Node.js. & exit /b 1)
where python >nul 2>nul || (echo [ERROR] Python not found. Install Python 3.10-3.12 from python.org and tick "Add to PATH". & exit /b 1)

echo.
echo [1/5] Creating .env files with random secrets...
node scripts\init-env.js || exit /b 1

echo.
echo [2/5] Installing backend packages...
pushd backend
call npm install || (echo [ERROR] backend npm install failed & popd & exit /b 1)
popd

echo.
echo [3/5] Installing frontend packages...
pushd frontend
call npm install || (echo [ERROR] frontend npm install failed & popd & exit /b 1)
popd

echo.
echo [4/5] Creating Python virtual environment and installing AI service packages...
pushd ai-service
if not exist .venv python -m venv .venv
call .venv\Scripts\activate.bat
python -m pip install --upgrade pip
pip install -r requirements.txt || (echo [ERROR] core Python packages failed & popd & exit /b 1)
echo.
echo Installing optional NLP packages (spaCy + Sentence Transformers). This is big (1-3 GB) and may take a while.
pip install -r requirements-nlp.txt || echo [WARN] NLP packages failed. The service still works with fallbacks.
python -m spacy download en_core_web_sm || echo [WARN] spaCy model not installed. Name/organisation detection will use fallbacks.

echo.
echo [5/5] Training the role classifier and running the evaluation...
python scripts\train_role_classifier.py
popd

echo.
echo Setup finished. Next: make sure MongoDB is running, then run scripts\seed.bat and scripts\start-all.bat
endlocal
