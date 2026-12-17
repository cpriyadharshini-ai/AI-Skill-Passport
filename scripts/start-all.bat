@echo off
cd /d "%~dp0.."
start "AI service (8001)" cmd /k scripts\start-ai.bat
start "Backend API (5000)" cmd /k scripts\start-backend.bat
start "Frontend (5173)" cmd /k scripts\start-frontend.bat
echo Three windows opened. Wait ~15 seconds (the AI service loads models), then open http://localhost:5173
