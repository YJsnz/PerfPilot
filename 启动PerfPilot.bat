@echo off
set "SCRIPT=%~dp0scripts\start.ps1"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%"
if errorlevel 1 (
  echo.
  echo PerfPilot 启动失败。请根据上方提示检查 Python、Node.js、pnpm 或端口占用。
  pause
)
