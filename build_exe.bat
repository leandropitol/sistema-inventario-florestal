@echo off
chcp 65001 > nul
cls
echo ============================================================
echo   INVENTARIO FLORESTAL - Build Executavel (.exe)
echo ============================================================
echo.

REM Diretorio base absoluto (onde este bat esta)
set "BASE=%~dp0"
if "%BASE:~-1%"=="\" set "BASE=%BASE:~0,-1%"

REM Caminhos absolutos
set "APP_DIR=%BASE%\InventarioFlorestalApp"
set "MAIN_PY=%APP_DIR%\main.py"
set "PYTHON=%BASE%\venv\Scripts\python.exe"
set "PIP=%BASE%\venv\Scripts\pip.exe"

REM Fallback para Python global
if not exist "%PYTHON%" (
    set "PYTHON=python"
    set "PIP=pip"
)

echo Diretorio base: %BASE%
echo Python: %PYTHON%
echo.

REM Instala PyInstaller
echo [1/3] Instalando PyInstaller...
"%PIP%" install pyinstaller -q
if errorlevel 1 (
    echo [ERRO] Falha ao instalar PyInstaller.
    pause
    exit /b 1
)
echo [OK]
echo.

REM Compila - roda tudo da pasta base, sem mudar de diretorio
echo [2/3] Compilando o executavel (aguarde)...

"%PYTHON%" -m PyInstaller ^
    --onefile ^
    --windowed ^
    --name "InventarioFlorestal" ^
    --distpath "%BASE%\dist" ^
    --workpath "%BASE%\build_tmp" ^
    --specpath "%BASE%" ^
    --add-data "%APP_DIR%;InventarioFlorestalApp" ^
    --hidden-import numpy ^
    --hidden-import scipy ^
    --hidden-import pandas ^
    --hidden-import openpyxl ^
    --hidden-import docx ^
    --hidden-import tkinter ^
    "%MAIN_PY%"

if errorlevel 1 (
    echo.
    echo [ERRO] Build falhou. Verifique as mensagens acima.
    pause
    exit /b 1
)

REM Organiza distribuicao
echo.
echo [3/3] Organizando pasta de distribuicao...
if not exist "%BASE%\dist\" mkdir "%BASE%\dist"
copy "%BASE%\tabela_campo_modelo.xlsx" "%BASE%\dist\" >nul 2>&1

echo.
echo ============================================================
echo   Executavel gerado em: dist\InventarioFlorestal.exe
echo   Copie a pasta dist\ completa para distribuir.
echo ============================================================
echo.
pause
