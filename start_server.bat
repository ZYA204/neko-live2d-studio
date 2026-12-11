@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动 NEKO Live2D 调参台与面捕口播工作台...
py server.py --open
pause
