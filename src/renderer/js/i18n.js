const translations = {
  en: {
    appName: "QA",
    appNameAccent: "CaptureTool",
    appSub: "DEFECT & SCREEN STUDIO",
    statusReady: "STANDBY / READY",
    statusRecording: "RECORDING ACTIVE",
    statusPaused: "PAUSED",
    statusFinalizing: "FINALIZING...",
    statusSaved: "RECORDING SAVED",
    statusScreenshot: "SCREENSHOT CAPTURED",
    
    // Header
    btnVideos: "Videos",
    btnDrawSteps: "Draw / Steps",
    
    // Sidebar
    navHome: "Home",
    navGeneral: "General",
    navVideoAudio: "Video & Audio",
    navQaStudio: "QA Defect Hub",
    navLibrary: "Library",
    navAbout: "About",
    
    // Control Banner
    recLabel: "RECORD",
    stopLabel: "STOP",
    recTime: "RECORDING TIME",
    estSize: "ESTIMATED SIZE",
    sysAudio: "SYS",
    micAudio: "MIC",
    
    // Modes
    sectionSelectMode: "Select Recording Mode",
    modeScreenTitle: "Full Desktop",
    modeScreenDesc: "Capture entire display monitor with all desktop interactions and system dialogs.",
    modeRectTitle: "Target Rectangle",
    modeRectDesc: "Resizable floating frame. Focus specifically on the defect area with hollow interaction.",
    modeWinTitle: "Application Window",
    modeWinDesc: "Record a single browser window, test client, or application under test.",
    modeGameTitle: "Game & 3D Engine",
    modeGameDesc: "High-framerate 60 FPS recording with low-latency GPU pipeline for 3D/graphics QA.",
    modeAudioTitle: "Audio Narration Only",
    modeAudioDesc: "Records voiceover commentary and system sound without video overhead.",
    
    // Target source
    activeSource: "Active Target Source:",
    refreshBtn: "Refresh",
    previewTitle: "Target Stream Preview",
    previewPlaceholderText: "Press RECORD or F12 to start recording target area",
    
    // General Settings
    generalTitle: "General Preferences",
    outputDirTitle: "Output Directory",
    outputDirDesc: "Where all recorded MP4/WebM videos, defect screenshots, captions, and Markdown reports are saved.",
    browseBtn: "Browse...",
    languageTitle: "Application Language",
    languageDesc: "Select interface language for menus, labels, and defect report templates.",
    autoDocTitle: "Automated Defect Documentation",
    chkAutoReport: "Automatically generate Markdown/JSON Defect Report on recording completion",
    chkTelemetry: "Attach full OS, CPU, RAM, and display resolution telemetry",
    chkCaptions: "Generate speech captions (.vtt / .srt) from microphone narration",
    chkHideProgram: "Hide program during recording (shows floating widget with timer & controls)",
    hotkeysTitle: "Global Hotkeys",
    hkRecStop: "Record / Stop:",
    hkPauseResume: "Pause / Resume:",
    hkSnap: "Capture Screenshot:",
    hkDraw: "Toggle Screen Drawing:",
    saveSettingsBtn: "Save Settings",
    settingsSavedSuccess: "✓ Settings applied and saved successfully!",
    videoAudioSavedSuccess: "✓ Video & Audio settings saved successfully!",
    
    // Language Dropdown Options
    langOptionEn: "English (International English)",
    langOptionPt: "Portuguese (Brazil)",
    langOptionEs: "Spanish",

    // Video & Audio
    videoAudioTitle: "Video & Audio Parameters",
    videoEncoderTitle: "Video Encoder",
    containerFormat: "Container Format:",
    targetFps: "Target Framerate:",
    videoBitrate: "Video Bitrate:",
    captureCursor: "Capture Mouse Cursor",
    clickEffect: "Display click effect",
    clickEffectDesc: "Show visual ripple and button press indicator icon on mouse click",
    pointerLocator: "Mouse pointer locator",
    pointerLocatorDesc: "Press CTRL key twice during recording to trigger vibrating ripple around pointer",
    cursorHighlight: "Persistent cursor highlight",
    cursorHighlightDesc: "Display a colored circle around mouse pointer at all times",
    highlightColor: "Highlight Color:",
    highlightSize: "Highlight Size:",
    highlightPreview: "Preview:",
    audioPipelineTitle: "Audio Pipeline",
    captureSysAudio: "Capture System Sound (Speakers/Loopback)",
    captureMicAudio: "Capture Microphone Voiceover",
    micDevice: "Microphone Device:",
    
    // Select options & Placeholders
    formatMp4: "MP4 (H.264 / AAC - Universal Windows Standard)",
    formatWebm: "WebM (VP9 / Opus)",
    fps60: "60 FPS (Ultra Smooth / High Fluidity)",
    fps30: "30 FPS (Standard Testing)",
    fps15: "15 FPS (Compact File Size)",
    bitrate12: "12 Mbps (High Quality)",
    bitrate8: "8 Mbps (Recommended)",
    bitrate4: "4 Mbps (Compact)",
    micDefault: "Default System Microphone",
    sourceLoading: "Loading available screens & windows...",
    ticketIdPlaceholder: "Auto-generated (e.g. BUG-829102)",
    fetchingTelemetry: "Fetching system telemetry...",

    sevBlocker: "Blocker (Severity 1)",
    sevCritical: "Critical (Severity 2)",
    sevMajor: "Major (Severity 3)",
    sevMinor: "Minor (Severity 4)",
    sevTrivial: "Trivial / Cosmetic",

    // QA Defect Hub
    qaHubTitle: "QA Defect Ticket Configuration",
    qaHubSubtitle: "Set bug details before recording to have your defect report pre-populated for Jira, GitHub, or Azure DevOps.",
    ticketTitleLabel: "Bug Ticket Title:",
    ticketTitlePlaceholder: "e.g. Unexpected crash when clicking Checkout button with empty cart",
    severityLabel: "Severity:",
    ticketIdLabel: "Defect ID / Key:",
    stepsLabel: "Steps to Reproduce (one per line):",
    stepsPlaceholder: "1. Log in with standard user credentials\n2. Add item to cart\n3. Click proceed to checkout\n4. Observe error modal",
    expectedLabel: "Expected Result:",
    expectedPlaceholder: "User is redirected to payment gateway",
    actualLabel: "Actual Result:",
    actualPlaceholder: "App freezes and shows blank screen",
    telemetryTitle: "System Telemetry (Auto-Attached to Defect Reports)",
    
    // Library
    libraryTitle: "Recordings & Defect Evidence",
    openFolderBtn: "Open Folder",
    emptyLibraryTitle: "No recordings found in the output directory yet.",
    emptyLibrarySub: "Record a video or capture a screenshot to populate your QA evidence library.",
    btnOpen: "Open",
    btnShow: "Show",
    btnDelete: "Delete",
    confirmDelete: "Are you sure you want to delete this file and its associated reports?",
    
    // Rectangle Overlay & Overlay Controls
    snapLabel: "SNAP",
    qaTargetLabel: "QA TARGET",
    presetSize: "Preset Size",
    ttMinFrame: "Minimize Frame",
    ttMaxFrame: "Maximize / Restore Frame",
    ttCloseFrame: "Close Frame",

    // Mini Controller
    ttStopRec: "Stop Recording",
    ttPauseResume: "Pause / Resume",
    ttSnap: "Capture Screenshot",
    ttRestore: "Restore Full Program",

    // Screen Drawing Toolbar
    drawBrand: "QA ANNOTATE",
    toolPen: "✏️ Pen",
    toolArrow: "➡️ Arrow",
    toolRect: "🔲 Box",
    toolStep: "Bug Step",
    toolClear: "🧹 Clear",
    toolExit: "Close [Esc]",

    // Tooltips
    ttBtnRec: "Start/Stop Recording (F12)",
    ttBtnPause: "Pause / Resume Recording (Shift+F12)",
    ttBtnScreenshot: "Capture Defect Screenshot (F11)",
    ttRefreshSources: "Refresh available screens and windows",
    ttToggleDrawing: "Toggle Screen Drawing (Ctrl+Shift+D)",
    ttOpenFolder: "Open Output Directory",
    ttOpenDefault: "Open with system default application",
    ttShowFolder: "Show in destination folder",
    ttDeleteFile: "Delete file and reports",

    // About
    aboutTagline: "Version 1.0.0 (Windows Release)",
    aboutDesc: "An open-source, high-precision screen recording and defect documentation suite engineered specifically for Software Quality Assurance and Test Engineering professionals.",
    aboutAuthorLabel: "Author & Lead Developer",
    aboutAuthorName: "Thiago Carvalho de Mello",
    aboutArchLabel: "Architecture",
    aboutArchVal: "Clean Modular Cross-Platform",
    aboutLicenseLabel: "License",
    aboutPlatformsLabel: "Initial Release",
    aboutPlatformsVal: "Windows 10 / 11 (x86 & x64)",
    aboutRoadmapLabel: "Next Roadmap",
    aboutRoadmapVal: "macOS & Linux Ports",
    aboutDocsTitle: "Documentation & Community",
    aboutDocUserGuide: "User Guide for QA Testers: docs/USER_GUIDE.md",
    aboutDocArch: "System Architecture Specification: docs/ARCHITECTURE.md",
    aboutDocRoadmap: "Cross-Platform Roadmap: docs/CROSS_PLATFORM_ROADMAP.md"
  },
  
  "pt-BR": {
    appName: "QA",
    appNameAccent: "CaptureTool",
    appSub: "DEFECT & SCREEN STUDIO",
    statusReady: "PRONTO / AGUARDANDO",
    statusRecording: "GRAVAÇÃO EM ANDAMENTO",
    statusPaused: "PAUSADO",
    statusFinalizing: "FINALIZANDO...",
    statusSaved: "GRAVAÇÃO SALVA",
    statusScreenshot: "CAPTURA DE TELA SALVA",
    
    // Header
    btnVideos: "Vídeos",
    btnDrawSteps: "Desenho / Passos",
    
    // Sidebar
    navHome: "Início",
    navGeneral: "Geral",
    navVideoAudio: "Vídeo & Áudio",
    navQaStudio: "Central de Defeitos",
    navLibrary: "Biblioteca",
    navAbout: "Sobre",
    
    // Control Banner
    recLabel: "GRAVAR",
    stopLabel: "PARAR",
    recTime: "TEMPO DE GRAVAÇÃO",
    estSize: "TAMANHO ESTIMADO",
    sysAudio: "SIST",
    micAudio: "MIC",
    
    // Modes
    sectionSelectMode: "Selecione o Modo de Gravação",
    modeScreenTitle: "Área de Trabalho Completa",
    modeScreenDesc: "Captura o monitor inteiro com todas as interações e caixas de diálogo do sistema.",
    modeRectTitle: "Retângulo Alvo",
    modeRectDesc: "Moldura flutuante redimensionável. Foque na área do defeito com interação livre pelo interior.",
    modeWinTitle: "Janela de Aplicativo",
    modeWinDesc: "Grave uma única janela de navegador, cliente de teste ou software em teste.",
    modeGameTitle: "Jogos & Motores 3D",
    modeGameDesc: "Gravação fluida em 60 FPS com pipeline GPU de baixa latência para QA de 3D/gráficos.",
    modeAudioTitle: "Apenas Áudio / Narração",
    modeAudioDesc: "Grave comentários por voz e áudio do sistema sem o peso do vídeo.",
    
    // Target source
    activeSource: "Fonte de Captura Ativa:",
    refreshBtn: "Atualizar",
    previewTitle: "Pré-visualização do Alvo",
    previewPlaceholderText: "Pressione GRAVAR ou F12 para iniciar a gravação da área",
    
    // General Settings
    generalTitle: "Preferências Gerais",
    outputDirTitle: "Diretório de Salvamento",
    outputDirDesc: "Onde vídeos MP4/WebM, capturas de tela, legendas e relatórios Markdown serão salvos.",
    browseBtn: "Procurar...",
    languageTitle: "Idioma do Aplicativo",
    languageDesc: "Selecione o idioma da interface para menus, botões e relatórios de defeitos.",
    autoDocTitle: "Documentação Automatizada de Defeitos",
    chkAutoReport: "Gerar automaticamente relatório Markdown/JSON ao finalizar a gravação",
    chkTelemetry: "Anexar telemetria completa de SO, CPU, RAM e resolução de tela",
    chkCaptions: "Gerar legendas automáticas (.vtt / .srt) a partir da narração do microfone",
    chkHideProgram: "Ocultar programa durante a gravação (exibe botão flutuante com timer e controles)",
    hotkeysTitle: "Teclas de Atalho Globais",
    hkRecStop: "Gravar / Parar:",
    hkPauseResume: "Pausar / Retomar:",
    hkSnap: "Capturar Tela:",
    hkDraw: "Ativar Ferramenta de Desenho:",
    saveSettingsBtn: "Salvar Configurações",
    settingsSavedSuccess: "✓ Configurações salvas e aplicadas com sucesso!",
    videoAudioSavedSuccess: "✓ Configurações de Vídeo & Áudio salvas com sucesso!",
    
    // Language Dropdown Options
    langOptionEn: "Inglês (Inglês Internacional)",
    langOptionPt: "Português (Brasil)",
    langOptionEs: "Espanhol",

    // Video & Audio
    videoAudioTitle: "Parâmetros de Vídeo & Áudio",
    videoEncoderTitle: "Codificador de Vídeo",
    containerFormat: "Formato do Arquivo:",
    targetFps: "Taxa de Quadros (FPS):",
    videoBitrate: "Taxa de Bits (Bitrate):",
    captureCursor: "Capturar Cursor do Mouse",
    clickEffect: "Exibir efeito de clique",
    clickEffectDesc: "Exibe ondulação visual e ícone indicador de botão pressionado ao clicar",
    pointerLocator: "Localizador do ponteiro do mouse",
    pointerLocatorDesc: "Pressione a tecla CTRL duas vezes durante a gravação para acionar onda vibratória ao redor do ponteiro",
    cursorHighlight: "Destaque persistente do cursor",
    cursorHighlightDesc: "Exibe um círculo colorido ao redor do ponteiro do mouse a todo momento",
    highlightColor: "Cor do Destaque:",
    highlightSize: "Tamanho do Destaque:",
    highlightPreview: "Pré-visualização:",
    audioPipelineTitle: "Pipeline de Áudio",
    captureSysAudio: "Capturar Som do Sistema (Alto-falantes/Loopback)",
    captureMicAudio: "Capturar Áudio do Microfone",
    micDevice: "Dispositivo de Microfone:",
    
    // Select options & Placeholders
    formatMp4: "MP4 (H.264 / AAC - Padrão Universal Windows)",
    formatWebm: "WebM (VP9 / Opus)",
    fps60: "60 FPS (Ultra Fluido / Alta Fluidez)",
    fps30: "30 FPS (Testes Padrão)",
    fps15: "15 FPS (Tamanho Compacto)",
    bitrate12: "12 Mbps (Alta Qualidade)",
    bitrate8: "8 Mbps (Recomendado)",
    bitrate4: "4 Mbps (Compacto)",
    micDefault: "Microfone Padrão do Sistema",
    sourceLoading: "Carregando telas e janelas disponíveis...",
    ticketIdPlaceholder: "Gerado automaticamente (ex.: BUG-829102)",
    fetchingTelemetry: "Carregando telemetria do sistema...",

    sevBlocker: "Bloqueador (Severidade 1)",
    sevCritical: "Crítico (Severidade 2)",
    sevMajor: "Grave (Severidade 3)",
    sevMinor: "Leve (Severidade 4)",
    sevTrivial: "Trivial / Cosmético",

    // QA Defect Hub
    qaHubTitle: "Configuração do Relatório de Defeito",
    qaHubSubtitle: "Defina os detalhes do bug antes de gravar para pré-preencher o relatório para Jira, GitHub ou Azure DevOps.",
    ticketTitleLabel: "Título do Defeito / Bug:",
    ticketTitlePlaceholder: "ex.: Falha inesperada ao clicar no botão Finalizar Compra com carrinho vazio",
    severityLabel: "Severidade:",
    ticketIdLabel: "ID / Chave do Defeito:",
    stepsLabel: "Passos para Reproduzir (um por linha):",
    stepsPlaceholder: "1. Fazer login com credenciais de usuário comum\n2. Adicionar produto ao carrinho\n3. Clicar em finalizar compra\n4. Observar erro na tela",
    expectedLabel: "Resultado Esperado:",
    expectedPlaceholder: "Usuário é redirecionado para a tela de pagamento",
    actualLabel: "Resultado Obtido:",
    actualPlaceholder: "O aplicativo trava e apresenta tela em branco",
    telemetryTitle: "Telemetria do Sistema (Anexada aos Relatórios)",
    
    // Library
    libraryTitle: "Gravações e Evidências de QA",
    openFolderBtn: "Abrir Pasta",
    emptyLibraryTitle: "Nenhuma gravação encontrada no diretório de saída.",
    emptyLibrarySub: "Grave um vídeo ou capture uma tela para preencher sua biblioteca de evidências.",
    btnOpen: "Abrir",
    btnShow: "Mostrar",
    btnDelete: "Excluir",
    confirmDelete: "Tem certeza de que deseja excluir este arquivo e seus relatórios associados?",
    
    // Rectangle Overlay & Overlay Controls
    snapLabel: "CAPTURAR",
    qaTargetLabel: "ÁREA ALVO",
    presetSize: "Predefinição",
    ttMinFrame: "Minimizar Moldura",
    ttMaxFrame: "Maximizar / Restaurar Moldura",
    ttCloseFrame: "Fechar Moldura",

    // Mini Controller
    ttStopRec: "Parar Gravação",
    ttPauseResume: "Pausar / Retomar",
    ttSnap: "Capturar Tela",
    ttRestore: "Restaurar Programa Completo",

    // Screen Drawing Toolbar
    drawBrand: "ANOTAÇÕES DE QA",
    toolPen: "✏️ Caneta",
    toolArrow: "➡️ Seta",
    toolRect: "🔲 Retângulo",
    toolStep: "Passo do Bug",
    toolClear: "🧹 Limpar",
    toolExit: "Fechar [Esc]",

    // Tooltips
    ttBtnRec: "Iniciar/Parar Gravação (F12)",
    ttBtnPause: "Pausar / Retomar Gravação (Shift+F12)",
    ttBtnScreenshot: "Capturar Tela do Defeito (F11)",
    ttRefreshSources: "Atualizar telas e janelas disponíveis",
    ttToggleDrawing: "Ativar Ferramenta de Desenho (Ctrl+Shift+D)",
    ttOpenFolder: "Abrir Diretório de Saída",
    ttOpenDefault: "Abrir com o aplicativo padrão do sistema",
    ttShowFolder: "Mostrar na pasta de destino",
    ttDeleteFile: "Excluir arquivo e relatórios",

    // About
    aboutTagline: "Versão 1.0.0 (Lançamento Windows)",
    aboutDesc: "Uma suíte de gravação de tela e documentação de defeitos de alta precisão, de código aberto, projetada especificamente para profissionais de Garantia de Qualidade (QA) e Engenharia de Testes.",
    aboutAuthorLabel: "Autor & Desenvolvedor Líder",
    aboutAuthorName: "Thiago Carvalho de Mello",
    aboutArchLabel: "Arquitetura",
    aboutArchVal: "Modular Limpa e Multiplataforma",
    aboutLicenseLabel: "Licença",
    aboutPlatformsLabel: "Lançamento Inicial",
    aboutPlatformsVal: "Windows 10 / 11 (x86 & x64)",
    aboutRoadmapLabel: "Próximos Passos",
    aboutRoadmapVal: "Portabilidade para macOS e Linux",
    aboutDocsTitle: "Documentação & Comunidade",
    aboutDocUserGuide: "Guia do Usuário para QA: docs/USER_GUIDE.md",
    aboutDocArch: "Especificação de Arquitetura: docs/ARCHITECTURE.md",
    aboutDocRoadmap: "Roteiro Multiplataforma: docs/CROSS_PLATFORM_ROADMAP.md"
  },
  
  es: {
    appName: "QA",
    appNameAccent: "CaptureTool",
    appSub: "DEFECT & SCREEN STUDIO",
    statusReady: "EN ESPERA / LISTO",
    statusRecording: "GRABACIÓN ACTIVA",
    statusPaused: "PAUSADO",
    statusFinalizing: "FINALIZANDO...",
    statusSaved: "GRABACIÓN GUARDADA",
    statusScreenshot: "CAPTURA DE PANTALLA GUARDADA",
    
    // Header
    btnVideos: "Vídeos",
    btnDrawSteps: "Dibujo / Pasos",
    
    // Sidebar
    navHome: "Inicio",
    navGeneral: "General",
    navVideoAudio: "Vídeo y Audio",
    navQaStudio: "Centro de Defectos",
    navLibrary: "Biblioteca",
    navAbout: "Acerca de",
    
    // Control Banner
    recLabel: "GRABAR",
    stopLabel: "PARAR",
    recTime: "TIEMPO DE GRABACIÓN",
    estSize: "TAMAÑO ESTIMADO",
    sysAudio: "SIST",
    micAudio: "MIC",
    
    // Modes
    sectionSelectMode: "Seleccione el Modo de Grabación",
    modeScreenTitle: "Escritorio Completo",
    modeScreenDesc: "Capture todo el monitor con todas las interacciones y cuadros de diálogo del sistema.",
    modeRectTitle: "Rectángulo Objetivo",
    modeRectDesc: "Marco flotante redimensionable. Concéntrese en el área del defecto con interacción interna libre.",
    modeWinTitle: "Ventana de Aplicación",
    modeWinDesc: "Grabe una sola ventana del navegador, cliente de prueba o software bajo prueba.",
    modeGameTitle: "Juegos y Motores 3D",
    modeGameDesc: "Grabación fluida a 60 FPS con canalización GPU de baja latencia para QA de 3D/gráficos.",
    modeAudioTitle: "Sólo Audio / Narración",
    modeAudioDesc: "Grabe notas de voz y audio del sistema sin la carga del vídeo.",
    
    // Target source
    activeSource: "Fuente de Captura Activa:",
    refreshBtn: "Actualizar",
    previewTitle: "Vista Previa del Objetivo",
    previewPlaceholderText: "Presione GRABAR o F12 para comenzar a grabar el área objetivo",
    
    // General Settings
    generalTitle: "Preferencias Generales",
    outputDirTitle: "Directorio de Salida",
    outputDirDesc: "Donde se guardarán los vídeos MP4/WebM, capturas, subtítulos e informes Markdown.",
    browseBtn: "Examinar...",
    languageTitle: "Idioma de la Aplicación",
    languageDesc: "Seleccione el idioma de la interfaz para menús, etiquetas e informes.",
    autoDocTitle: "Documentación Automatizada de Defectos",
    chkAutoReport: "Generar automáticamente informe Markdown/JSON al finalizar la grabación",
    chkTelemetry: "Adjuntar telemetría completa de SO, CPU, RAM y resolución de pantalla",
    chkCaptions: "Generar subtítulos automáticos (.vtt / .srt) a partir de la narración del micrófono",
    chkHideProgram: "Ocultar programa durante la grabación (muestra botón flotante con temporizador y controles)",
    hotkeysTitle: "Atajos de Teclado Globales",
    hkRecStop: "Grabar / Parar:",
    hkPauseResume: "Pausar / Reanudar:",
    hkSnap: "Capturar Pantalla:",
    hkDraw: "Activar Herramienta de Dibujo:",
    saveSettingsBtn: "Guardar Ajustes",
    settingsSavedSuccess: "✓ ¡Ajustes guardados y aplicados con éxito!",
    videoAudioSavedSuccess: "✓ ¡Ajustes de Vídeo y Audio guardados con éxito!",
    
    // Language Dropdown Options
    langOptionEn: "Inglés (Inglés Internacional)",
    langOptionPt: "Portugués (Brasil)",
    langOptionEs: "Español",

    // Video & Audio
    videoAudioTitle: "Parámetros de Vídeo y Audio",
    videoEncoderTitle: "Codificador de Vídeo",
    containerFormat: "Formato de Contenedor:",
    targetFps: "Tasa de Cuadros (FPS):",
    videoBitrate: "Tasa de Bits (Bitrate):",
    captureCursor: "Capturar Cursor del Ratón",
    clickEffect: "Mostrar efecto de clic",
    clickEffectDesc: "Muestra ondulación visual e icono indicador de botón presionado al hacer clic",
    pointerLocator: "Localizador del puntero del ratón",
    pointerLocatorDesc: "Presione la tecla CTRL dos veces durante la grabación para activar onda vibratoria alrededor del puntero",
    cursorHighlight: "Resaltado persistente del cursor",
    cursorHighlightDesc: "Muestra un círculo de color alrededor del puntero del ratón en todo momento",
    highlightColor: "Color del Resaltado:",
    highlightSize: "Tamaño del Resaltado:",
    highlightPreview: "Vista previa:",
    audioPipelineTitle: "Canalización de Audio",
    captureSysAudio: "Capturar Sonido del Sistema (Altavoces/Loopback)",
    captureMicAudio: "Capturar Voz del Micrófono",
    micDevice: "Dispositivo de Micrófono:",
    
    // Select options & Placeholders
    formatMp4: "MP4 (H.264 / AAC - Estándar Universal Windows)",
    formatWebm: "WebM (VP9 / Opus)",
    fps60: "60 FPS (Ultra Fluido / Alta Fluidez)",
    fps30: "30 FPS (Pruebas Estándar)",
    fps15: "15 FPS (Tamaño Compacto)",
    bitrate12: "12 Mbps (Alta Calidad)",
    bitrate8: "8 Mbps (Recomendado)",
    bitrate4: "4 Mbps (Compacto)",
    micDefault: "Micrófono Predeterminado del Sistema",
    sourceLoading: "Cargando pantallas y ventanas disponibles...",
    ticketIdPlaceholder: "Generado automáticamente (ej.: BUG-829102)",
    fetchingTelemetry: "Obteniendo telemetría del sistema...",

    sevBlocker: "Bloqueador (Severidad 1)",
    sevCritical: "Crítico (Severidad 2)",
    sevMajor: "Grave (Severidad 3)",
    sevMinor: "Menor (Severidad 4)",
    sevTrivial: "Trivial / Cosmético",

    // QA Defect Hub
    qaHubTitle: "Configuración del Ticket de Defecto",
    qaHubSubtitle: "Establezca los detalles del error antes de grabar para precompletar el informe para Jira, GitHub o Azure DevOps.",
    ticketTitleLabel: "Título del Defecto / Bug:",
    ticketTitlePlaceholder: "ej.: Cierre inesperado al hacer clic en Pagar con el carrito vacío",
    severityLabel: "Severidad:",
    ticketIdLabel: "ID / Clave del Defecto:",
    stepsLabel: "Pasos para Reproducir (uno por línea):",
    stepsPlaceholder: "1. Iniciar sesión con usuario estándar\n2. Añadir producto al carrito\n3. Hacer clic en finalizar compra\n4. Observar error en pantalla",
    expectedLabel: "Resultado Esperado:",
    expectedPlaceholder: "El usuario es redirigido a la pasarela de pago",
    actualLabel: "Resultado Obtido:",
    actualPlaceholder: "La aplicación se congela y muestra pantalla en blanco",
    telemetryTitle: "Telemetría del Sistema (Adjunta a los Informes)",
    
    // Library
    libraryTitle: "Grabaciones y Evidencias de QA",
    openFolderBtn: "Abrir Carpeta",
    emptyLibraryTitle: "No se encontraron grabaciones en el directorio de salida.",
    emptyLibrarySub: "Grabe un vídeo o tome una captura para poblar su biblioteca de evidencias.",
    btnOpen: "Abrir",
    btnShow: "Mostrar",
    btnDelete: "Eliminar",
    confirmDelete: "¿Está seguro de que desea eliminar este archivo y sus informes asociados?",
    
    // Rectangle Overlay & Overlay Controls
    snapLabel: "CAPTURAR",
    qaTargetLabel: "ÁREA OBJETIVO",
    presetSize: "Preajuste",
    ttMinFrame: "Minimizar Marco",
    ttMaxFrame: "Maximizar / Restaurar Marco",
    ttCloseFrame: "Cerrar Marco",

    // Mini Controller
    ttStopRec: "Detener Grabación",
    ttPauseResume: "Pausar / Reanudar",
    ttSnap: "Capturar Pantalla",
    ttRestore: "Restaurar Programa Completo",

    // Screen Drawing Toolbar
    drawBrand: "ANOTACIONES DE QA",
    toolPen: "✏️ Lápiz",
    toolArrow: "➡️ Flecha",
    toolRect: "🔲 Cuadro",
    toolStep: "Paso del Bug",
    toolClear: "🧹 Borrar",
    toolExit: "Cerrar [Esc]",

    // Tooltips
    ttBtnRec: "Iniciar/Detener Grabación (F12)",
    ttBtnPause: "Pausar / Reanudar Grabación (Shift+F12)",
    ttBtnScreenshot: "Capturar Pantalla del Defecto (F11)",
    ttRefreshSources: "Actualizar pantallas y ventanas disponibles",
    ttToggleDrawing: "Activar Herramienta de Dibujo (Ctrl+Shift+D)",
    ttOpenFolder: "Abrir Directorio de Salida",
    ttOpenDefault: "Abrir con la aplicación predeterminada del sistema",
    ttShowFolder: "Mostrar en la carpeta de destino",
    ttDeleteFile: "Eliminar archivo e informes",

    // About
    aboutTagline: "Versão 1.0.0 (Lanzamiento Windows)",
    aboutDesc: "Una suite de código abierto para grabación de pantalla y documentación de defectos de alta precisión, diseñada específicamente para profesionales de Control de Calidad (QA) e Ingeniería de Pruebas.",
    aboutAuthorLabel: "Autor y Desarrollador Líder",
    aboutAuthorName: "Thiago Carvalho de Mello",
    aboutArchLabel: "Arquitectura",
    aboutArchVal: "Modular Limpia y Multiplataforma",
    aboutLicenseLabel: "Licencia",
    aboutPlatformsLabel: "Lanzamiento Inicial",
    aboutPlatformsVal: "Windows 10 / 11 (x86 y x64)",
    aboutRoadmapLabel: "Próximos Pasos",
    aboutRoadmapVal: "Migración a macOS y Linux",
    aboutDocsTitle: "Documentación y Comunidad",
    aboutDocUserGuide: "Guía del Usuario para QA: docs/USER_GUIDE.md",
    aboutDocArch: "Especificación de Arquitectura: docs/ARCHITECTURE.md",
    aboutDocRoadmap: "Ruta Multiplataforma: docs/CROSS_PLATFORM_ROADMAP.md"
  }
};

class I18nManager {
  constructor(defaultLang = 'en') {
    this.currentLang = translations[defaultLang] ? defaultLang : 'en';
  }

  setLanguage(lang) {
    if (translations[lang]) {
      this.currentLang = lang;
      this.applyTranslations();
      return true;
    }
    return false;
  }

  getLanguage() {
    return this.currentLang;
  }

  t(key) {
    const langDict = translations[this.currentLang] || translations['en'];
    return (langDict && langDict[key]) !== undefined ? langDict[key] : (translations['en'][key] || key);
  }

  applyTranslations() {
    if (typeof document === 'undefined') return;

    const elements = document.querySelectorAll('[data-i18n]');
    elements.forEach(el => {
      const key = el.getAttribute('data-i18n');
      const text = this.t(key);
      if (text !== undefined && text !== null) {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
          if (el.hasAttribute('placeholder')) {
            el.setAttribute('placeholder', text);
          }
        } else {
          el.textContent = text;
        }
      }
    });

    const placeholders = document.querySelectorAll('[data-i18n-placeholder]');
    placeholders.forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      const text = this.t(key);
      if (text !== undefined && text !== null) el.setAttribute('placeholder', text);
    });

    const titles = document.querySelectorAll('[data-i18n-title]');
    titles.forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      const text = this.t(key);
      if (text !== undefined && text !== null) el.setAttribute('title', text);
    });
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { translations, I18nManager };
}

if (typeof window !== 'undefined') {
  window.translations = translations;
  window.I18nManager = I18nManager;
}
