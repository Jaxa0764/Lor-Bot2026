@echo off
title LOR Medical Center Bot ^& Web App
echo ====================================================
echo Starting LOR Medical Center Bot and API Server...
echo ====================================================

:: Set environment variables
set TELEGRAM_BOT_TOKEN=8941322456:AAFBhjD40_BLhiJJah89OLOkAniH1UepZwA
set MINI_APP_URL=https://lor-bot2026.vercel.app/

:: Activate virtual environment if it exists, otherwise warn
if exist "%~dp0venv\Scripts\activate.bat" (
    echo Activating Virtual Environment...
    call "%~dp0venv\Scripts\activate.bat"
) else (
    echo [WARNING] Virtual environment 'venv' not found.
    echo Trying to run using global python...
)

:: Run database seed if db file is missing
if not exist "%~dp0lor_clinic.db" (
    echo Database file not found. Seeding database first...
    python seed.py
)

:: Run the FastAPI / Uvicorn server
echo Starting Server on http://127.0.0.1:8000 ...
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000

pause
