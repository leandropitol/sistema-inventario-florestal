; installer.iss – Script para Inno Setup 6+
; Download: https://jrsoftware.org/isdl.php
;
; Pré-requisito: rode build_exe.bat ANTES de compilar este script,
; para que o executável InventarioFlorestal.exe esteja em dist\

[Setup]
AppName=Inventário Florestal
AppVersion=1.0
AppPublisher=Processamento Florestal
DefaultDirName={autopf}\InventarioFlorestal
DefaultGroupName=Inventário Florestal
OutputDir=installer_output
OutputBaseFilename=InventarioFlorestal_Setup_v1.0
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
SetupIconFile=
LicenseFile=
; Requer Windows 10+
MinVersion=10.0
ArchitecturesInstallIn64BitMode=x64

[Languages]
Name: "ptbr"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Files]
; Executável gerado pelo PyInstaller
Source: "dist\InventarioFlorestal.exe"; DestDir: "{app}"; Flags: ignoreversion

; Template de campo
Source: "tabela_campo_modelo.xlsx"; DestDir: "{app}"; Flags: ignoreversion

; Código-fonte (opcional – para usuários que queiram modificar)
Source: "InventarioFlorestalApp\*.py"; DestDir: "{app}\src"; Flags: ignoreversion recursesubdirs

[Icons]
Name: "{group}\Inventário Florestal";          Filename: "{app}\InventarioFlorestal.exe"
Name: "{group}\Tabela Campo (modelo)";         Filename: "{app}\tabela_campo_modelo.xlsx"
Name: "{group}\Desinstalar Inventário Florestal"; Filename: "{uninstallexe}"
Name: "{commondesktop}\Inventário Florestal";  Filename: "{app}\InventarioFlorestal.exe"; Tasks: desktopicon

[Tasks]
Name: "desktopicon"; Description: "Criar atalho na Área de Trabalho"; GroupDescription: "Atalhos:"; Flags: checked

[Run]
Filename: "{app}\InventarioFlorestal.exe"; Description: "Abrir Inventário Florestal agora"; Flags: nowait postinstall skipifsilent

[Code]
// Verifica se o arquivo executável foi gerado antes de instalar
function InitializeSetup(): Boolean;
begin
  if not FileExists(ExpandConstant('{src}\dist\InventarioFlorestal.exe')) then begin
    MsgBox('O arquivo dist\InventarioFlorestal.exe não foi encontrado.' + #13#10 +
           'Execute build_exe.bat primeiro para gerar o executável.', mbError, MB_OK);
    Result := False;
  end else
    Result := True;
end;
