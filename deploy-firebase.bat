@echo off
title Deploy Paintkart to Firebase Hosting
cd /d "%~dp0"
echo ====================================================
echo  Deploying PAINTKART to Firebase Hosting...
echo  Project ID: paintkart-hyd-53ac3
echo ====================================================
firebase use paintkart-hyd-53ac3
firebase deploy --only hosting
echo.
pause
