# QACaptureTool 🐛

### DEFECT & SCREEN STUDIO

**Autor & Desenvolvedor Líder:** Thiago Carvalho de Mello  
**Versão Atual:** `1.7.1`  
**Licença:** GNU GPL v3.0 (`GPL-3.0-or-later`)

![QA Bug Emblem](assets/icons/bug-icon.svg)

> **QACaptureTool** é uma suíte desktop completa, moderna e de código aberto para **gravação de tela de alta precisão, gerenciamento de massa de testes, geração offline de dados, testes de API/Banco de Dados e documentação automatizada de defeitos**, projetada especificamente para times de **Garantia de Qualidade (QA), Testes e Engenharia de Software**.
>
> Disponível em duas edições dedicadas e empacotadas separadamente:
> - **Edição Principal (`Standard` — `dist/standard/`):** Inclui gravador completo, ferramentas de QA/integração, upload privado opcional no Google Drive, auto-updater via GitHub Releases, instalador NSIS e executável portátil.
> - **Edição Corporativa SI (`QACaptureTool Corporate` — `dist/corporate/`):** Perfil endurecido segundo controles de Segurança da Informação (`QCT-01` a `QCT-11`), sem Google Drive, sem reconhecimento de voz na nuvem, sem auto-updater externo, sem executável portátil e com exportação offline em pacote ZIP (`.zip`).

---

## 📑 Sumário de Funcionalidades

- [1. Tela Inicial e Modos de Gravação (`Início`)](#1-tela-inicial-e-modos-de-grava%C3%A7%C3%A3o-in%C3%ADcio)
- [2. Preferências Gerais, Temas, Atalhos, Nuvem e Atualizações (`Geral`)](#2-prefer%C3%AAncias-gerais-temas-atalhos-nuvem-e-atualiza%C3%A7%C3%B5es-geral)
- [3. Parâmetros de Vídeo, Áudio e Efeitos do Mouse (`Vídeo & Áudio`)](#3-par%C3%A2metros-de-v%C3%ADdeo-%C3%A1udio-e-efeitos-do-mouse-v%C3%ADdeo--%C3%A1udio)
- [4. Central de Defeitos e Telemetria (`Central de Defeitos`)](#4-central-de-defeitos-e-telemetria-central-de-defeitos)
- [5. Massa de Teste 1 por Linha (`Massa de Teste`)](#5-massa-de-teste-1-por-linha-massa-de-teste)
- [6. Geradores Offline de Dados para QA (`Geradores`)](#6-geradores-offline-de-dados-para-qa-geradores)
- [7. Ferramentas de Integração & Testes (`Integração & Testes`)](#7-ferramentas-de-integra%C3%A7%C3%A3o--testes-integra%C3%A7%C3%A3o--testes)
- [8. Biblioteca de Gravações e Evidências (`Biblioteca`)](#8-biblioteca-de-grava%C3%A7%C3%B5es-e-evid%C3%AAncias-biblioteca)
- [9. Sobre, Versão e Documentação (`Sobre`)](#9-sobre-vers%C3%A3o-e-documenta%C3%A7%C3%A3o-sobre)
- [Edição Principal vs. Edição Corporativa SI](#edi%C3%A7%C3%A3o-principal-vs-edi%C3%A7%C3%A3o-corporativa-si-qct-01-a-qct-11)
- [Instalação, Execução e Compilação](#-instala%C3%A7%C3%A3o-e-execu%C3%A7%C3%A3o)
- [Segurança, SmartScreen e Checksums](#-seguran%C3%A7a-smartscreen-e-verifica%C3%A7%C3%A3o-de-integridade)
- [Documentação e Licença](#-diret%C3%B3rio-de-documenta%C3%A7%C3%A3o)

---

## 🖥️ Apresentação Completa das Funcionalidades

### 1. Tela Inicial e Modos de Gravação (`Início`)

![Tela Inicial - Modos de Gravação e Pré-visualização](Apresenta%C3%A7%C3%A3o/1.png)

A tela **Início** centraliza o fluxo de captura com uma barra fixa superior de controle disponível em qualquer aba da aplicação:

- **Barra Superior Permanente:**
  - Controles rápidos para **Gravar (`F12`)**, **Pausar/Retomar (`Shift+F12`)** e **Captura de Tela Instantânea (`F11`)**.
  - Cronômetro em tempo real (`TEMPO DE GRAVAÇÃO`), estimativa dinâmica de arquivo (`TAMANHO ESTIMADO`) e medidores de áudio ao vivo (`SIST` e `MIC`).
  - Alternância rápida de tema, atalho para abrir a pasta de evidências (**Vídeos**) e botão **Desenho / Passos (`Ctrl+Shift+D`)**.
- **5 Modos Especializados de Gravação:**
  - **Área de Trabalho Completa:** Captura o monitor inteiro, incluindo diálogos do sistema, menus de contexto e notificações.
  - **Retângulo Alvo:** Moldura flutuante redimensionável com centro totalmente vazado e *click-through* (você interage normalmente com o sistema dentro da área), alças de arraste, presets de resolução (`1080p`, `720p`, `480p`, `1:1`) e botões de *Minimizar / Maximizar / Restaurar / Fechar*.
  - **Janela de Aplicativo:** Isola uma janela específica (navegador, ERP, PDV, cliente desktop ou sessão de Área de Trabalho Remota `RDS` / `mstsc.exe`) com composição ao vivo de cursor e cliques na prévia e no vídeo final.
  - **Jogos & Motores 3D:** Pipeline GPU de baixa latência otimizado para captura fluida a **60 FPS**.
  - **Apenas Áudio / Narração:** Grava explicações por voz e áudio do sistema sem sobrecarga de vídeo.
- **Fonte de Captura Ativa & Pré-visualização:** Seletor inteligente de monitores/janelas com atualização instantânea, resolução detectada e preview em tempo real antes de iniciar a gravação.
- **Recursos Complementares Durante a Captura:**
  - **Desenho & Passos Numerados em Tempo Real (`Desenho / Passos`):** Overlay multi-monitor utilizável **antes ou durante a gravação** com barra flutuante arrastável, **Caneta livre**, **Formas Geométricas** (*Retângulo, Círculo, Triângulo, Seta*), paleta + seletor livre de cores e **Carimbos Numerados de Passos (`①`, `②`, `③`...)** gravados diretamente na evidência.
  - **Ocultar Programa & Mini Controlador Flutuante:** Minimiza automaticamente a janela principal ao gravar e exibe um mini painel sempre visível com timer, Pausar/Retomar, Screenshot, Parar e Restaurar.

---

### 2. Preferências Gerais, Temas, Atalhos, Nuvem e Atualizações (`Geral`)

A aba **Geral** reúne todas as preferências de aparência, produtividade, armazenamento e ciclo de vida do aplicativo:

![Preferências Gerais - Idioma e Temas](Apresenta%C3%A7%C3%A3o/2.png)

- **Idioma Nativo Multilíngue:** Interface e relatórios traduzidos nativamente para **English (`en`)**, **Português (Brasil) (`pt-BR`)** e **Español (`es`)**.
- **8 Temas Curados (Claros e Escuros):** *Claro Clássico (Padrão)*, *Papel Quente*, *Menta Ártica*, *Dark Cyber*, *Midnight Indigo*, *Nord Frost*, *Dracula Neon* e *Esmeralda Studio*.

![Preferências Gerais - Tipografia, Salvamento e Documentação Automatizada](Apresenta%C3%A7%C3%A3o/3.png)

- **5 Tipografias Modernas com Prévia ao Vivo:** *Modern Sans (Inter / Segoe UI)*, *Geometric Studio (Plus Jakarta Sans)*, *Tech Display (Space Grotesk)*, *Developer Mono (JetBrains Mono)* e *Clean Editorial (DM Sans)*.
- **Diretório de Salvamento:** Escolha livre da pasta raiz onde cada captura cria sua subpasta organizada por nome do bug e data/hora.
- **Documentação Automatizada de Defeitos:** Controle granular para ativar/desativar geração automática de relatórios `.md`/`.json`, anexo de telemetria de sistema, legendas `.vtt`/`.srt` e ocultação do programa ao gravar *(na v1.7.1+, novas instalações iniciam com todos os extras desmarcados por padrão)*.

![Preferências Gerais - Atalhos Globais, Google Drive e Atualizações](Apresenta%C3%A7%C3%A3o/4.png)

- **Teclas de Atalho Globais Personalizáveis:** Edite diretamente os atalhos de *Gravar / Parar*, *Pausar / Retomar*, *Capturar Tela*, *Desenho / Passos* e *Localizador do Ponteiro*, com botão **Restaurar Padrões**.
- **Armazenamento em Nuvem Google Drive (Edição Principal):** Autenticação OAuth 2.0 via navegador (PKCE + loopback local) com tokens protegidos em disco por **Windows DPAPI (`safeStorage`)**. Uploads permanecem **privados por padrão**, exigindo marcação explícita caso deseje gerar link público (*qualquer pessoa com o link pode ver*).
- **Atualizações do Aplicativo:** Verificação automática ou manual contra o GitHub Releases com barra de progresso visível durante o download e pipeline de reinstalação limpa que preserva suas configurações e gravações.

---

### 3. Parâmetros de Vídeo, Áudio e Efeitos do Mouse (`Vídeo & Áudio`)

![Parâmetros de Vídeo, Efeitos do Mouse e Pipeline de Áudio](Apresenta%C3%A7%C3%A3o/5.png)

- **Codificador de Vídeo:**
  - Formatos **MP4 (`H.264 / AAC` — Padrão Universal Windows)** e **WebM (`VP9 / Opus`)**.
  - Taxas de quadros de **60 FPS** (ultra fluido), **30 FPS** (padrão de testes) ou **15 FPS** (compacto).
  - Bitrates selecionáveis de **12 Mbps**, **8 Mbps** e **4 Mbps**.
- **Efeitos Multi-Monitor do Mouse (`MouseHook.exe` + `cursorOverlay`):**
  - Captura do cursor do sistema sobre qualquer topologia de monitores e escalas DPI mistas.
  - **Efeito de Clique:** Ondulação visual animada e indicador de botão pressionado (esquerdo, direito ou meio).
  - **Localizador do Ponteiro:** Acione `Ctrl + Shift + L` ou pressione `CTRL` duas vezes para destacar o cursor com onda vibratória.
  - **Destaque Persistente do Cursor:** Halo configurável com seletor de cor, tamanho e opacidade e prévia visual instantânea.
- **Pipeline de Áudio:**
  - Captura independente ou combinada de **Som do Sistema (Alto-falantes / Loopback)** e **Áudio do Microfone** com seleção do dispositivo de entrada *(desligados por padrão em novas instalações)*.

---

### 4. Central de Defeitos e Telemetria (`Central de Defeitos`)

![Central de Defeitos - Cabeçalho e Editor Rico de Passos](Apresenta%C3%A7%C3%A3o/6.png)

A **Central de Defeitos** prepara automaticamente o relatório técnico que acompanha vídeos e screenshots para colagem direta no **Jira, GitHub Issues ou Azure DevOps**:

- **Metadados Estruturados do Bug:** *Título do Defeito / Bug*, *Severidade* (`Blocker`, `Critical`, `Major`, `Minor`, `Trivial`) e *ID / Chave do Defeito* gerado automaticamente (ex.: `BUG-829102`) ou personalizado.
- **Editor Rico de *Passos para Reproduzir*:** Barra integrada com **Negrito**, **Itálico**, **Tachado**, **Título**, **Lista com marcadores**, **Lista numerada**, **Checklist (`- [ ]`)**, **Indentar / Recuar (`Tab` / `Shift+Tab`)**, **Código inline**, **Bloco de código**, **Citação**, **Separador**, continuação automática de listas ao pressionar `Enter`, botão **Prévia** renderizada e **Copiar**.

![Central de Defeitos - Resultado Esperado, Obtido e Telemetria do Sistema](Apresenta%C3%A7%C3%A3o/7.png)

- **Comparativo de Comportamento:** Campos dedicados para **Resultado Esperado** e **Resultado Obtido**.
- **Telemetria do Sistema & Conformidade de Privacidade:** Coleta automática de versão do SO, resolução primária, escala DPI, processador, RAM total/livre, número de monitores e versão do Electron — **omitindo `hostname` e usuário/matrícula por padrão (`QCT-05`)** para proteger dados internos em evidências compartilhadas.

---

### 5. Massa de Teste 1 por Linha (`Massa de Teste`)

![Massa de Teste - Editor por Linha e Pré-visualização com Cópia Rápida](Apresenta%C3%A7%C3%A3o/8.png)

Ideal para testes repetitivos de cadastro, PDV, checkout, cupons e validações em massa:

- **Gerenciamento de Listas Persistentes:** Abas padrão (*Clientes*, *Produtos*, *Usuários / Contas*, *Códigos / Cupons*) além de criação livre (`+ Nova Lista`), `Renomear`, `Excluir` e **reordenação das listas por arrastar e soltar**.
- **Importação e Limpeza Inteligente:** Cole listas diretamente do bloco de notas ou Excel, ative **Separar Rótulo | Valor (ou Tab do Excel)** para exibir descrição e copiar apenas o código/CPF/SKU limpo, remova duplicados em 1 clique (`Remover Duplicados`) ou importe arquivos `.txt` / `.csv`.
- **Divisor Horizontal Redimensionável:** Arraste a barra divisória central entre o editor e a pré-visualização conforme sua preferência (largura salva automaticamente).
- **Fluxo de Cópia Rápida com Controle de Uso:**
  - Botão **Copiar** individual por linha e botão **Copiar Próximo** sequencial.
  - Marcação automática (`✓`) de itens já utilizados, contador (`usados / total`), **Resetar Usados**, busca textual instantânea e filtros por **Todos**, **Pendentes** e **Usados**.

---

### 6. Geradores Offline de Dados para QA (`Geradores`)

O menu expansível **Geradores** agrupa 4 ferramentas de geração instantânea para testes funcionais:

#### 👤 Pessoas (`Gerador de Pessoas`)
![Gerador de Pessoas QA](Apresenta%C3%A7%C3%A3o/9.png)
- Gera identidades brasileiras completas (estilo 4Devs) com filtros de **Sexo**, **Idade** e **Estado (UF)** e opção **Com pontuação**.
- Campos com botão individual **Copiar**: *Nome Completo*, *CPF* (válido matematicamente), *RG*, *Data de Nascimento*, *Idade*, *Sexo*, *Signo*, *Nome da Mãe*, *Nome do Pai*, *E-mail*, *Senha*, *CEP* (correspondente à UF e validado via ViaCEP quando online, com fallback local offline), *Endereço*, *Número*, *Bairro*, *Cidade*, *Estado* e telefones compatíveis com o DDD.
- Exportação rápida completa em **Copiar JSON** ou **Copiar Texto**.

#### 🏢 Empresas (`Gerador de Empresas`)
![Gerador de Empresas QA](Apresenta%C3%A7%C3%A3o/10.png)
- Gera dados válidos de Pessoa Jurídica filtrados por **Estado (UF)** e **Tempo de abertura (anos)**.
- Inclui *Razão Social*, *Nome Fantasia*, *CNPJ* válido, *Inscrição Estadual* com cálculo estadual válido, *Data de Abertura*, *Site*, *E-mail*, *CEP*, endereço completo e telefones fixo e celular com cópia individual, **Copiar JSON** e **Copiar Texto**.

#### 📊 Código de Barras (`Gerador de Código de Barras`)
![Gerador de Código de Barras QA](Apresenta%C3%A7%C3%A3o/11.png)
- Renderização **100% offline** em **SVG** e **Canvas/PNG** com suporte a: **`EAN-13`**, **`ISBN-13`**, **`EAN-8`**, **`UPC-A`**, **`Code 128`**, **`Code 39`**, **`ITF-14`**, **`ITF`**, **`Codabar`** e **`MSI`**.
- Cálculo automático e validação ao vivo do dígito verificador (`Válido • EAN13`), gerador aleatório (**Gerar Válido**), largura de barra (`px`), altura (`px`), rotação (`0°`, `90°`, `180°`, `270°`), legenda personalizada, cor das barras/fundo e fundo transparente.
- **Divisor lateral arrastável** e botões **Copiar Código**, **Copiar PNG**, **Baixar PNG** e **Baixar SVG**.

#### 📱 QR Code (`Gerador de QR Code`)
![Gerador de QR Code QA](Apresenta%C3%A7%C3%A3o/12.png)
- Motor **ISO/IEC 18004 em JavaScript puro (100% offline)** com 6 templates especializados: **URL / Texto**, **Wi-Fi** (`WPA/WEP/Aberta`), **Pix Copia e Cola** (padrão EMVCo BCB BR Code com cálculo automático de `CRC-16/CCITT-FALSE`), **Contato (vCard)**, **WhatsApp** e **E-mail**.
- Ajuste fino de **Tamanho (`px`)**, **Correção de Erros (`L`, `M`, `Q`, `H`)**, **Margem (Quiet Zone)**, legenda inferior, cores dos módulos/fundo e fundo transparente.
- **Divisor lateral arrastável**, visualização do payload final (*Conteúdo Gerado / Pix Copia e Cola*), cópia em PNG para área de transferência e download **PNG / SVG**.

---

### 7. Ferramentas de Integração & Testes (`Integração & Testes`)

O menu expansível **Integração & Testes** integra clientes de API REST e Banco de Dados diretamente na estação de QA:

#### 🌐 Testes de API (`HTTP / REST`)
![Testes de API HTTP / REST sem CORS](Apresenta%C3%A7%C3%A3o/13.png)
- Execução nativa no processo `main` do Electron **sem bloqueio de CORS** (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS`, atalho `Ctrl+Enter`).
- Abas completas para **Parâmetros** (Query String), **Headers**, **Autenticação** (*Sem autenticação*, *Bearer Token*, *Basic Auth*, *API Key* via Header ou Query), **Body** (*JSON*, *Form URL-Encoded*, *Text*, *XML*) e **Opções** (aceitar certificados autoassinados / seguir redirecionamentos / timeout).
- **Importar cURL** e **Copiar cURL**, gerenciamento de **Requisições salvas**, **Histórico recente** e inspetor de resposta com tempo (`ms`), tamanho (`B` / `KB`), código HTTP e abas **Formatado**, **Bruto**, **Headers** e **Copiar Resposta**.

#### 🗄️ Consulta de Banco de Dados (`SQL Server, MySQL, PostgreSQL`)
![Consulta de Banco de Dados com Perfis Criptografados DPAPI](Apresenta%C3%A7%C3%A3o/14.png)
- Conexão direta para **SQL Server (`mssql`)**, **MySQL / MariaDB (`mysql2`)** e **PostgreSQL (`pg`)** informando IP/Hostname, porta, banco/schema, instância (MSSQL), usuário, senha, timeout e limite de linhas.
- Suporte a **SSL / Encrypt**, **TrustServerCertificate** e botão **Testar Conexão** antes de consultar.
- **Perfis Salvos Protegidos:** Senhas armazenadas em disco exclusivamente criptografadas via **Windows DPAPI (`electron.safeStorage`)**.
- **Modo Seguro Ativável:** Solicita confirmação explícita antes de executar comandos mutáveis (`DELETE`, `UPDATE`, `DROP`, `ALTER`, `TRUNCATE`, `INSERT`), bloqueia execução acidental destrutiva sem filtro e registra **Histórico de queries** com grade de resultados filtrável, cópia por célula e exportação CSV/JSON.

---

### 8. Biblioteca de Gravações e Evidências (`Biblioteca`)

![Biblioteca de Gravações e Evidências de QA](Apresenta%C3%A7%C3%A3o/15.png)

- Lista centralizada de todas as gravações (`MP4`/`WebM`), capturas de tela (`PNG`) e relatórios (`MD`/`JSON`/`VTT`/`SRT`) organizados por pasta de sessão, exibindo tamanho em MB e data/hora.
- Ações rápidas na lista e por item com validação de caminho seguro (`resolveSafeOutputPath` — `QCT-09`):
  - **Atualizar** lista de arquivos e **Abrir Pasta** raiz no Explorer.
  - **Abrir** evidência no player/visualizador padrão (`shell.openPath`).
  - **Mostrar** arquivo selecionado na pasta (`shell.showItemInFolder`).
  - **Renomear** mantendo automaticamente sincronizados os arquivos companheiros (`-Report.md`, `-Report.json`, `-Captions.vtt`, `-Captions.srt`).
  - **Compartilhar** via Google Drive (*Edição Principal*) ou **Exportar ZIP** offline em 1 clique (`<baseName>-EvidencePackage.zip` na *Edição Corporativa SI*).
  - **Excluir** evidência com segurança.

---

### 9. Sobre, Versão e Documentação (`Sobre`)

![Sobre o QACaptureTool](Apresenta%C3%A7%C3%A3o/16.png)

- Exibe a versão instalada em execução (`Version 1.7.1 (Windows Release)`), resumo do projeto, botão **Verificar Atualizações** integrado ao GitHub Releases, créditos de autoria (**Thiago Carvalho de Mello**), arquitetura modular multiplataforma, licença **GNU GPL v3.0** e links diretos para os documentos técnicos do repositório.

---

## 🏢 Edição Principal vs. Edição Corporativa SI (`QCT-01` a `QCT-11`)

| Controle de Segurança / Recurso | Edição Principal (`standard`) | Edição Corporativa SI (`corporate`) |
| :--- | :--- | :--- |
| **Empacotamento e Pasta `dist/`** | `Setup` + `Portable` x64 em `dist/standard/` (`SHA256SUMS.txt`) | **Somente Instalador NSIS** x64 em `dist/corporate/` (`SHA256SUMS-Corporate.txt`) |
| **QCT-01 (Google Drive / Links)** | Upload **privado por padrão** (`makePublic: false`); link público exige opt-in explícito | **Totalmente desabilitado**; substituído por **Exportar ZIP** local (`zipExportService.js`) |
| **QCT-02 (Credenciais & Tokens)** | Tokens Drive + senhas BD/API protegidos via **Windows DPAPI** | Sem tokens Google + OAuth Playground oculto; senhas BD/API protegidas via **Windows DPAPI** |
| **QCT-03 / QCT-07 (Áudio & Legendas)** | Microfone, som e legendas **desligados por padrão**; sem fabricação falsa com texto do formulário | Áudio desligado com confirmação ao ativar; `SpeechRecognition` em nuvem **bloqueado** |
| **QCT-04 (Atualizações Externas)** | Auto-updater via GitHub Releases habilitado | **Auto-updater externo desabilitado** para distribuição controlada pela empresa |
| **QCT-05 / QCT-08 (Dados Internos)** | `hostname` e matrícula **omitidos por padrão** dos relatórios | Bloqueio incondicional de `hostname`/usuário + banner de alerta ao capturar `mstsc`/`RDS`/Produção |
| **QCT-06 / QCT-09 / QCT-10 / QCT-11** | Allowlist `file://`, trava de caminho em `outputDirectory`, `shell.openPath`, sem Google Fonts externas e **CSP estrita** | Mesmas restrições estritas + `connect-src 'none'` |

Consulte [docs/CORPORATE_SI.md](docs/CORPORATE_SI.md) para detalhes completos de auditoria e esteira interna assinada.

---

## ⌨️ Atalhos Globais Padrão

| Atalho Padrão | Ação |
| :--- | :--- |
| `F12` | Iniciar / Parar Gravação |
| `Shift + F12` | Pausar / Retomar Gravação |
| `F11` | Captura de Tela Instantânea (Screenshot) |
| `Ctrl + Shift + D` | Abrir / Fechar Tela de Desenho & Passos (`Desenho / Passos`) |
| `Ctrl + Shift + L` *(ou 2× `CTRL`)* | Acionar Localizador Vibratório do Ponteiro |

*(Todos os atalhos podem ser personalizados em **Geral → Teclas de Atalho Globais**.)*

---

## 🚀 Instalação e Execução

### Opção 1: Executáveis Prontos para Windows (`x64`)
1. Baixe o pacote adequado ao seu ambiente em [GitHub Releases](https://github.com/thiagocarvalhodemello/QACaptureTool/releases):
   - **Edição Principal (`v1.7.1` / `dist/standard/`):** `QACaptureTool-Setup-1.7.1-x64.exe` (instalador) ou `QACaptureTool-Portable-1.7.1-x64.exe` (portátil).
   - **Edição Corporativa SI (`v1.7.1-corporate` / `dist/corporate/`):** `QACaptureTool-Corporate-Setup-1.7.1-x64.exe` (instalador NSIS compatível com controles corporativos de SI).
2. Execute o instalador ou o arquivo portátil.

### Opção 2: Executar pelo Código-Fonte (Desenvolvedores)
Requer [Node.js](https://nodejs.org/) v18 ou superior:

```bash
# Clonar o repositório
git clone https://github.com/thiagocarvalhodemello/QACaptureTool.git
cd QACaptureTool

# Instalar dependências
npm install

# Executar suíte completa de testes
npm test

# Iniciar Edição Principal (Standard)
npm start

# Ou iniciar em modo Corporativo SI
npm run start:corp
```

---

## 🛠️ Compilação dos Executáveis Windows (`.exe`)

```bash
# Compilar Edição Principal: Portátil + Instalador NSIS x64 (saída em dist/standard/)
npm run build:win64

# Compilar apenas o executável portátil x64 (dist/standard/QACaptureTool-Portable-1.7.1-x64.exe)
npm run build:portable64

# Compilar apenas o instalador NSIS x64 (dist/standard/QACaptureTool-Setup-1.7.1-x64.exe)
npm run build:setup64

# Compilar Edição Corporativa SI: somente Instalador NSIS x64 (saída em dist/corporate/)
npm run build:corp

# Gerar manifesto SHA-256 para dist/standard/ (ou -- --dir=corporate)
npm run checksums
```

---

## 🔐 Segurança, SmartScreen e Verificação de Integridade

Por ser um projeto open-source independente sem certificado comercial pago (Authenticode EV), o Microsoft Defender SmartScreen pode exibir *"O Windows protegeu o computador"* em executáveis recém-publicados até a consolidação da reputação ou assinatura corporativa interna.

- **Builds Reprodutíveis no GitHub Actions:** O workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) recompila [`MouseHook.cs`](src/main/native/MouseHook.cs) a partir do código-fonte público, executa `npm test`, empacota os binários `x64`, gera os manifestos `SHA256SUMS` e publica **GitHub Build Provenance Attestations**.
- **Verificar Checksum (`PowerShell`):**
  ```powershell
  Get-FileHash .\QACaptureTool-Setup-1.7.1-x64.exe -Algorithm SHA256
  Get-Content .\SHA256SUMS.txt
  ```
- **Verificar Proveniência da Build (`GitHub CLI`):**
  ```powershell
  gh attestation verify .\QACaptureTool-Setup-1.7.1-x64.exe --repo thiagocarvalhodemello/QACaptureTool
  ```

Veja [SECURITY.md](SECURITY.md) para detalhes sobre auditoria do hook nativo, allowlist de URLs e verificação de integridade.

---

## 📖 Diretório de Documentação

- 📜 [Changelog](CHANGELOG.md) — Histórico completo de versões e novidades da `v1.7.1`.
- 🏢 [Conformidade Corporativa SI](docs/CORPORATE_SI.md) — Controles `QCT-01`..`QCT-11` e compilação da edição corporativa.
- 🔐 [Segurança e Integridade](SECURITY.md) — Explicação do SmartScreen, revisão de segurança e comandos de verificação.
- 📘 [Guia do Usuário e QA](docs/USER_GUIDE.md) — Guia passo a passo para equipes de testes.
- 🏗️ [Especificação de Arquitetura](docs/ARCHITECTURE.md) — Visão técnica, serviços e canais IPC.
- 🗺️ [Roteiro Multiplataforma](docs/CROSS_PLATFORM_ROADMAP.md) — Estratégia de porte para macOS e Linux.

---

## 🛡️ Licença e Direitos

QACaptureTool é distribuído sob a licença **GNU General Public License v3.0 (`GPL-3.0-or-later`)**. Consulte [LICENSE](LICENSE) e [NOTICE](NOTICE) para mais informações.

- **Uso gratuito:** Livre para uso pessoal, acadêmico e comercial.
- **Atribuição e Copyleft:** Qualquer cópia, fork ou obra derivada deve manter os créditos a **Thiago Carvalho de Mello** (`NOTICE` e cabeçalhos SPDX) e permanecer em código aberto sob **GNU GPL v3.0**, com código-fonte integralmente disponibilizado. Redistribuição proprietária em código fechado não é permitida.

Todos os ícones, imagens de apresentação e código-fonte são originais e livres de restrições de terceiros.

**Criado por Thiago Carvalho de Mello**
