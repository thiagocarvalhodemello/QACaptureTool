# QACaptureTool Corporate — Conformidade com Auditoria de SI (`QCT-01` a `QCT-11`)

Este documento descreve as melhorias de segurança aplicadas ao projeto principal (**Standard Edition**) e o perfil dedicado **QACaptureTool Corporate (`edition: "corporate"`)** preparado para auditoria de Segurança da Informação (SI) e distribuição interna assinada.

---

## 1. Comparativo entre Edição Principal e Edição Corporativa

| Controle | Edição Principal (`standard`) | Edição Corporativa (`corporate`) |
| :--- | :--- | :--- |
| **QCT-01 (Google Drive / Link público)** | Upload **privado por padrão**; link `anyone` só é criado se o usuário marcar explicitamente `chkGdrivePublicLink`. | Google Drive **totalmente desabilitado** no main/UI. Botão substituído por **Exportar ZIP** local (`zipExportService.js`). |
| **QCT-02 (Proteção de tokens e credenciais)** | Tokens `googleDrive` + credenciais DB/API criptografados em disco via **Windows DPAPI (`safeStorage`)**. | Sem tokens Google + OAuth Playground oculto; credenciais de BD/API protegidas por **Windows DPAPI**. |
| **QCT-03 (Áudio e legendas na nuvem)** | Mantém preferências padrão; respeita política de execução. | **Microfone, Som do Sistema e Legendas DESLIGADOS por padrão**, confirmação obrigatória ao ligar áudio e `SpeechRecognition` em nuvem **bloqueado**. |
| **QCT-04 (Empacotamento e assinatura)** | `Setup` + `Portable` x64 com `SHA256SUMS.txt` e GitHub Provenance + Auto-Updater. | Gera **apenas Instalador NSIS** (`electron-builder.corporate.json`, sem `portable`), **Auto-Updater externo desabilitado**, pronto para certificado Code Signing corporativo (`CSC_LINK`). |
| **QCT-05 (`hostname` e matrícula/usuário)** | **Omitidos por padrão** (`includeMachineIdentity: false`) dos relatórios `.md`/`.json`. | **Estritamente bloqueados** em `systemInfoService.js` e `defectReportService.js`. |
| **QCT-06 (Permissões e captura de tela)** | Allowlist estrita de permissões (`media`, `display-capture`, `audioCapture`, `clipboard-sanitized-write`) apenas para origem `file://`; captura respeita fonte selecionada e flag de áudio. | Mesma trava estrita aplicada no processo `main`. |
| **QCT-07 (Legenda falsa do formulário)** | **Removida** a fabricação de legendas com passos/título do formulário em `captionGenerator.js`. | **Removida** a fabricação de legendas; STT em nuvem também desativado. |
| **QCT-08 (Acesso Remoto / Produção)** | Documentação orienta uso exclusivo em homologação com massa fictícia. | Banner de alerta corporativo **SI** exibido ao selecionar janelas `mstsc`/`RDS`/`Produção`. |
| **QCT-09 (Restrição de caminho IPC)** | `resolveSafeOutputPath()` valida `realpath` estritamente dentro de `outputDirectory` e extensões permitidas. | Mesma trava estrita aplicada para abrir, mostrar, renomear, excluir e exportar ZIP. |
| **QCT-10 (Chamadas shell)** | `child_process.exec` removido de `storageService.js`; usa somente `shell.openPath` e `shell.showItemInFolder`. | Mesmo comportamento nativo sem invocação de `cmd.exe`/`start`/`explorer.exe` em texto. |
| **QCT-11 (Fontes externas e CSP)** | Removido `<link>` para `fonts.googleapis.com`; **CSP estrita** aplicada em `index.html` e em todos os `overlays/*.html`. | Mesma CSP estrita sem conexões externas (`connect-src 'none'`). |

---

## 2. Como Executar e Empacotar a Edição Corporativa

### Executar em modo de desenvolvimento corporativo
```bash
npm run start:corp
```

### Empacotamento em Pastas Separadas (`dist/standard/` vs `dist/corporate/`)
- **Edição Principal (`standard`):** `npm run build:win64` e `npm run checksums` geram os artefatos em `dist/standard/` (tag de release `v1.7.1`).
- **Edição Corporativa (`corporate`):** `npm run build:corp` gera o instalador e checksum exclusivamente em `dist/corporate/` (tag de release `v1.7.1-corporate`).

### Gerar o Instalador Corporativo x64 (sem Portable)
Na esteira interna da empresa (opcionalmente com certificado corporativo via variáveis padrão do `electron-builder`):

```powershell
# Opcional: certificado Code Signing corporativo (PFX/P12)
$env:CSC_LINK = "C:\Certs\corporate-codesign.pfx"
$env:CSC_KEY_PASSWORD = "<SENHA_CERTIFICADO>"

# Recompila assets\bin\MouseHook.exe a partir do código-fonte (opcional/recomendado na CI)
& "$env:SystemRoot\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /optimize /target:exe /out:assets\bin\MouseHook.exe src\main\native\MouseHook.cs

# Executa suíte de validação + gera dist/corporate/QACaptureTool-Corporate-Setup-<versao>-x64.exe
npm test
npm run build:corp
```

Ao final de `npm run build:corp`, o script [scripts/build_corporate.js](../scripts/build_corporate.js) restaura automaticamente `src/main/edition.json` para `"standard"`, mantendo a árvore principal limpa.
