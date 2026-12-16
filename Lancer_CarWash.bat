@echo off
chcp 65001 >nul
title Ivoire Car Wash Pro - Serveur Local (Port 3006)
color 0A
cls
echo ===================================================================
echo      IVOIRE CAR WASH PRO - GESTION STATION DE LAVAGE AUTO
echo            Cote d'Ivoire (Abidjan) - Monnaie : FCFA
echo ===================================================================
echo.
cd /d "%~dp0"

echo [1/3] Verification de la base PostgreSQL locale (carwash_ci)...
start /B npx prisma dev -n carwash_ci >nul 2>&1
timeout /t 4 /nobreak >nul

echo [2/3] Demarrage du serveur Next.js sur http://localhost:3006 ...
echo.
echo   COMPTES DE DEMONSTRATION :
echo     - Proprietaire (ADMIN) : admin@carwash.ci  /  admin123
echo     - Caissier / Piste     : caisse@carwash.ci /  caisse123
echo.
echo [3/3] Ouverture du navigateur dans 3 secondes...
start "" http://localhost:3006/login

npm run dev
pause
