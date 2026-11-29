@echo off
setlocal
cd /d "%~dp0"
title RPmods Beat - Alpha 0.35 Test
echo.
echo RPmods Beat - Alpha de pruebas
echo 1. Jugar localmente en PC
echo 2. Probar PC y telefono en la misma red Wi-Fi privada (solo local)
echo 3. Casual Lite con dos cuentas de prueba en este PC
echo 4. Salir
choice /C 1234 /N /M "Elige: "
if errorlevel 4 exit /b 0
set "MODE=%errorlevel%"
where py >nul 2>&1
if not errorlevel 1 (set "PY=py -3") else (set "PY=python")
%PY% --version >nul 2>&1
if errorlevel 1 (
  echo Instala Python 3 desde python.org y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if "%MODE%"=="1" (
  %PY% dev/alpha035/serve-alpha.py
  pause
  exit /b
)
if "%MODE%"=="2" (
  echo Usa solo una red privada de confianza. No abras puertos a Internet.
  %PY% dev/alpha035/serve-alpha.py --lan
  pause
  exit /b
)
where node >nul 2>&1
if errorlevel 1 goto requirements
where npm >nul 2>&1
if errorlevel 1 goto requirements
where java >nul 2>&1
if errorlevel 1 goto requirements
node -e "process.exit(Number(process.versions.node.split('.')[0])===22?0:1)"
if errorlevel 1 goto requirements
echo La primera vez se descargaran dependencias del emulador.
echo Usa Java 21, Node.js 22 y Python 3. No se conecta a Firebase real.
pushd dev\alpha035\backend
call npm install --no-audit --no-fund
if errorlevel 1 goto failed
set "GCLOUD_PROJECT=demo-rpb-alpha035"
set "FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099"
set "FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000"
echo Cuentas de prueba: arena-pc@example.invalid y arena-mobile@example.invalid
echo Clave de ambas: TestOnly-12345
echo Abre una segunda ventana privada del navegador para la otra cuenta.
call npx --yes firebase-tools@14.12.0 emulators:exec --project demo-rpb-alpha035 --config firebase.emulator.json --only auth,database "node arena-fixtures.cjs && %PY% ../serve-alpha.py --spark"
if errorlevel 1 goto failed
popd
pause
exit /b 0
:failed
popd
echo No se pudo iniciar el entorno de prueba. Revisa el mensaje anterior.
pause
exit /b 1
:requirements
echo Para Casual Lite instala Node.js 22 y Java 21, ademas de Python 3.
pause
exit /b 1
