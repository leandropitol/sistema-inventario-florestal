@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo Iniciando Inventario Florestal...
echo.

if exist "venv\Scripts\python.exe" (
    venv\Scripts\python.exe InventarioFlorestalApp\main.py
) else (
    python InventarioFlorestalApp\main.py
)

echo.
echo --- O app encerrou. Se houve erro, leia acima. ---
pause
