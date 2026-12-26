@echo off
setlocal
title UrbanBuild + URBIN
chcp 65001 > nul
cd /d "%~dp0"
rem Todo lo demas (dependencias Python, Ollama + Qwen, Node, web local, tunel Cloudflare, Vercel y navegador)
rem lo hace ub_cuda_ai_service.py. Este archivo solo necesita Python.
where python >nul 2>nul
if errorlevel 1 (
  echo ERROR: Python no esta instalado o no esta en PATH. Instala Python 3.10 o posterior.
  pause
  exit /b 1
)
python ub_cuda_ai_service.py
if errorlevel 1 (
  echo.
  echo UrbanBuild termino con un error. Revisa los mensajes anteriores.
  pause
)
endlocal
