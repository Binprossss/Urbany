@echo off
setlocal
title UrbanBuild + URBIN
chcp 65001 > nul
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo ERROR: Python no esta instalado o no esta en PATH. Instala Python 3.12 o posterior.
  pause
  exit /b 1
)
python -c "import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)"
if errorlevel 1 (
  echo ERROR: Se necesita Python 3.12 o posterior.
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
