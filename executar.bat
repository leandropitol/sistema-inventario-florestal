@echo off
chcp 65001 > nul
cd /d "%~dp0"

REM Tenta usar o ambiente virtual primeiro
if exist "venv\Scripts\pythonw.exe" (
    start "" "venv\Scripts\pythonw.exe" "InventarioFlorestalApp\main.py"
) else if exist "venv\Scripts\python.exe" (
    start "" "venv\Scripts\python.exe" "InventarioFlorestalApp\main.py"
) else (
    start "" pythonw "InventarioFlorestalApp\main.py"
)
