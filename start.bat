@echo off
title PAINTKART HYDERABAD - Web Server
cd /d "%~dp0"
echo ====================================================
echo  Starting PAINTKART Web Application...
echo  Public Website: http://localhost:3000
echo  Admin Portal:   http://localhost:3000/admin.html
echo  Owner WhatsApp: +91 63019 65520
echo ====================================================
node server.js
pause
