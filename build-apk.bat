@echo off
echo ============================================
echo   Attendly - Local Android APK Builder
echo ============================================
echo.

call npm install
if errorlevel 1 goto :error

call npm run build
if errorlevel 1 goto :error

call npm install @capacitor/core @capacitor/cli @capacitor/android
if errorlevel 1 goto :error

if not exist android (
  call npx cap add android
  if errorlevel 1 goto :error
)

call npx cap sync android
if errorlevel 1 goto :error

cd android
call gradlew.bat assembleDebug
if errorlevel 1 goto :error

echo.
echo ============================================
echo   APK Ready!
echo   Path: android\app\build\outputs\apk\debug\app-debug.apk
echo ============================================
pause
exit /b 0

:error
echo.
echo [ERROR] Build failed. Make sure Node.js, Java 17+, and Android SDK are installed.
pause
exit /b 1
