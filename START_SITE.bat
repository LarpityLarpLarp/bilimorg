@echo off
chcp 65001 >nul
title Kostanay BIL — Kazakhstan Server
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel%==0 (
  if not exist "node_modules" (
    echo Installing dependencies...
    call npm install --omit=dev
  )
  echo.
  node scripts/check-kz.js
  echo.
  echo Starting Kostanay BIL server on http://localhost:3000 ...
  start "" "http://localhost:3000/"
  node server.js
) else (
  echo Node.js is not installed! Please install Node.js 20 LTS from https://nodejs.org/
  pause
)
