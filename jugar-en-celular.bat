@echo off
chcp 65001 >nul
echo ==============================================
echo  Beat Ace - jugar en el celular (misma red WiFi)
echo ==============================================
echo Abre en el celular una de estas direcciones:
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do echo    http://%%a:8000
echo.
echo (Deja esta ventana abierta mientras juegas. Cierra con Ctrl+C)
cd /d "%~dp0"
python -m http.server 8000
