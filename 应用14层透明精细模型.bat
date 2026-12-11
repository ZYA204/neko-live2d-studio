@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在自动去背景并升级为 14 层透明精细 Live2D 模型...
py build_transparent_layers.py
echo.
echo 启动本地工作台服务并打开浏览器...
py server.py --open
pause
