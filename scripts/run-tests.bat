@echo off
cd /d "%~dp0.."
echo === AI service tests ===
pushd ai-service
call .venv\Scripts\activate.bat
python -m unittest discover -s tests -v
popd
echo.
echo === Backend unit tests ===
pushd backend
call npm test
popd
echo.
echo For the end-to-end smoke test (all three services must be running): node tests\e2e-smoke.mjs
