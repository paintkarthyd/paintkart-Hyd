@echo off
title Push Paintkart to GitHub
cd /d "%~dp0"
echo ====================================================
echo  Pushing PAINTKART to GitHub Repository...
echo  Remote: https://github.com/paintkarthyd/paintkart-Hyd.git
echo  Branch: main
echo ====================================================
git push -u origin main
echo.
pause
