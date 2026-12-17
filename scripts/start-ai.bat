@echo off
cd /d "%~dp0..\ai-service"
call .venv\Scripts\activate.bat
python app.py
