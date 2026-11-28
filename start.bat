@echo off
title VyaparHub Platform Starter
echo ============================================================
echo   Starting VyaparHub Commercial Platform (Python + Vite)
echo ============================================================

echo [1/2] Starting Python Flask Backend on http://127.0.0.1:5000...
start "VyaparHub Backend (Flask)" cmd /k "python backend/app.py"

echo [2/2] Waiting for Backend to be ready...
timeout /t 2 /nobreak > nul

echo Starting Frontend on http://localhost:5173...
start "VyaparHub Frontend (Vite)" cmd /k "npm run dev"

echo ============================================================
echo   VyaparHub is running!
echo   Frontend : http://localhost:5173
echo   Backend  : http://127.0.0.1:5000
echo ============================================================
