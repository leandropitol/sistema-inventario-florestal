@echo off
chcp 65001 > nul
cls

echo ============================================================
echo   INVENTARIO FLORESTAL - Instalacao
echo ============================================================
echo.

REM Verifica se o Python esta instalado
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERRO] Python nao encontrado!
    echo.
    echo Instale o Python 3.10+ em: https://www.python.org/downloads/
    echo Marque a opcao "Add Python to PATH" durante a instalacao.
    echo.
    pause
    exit /b 1
)

for /f "tokens=2" %%v in ('python --version 2^>^&1') do set PY_VER=%%v
echo [OK] Python encontrado: %PY_VER%
echo.

REM Diretorio do script
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

REM Cria ambiente virtual
echo [1/4] Criando ambiente virtual Python...
if not exist "venv\" (
    python -m venv venv
    if errorlevel 1 (
        echo [AVISO] Nao foi possivel criar venv. Instalando globalmente.
        set "PYTHON=python"
        set "PIP=pip"
    ) else (
        echo [OK] Ambiente virtual criado.
        set "PYTHON=%SCRIPT_DIR%venv\Scripts\python.exe"
        set "PIP=%SCRIPT_DIR%venv\Scripts\pip.exe"
    )
) else (
    echo [OK] Ambiente virtual ja existe.
    set "PYTHON=%SCRIPT_DIR%venv\Scripts\python.exe"
    set "PIP=%SCRIPT_DIR%venv\Scripts\pip.exe"
)
echo.

REM Instala dependencias
echo [2/4] Instalando dependencias (pode demorar alguns minutos)...
"%PIP%" install --upgrade pip -q
"%PIP%" install -r requirements.txt
if errorlevel 1 (
    echo [ERRO] Falha ao instalar dependencias.
    pause
    exit /b 1
)
echo [OK] Dependencias instaladas.
echo.

REM Gera a tabela modelo de campo
echo [3/4] Gerando tabela_campo_modelo.xlsx...
"%PYTHON%" InventarioFlorestalApp\criar_template.py
if errorlevel 1 (
    echo [AVISO] Nao foi possivel gerar o template.
) else (
    echo [OK] tabela_campo_modelo.xlsx criado.
)
echo.

REM Cria atalho na Area de Trabalho via script PowerShell temporario
echo [4/4] Criando atalho na Area de Trabalho...

set "DESKTOP=%USERPROFILE%\Desktop"
set "APP_MAIN=%SCRIPT_DIR%InventarioFlorestalApp\main.py"
set "PYTHONW=%SCRIPT_DIR%venv\Scripts\pythonw.exe"
set "SHORTCUT=%DESKTOP%\Inventario Florestal.lnk"

if not exist "%PYTHONW%" set "PYTHONW=pythonw"

REM Escreve script PowerShell temporario
set "PS_TEMP=%TEMP%\criar_atalho_inv.ps1"
(
    echo $WshShell = New-Object -ComObject WScript.Shell
    echo $Shortcut = $WshShell.CreateShortcut('%SHORTCUT%'^)
    echo $Shortcut.TargetPath = '%PYTHONW%'
    echo $Shortcut.Arguments = '"%APP_MAIN%"'
    echo $Shortcut.WorkingDirectory = '%SCRIPT_DIR%'
    echo $Shortcut.Description = 'Processador de Inventario Florestal'
    echo $Shortcut.Save(^)
) > "%PS_TEMP%"

powershell -NoProfile -ExecutionPolicy Bypass -File "%PS_TEMP%" >nul 2>&1
del "%PS_TEMP%" >nul 2>&1

if exist "%SHORTCUT%" (
    echo [OK] Atalho criado na Area de Trabalho.
) else (
    echo [AVISO] Atalho nao criado automaticamente.
    echo         Para executar: clique duplo em executar.bat
)

echo.
echo ============================================================
echo   Instalacao concluida!
echo   - Atalho na Area de Trabalho: Inventario Florestal
echo   - Ou execute: executar.bat
echo ============================================================
echo.
pause
