export const SCENE_BACKDROPS = {
  skyline: new URL("../assets/images/scene_nova_esperanca_skyline_1798390674616.jpg", import.meta.url).href,
  nexoraProjetos: new URL("../assets/images/scene_nexora_projetos_1798390675525.jpg", import.meta.url).href,
  nexoraEngenharia: new URL("../assets/images/scene_nexora_engenharia_1798390675362.jpg", import.meta.url).href,
  uniBiblioteca: new URL("../assets/images/scene_uni_biblioteca_1798390676250.jpg", import.meta.url).href,
  pracaCafe: new URL("../assets/images/scene_praca_cafe_1798390676909.jpg", import.meta.url).href,
} as const;

export type SceneAudioMood = "menu" | "nexora" | "university" | "cafe" | "tension";

export interface StoryChapter {
  number: number;
  title: string;
  subtitle: string;
  summary: string;
  objective: string;
  unlockedLocationIds: string[];
  featuredCharacterIds: string[];
}

export interface GameLocationClue {
  id: string;
  title: string;
  description: string;
  grantsEvidenceId?: string;
  hotspotX: number; // % from left on scene canvas
  hotspotY: number; // % from top on scene canvas
}

export interface GameLocation {
  id: string;
  name: string;
  district: string;
  unlockChapter: number;
  description: string;
  atmosphere: string;
  backgroundUrl: string;
  audioMood: SceneAudioMood;
  atmosphereClass?: string;
  characterIds: string[];
  mapX: number;
  mapY: number;
  clues: GameLocationClue[];
}

export interface GameEvidenceItem {
  id: string;
  title: string;
  category: "Relatório" | "Log Técnico" | "Memorando" | "Acervo" | "Dossiê" | "Operações";
  code: string;
  summary: string;
  content: string;
  originLocationId: string;
  linkedCharacterIds: string[];
  sourceChapter: number;
}

export interface StoryMainMission {
  id: string;
  chapter: number;
  title: string;
  description: string;
  requirementType: "meet" | "evidence" | "chapter" | "secret" | "ending";
  targetId?: string;
  targetCount?: number;
}

export interface GameEnding {
  id: string;
  title: string;
  subtitle: string;
  summary: string;
  tone: string;
}

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    number: 1,
    title: "O Protocolo Incompleto",
    subtitle: "Nova Esperança, 2029",
    summary:
      "Gabriel Martins é convocado à Ala de Projetos da NEXORA por Marina Duarte para investigar o desaparecimento silencioso de registros do projeto ARQUIVO.",
    objective: "Converse com Marina Duarte e obtenha a referência do Relatório Divergente v1.",
    unlockedLocationIds: ["nexora_projetos"],
    featuredCharacterIds: ["marina"],
  },
  {
    number: 2,
    title: "Versões em Conflito",
    subtitle: "NEXORA e Universidade",
    summary:
      "Com a primeira divergência em mãos, novas frentes se abrem: Rafael Mendes na Engenharia, Helena Costa na Diretoria, Lucas Ferreira e o professor André Carvalho na Universidade.",
    objective: "Ouça os setores técnicos, administrativos e universitários para cruzar versões.",
    unlockedLocationIds: [
      "nexora_projetos",
      "nexora_engenharia",
      "nexora_diretoria",
      "uni_biblioteca",
      "uni_sala_andre",
    ],
    featuredCharacterIds: ["marina", "rafael", "helena", "lucas", "andre"],
  },
  {
    number: 3,
    title: "Fontes e Silêncios",
    subtitle: "Nova Esperança — Zona Central",
    summary:
      "A investigação ganha tensão externa. Beatriz Almeida procura informações verificadas sobre a NEXORA, enquanto Eduardo Nascimento resguarda os procedimentos de Operações.",
    objective: "Fale com Beatriz Almeida e Eduardo Nascimento sem comprometer a integridade das provas.",
    unlockedLocationIds: [
      "nexora_projetos",
      "nexora_engenharia",
      "nexora_diretoria",
      "uni_biblioteca",
      "uni_sala_andre",
      "praca_cafe",
      "nexora_operacoes",
    ],
    featuredCharacterIds: ["beatriz", "eduardo", "helena", "rafael"],
  },
  {
    number: 4,
    title: "Dupla Confirmação",
    subtitle: "Cruzamento de Evidências",
    summary:
      "Todas as peças estão espalhadas entre documentos oficiais, logs antigos, publicações em cache e pistas anônimas. Confiança e memória definem quem revelará o que sabe.",
    objective: "Fortaleça relações (confiança ≥ 60) e apresente a evidência correspondente aos personagens.",
    unlockedLocationIds: [
      "nexora_projetos",
      "nexora_engenharia",
      "nexora_diretoria",
      "uni_biblioteca",
      "uni_sala_andre",
      "praca_cafe",
      "nexora_operacoes",
    ],
    featuredCharacterIds: ["marina", "rafael", "lucas", "beatriz", "andre", "eduardo"],
  },
  {
    number: 5,
    title: "O Último Registro",
    subtitle: "Desfecho em Nova Esperança",
    summary:
      "Chegou o momento de Gabriel Martins consolidar o destino do projeto ARQUIVO. As decisões tomadas, os segredos revelados e as alianças formadas determinam o final da história.",
    objective: "Escolha o desfecho oficial no painel de Investigação & Decisões.",
    unlockedLocationIds: [
      "nexora_projetos",
      "nexora_engenharia",
      "nexora_diretoria",
      "uni_biblioteca",
      "uni_sala_andre",
      "praca_cafe",
      "nexora_operacoes",
    ],
    featuredCharacterIds: ["marina", "rafael", "helena", "lucas", "beatriz", "andre", "eduardo"],
  },
];

export const GAME_LOCATIONS: GameLocation[] = [
  {
    id: "nexora_projetos",
    name: "NEXORA — Ala de Projetos",
    district: "Torre Norte · 12º andar",
    unlockChapter: 1,
    description: "Salas de vidro minimalistas onde cronogramas e entregas do projeto ARQUIVO são revisados.",
    atmosphere: "Luz natural fria e silêncio organizado.",
    backgroundUrl: SCENE_BACKDROPS.nexoraProjetos,
    audioMood: "nexora",
    characterIds: ["marina"],
    mapX: 28,
    mapY: 32,
    clues: [
      {
        id: "clue_protocolo_lote04",
        title: "Caderno de revisões do Lote 04",
        description: "Anotação discreta na margem indica redução de 14 páginas entre as revisões de abril e maio.",
        grantsEvidenceId: "relatorio_divergente",
        hotspotX: 28,
        hotspotY: 62,
      },
    ],
  },
  {
    id: "nexora_engenharia",
    name: "NEXORA — Engenharia & Servidores",
    district: "Torre Norte · 8º andar",
    unlockChapter: 2,
    description: "Bancadas silenciosas com terminais de auditoria e monitores exibindo históricos de versão.",
    atmosphere: "Iluminação branca metálica e zumbido suave de refrigeração.",
    backgroundUrl: SCENE_BACKDROPS.nexoraEngenharia,
    audioMood: "tension",
    characterIds: ["rafael"],
    mapX: 52,
    mapY: 22,
    clues: [
      {
        id: "clue_hash_divergencia",
        title: "Terminal de auditoria em modo leitura",
        description: "O carimbo de hash da versão 1.4 não coincide com o pacote replicado no índice principal.",
        grantsEvidenceId: "log_inconsistencia",
        hotspotX: 32,
        hotspotY: 54,
      },
    ],
  },
  {
    id: "nexora_diretoria",
    name: "NEXORA — Diretoria Administrativa",
    district: "Torre Norte · 22º andar",
    unlockChapter: 2,
    description: "Corredor executivo com vista ampla para o centro de Nova Esperança.",
    atmosphere: "Vidro escuro, calma formal e decisões estratégicas.",
    backgroundUrl: SCENE_BACKDROPS.skyline,
    audioMood: "nexora",
    atmosphereClass: "brightness-90 contrast-110 saturate-90",
    characterIds: ["helena"],
    mapX: 74,
    mapY: 28,
    clues: [
      {
        id: "clue_malote_duplicado",
        title: "Protocolo de recebimento na recepção",
        description: "Dois envelopes com numeração idêntica deram entrada na mesma tarde com despachos distintos.",
        grantsEvidenceId: "memorando_duplicado",
        hotspotX: 26,
        hotspotY: 58,
      },
    ],
  },
  {
    id: "uni_biblioteca",
    name: "Universidade — Biblioteca Central",
    district: "Campus Nova Esperança",
    unlockChapter: 2,
    description: "Mezanino claro com terminais de acervo digital e publicações científicas arquivadas.",
    atmosphere: "Conversas baixas e luz da tarde atravessando o vidro.",
    backgroundUrl: SCENE_BACKDROPS.uniBiblioteca,
    audioMood: "university",
    characterIds: ["lucas"],
    mapX: 24,
    mapY: 72,
    clues: [
      {
        id: "clue_cache_2025",
        title: "Terminal de periódicos antigos",
        description: "Um resumo de 2025 menciona um projeto precursor de documentação automatizada com nome similar.",
        grantsEvidenceId: "publicacao_antiga",
        hotspotX: 30,
        hotspotY: 58,
      },
    ],
  },
  {
    id: "uni_sala_andre",
    name: "Universidade — Sala do Prof. André",
    district: "Bloco de Tecnologia · Sala 304",
    unlockChapter: 2,
    description: "Gabinete organizado com estantes de ciência da informação e quadros com diagramas antigos.",
    atmosphere: "Ambiente acolhedor, calmo e reflexivo.",
    backgroundUrl: SCENE_BACKDROPS.uniBiblioteca,
    audioMood: "university",
    atmosphereClass: "brightness-85 contrast-115 hue-rotate-6 scale-110",
    characterIds: ["andre"],
    mapX: 48,
    mapY: 78,
    clues: [
      {
        id: "clue_pasta_memoria04",
        title: "Pasta encadernada 'Memória-04'",
        description: "Um parecer acadêmico registra lições de um antigo sistema documental que sofreu supressão de anexos.",
        grantsEvidenceId: "parecer_memoria04",
        hotspotX: 24,
        hotspotY: 56,
      },
    ],
  },
  {
    id: "praca_cafe",
    name: "Café da Praça Central",
    district: "Centro Cívico",
    unlockChapter: 3,
    description: "Ponto de encontro discreto fora da NEXORA onde fontes e jornalistas trocam informações.",
    atmosphere: "Céu nublado sobre concreto moderno e café quente.",
    backgroundUrl: SCENE_BACKDROPS.pracaCafe,
    audioMood: "cafe",
    characterIds: ["beatriz"],
    mapX: 74,
    mapY: 72,
    clues: [
      {
        id: "clue_recorte_jornal",
        title: "Recorte de nota pública da NEXORA",
        description: "A nota oficial omitiu o período exato em que o módulo de auditoria passou por revisão.",
        grantsEvidenceId: "dossie_anonimo",
        hotspotX: 29,
        hotspotY: 61,
      },
    ],
  },
  {
    id: "nexora_operacoes",
    name: "NEXORA — Setor de Operações",
    district: "Torre Norte · 16º andar",
    unlockChapter: 3,
    description: "Centro de controle operacional onde prazos, metas e relatórios consolidados são liberados.",
    atmosphere: "Ritmo acelerado, postura reservada e portas fechadas.",
    backgroundUrl: SCENE_BACKDROPS.nexoraEngenharia,
    audioMood: "tension",
    atmosphereClass: "brightness-75 contrast-125 saturate-80 scale-105",
    characterIds: ["eduardo"],
    mapX: 60,
    mapY: 48,
    clues: [
      {
        id: "clue_registro_pendencia",
        title: "Espelho do termo de continuidade",
        description: "Uma linha de observação faz referência a uma cópia retida fora do índice principal.",
        grantsEvidenceId: "copia_ausente",
        hotspotX: 28,
        hotspotY: 56,
      },
    ],
  },
];

export const GAME_EVIDENCES: GameEvidenceItem[] = [
  {
    id: "relatorio_divergente",
    title: "Relatório Divergente v1",
    category: "Relatório",
    code: "ARQ-01",
    summary: "Versão preliminar com 14 páginas a mais do que o índice oficial atual.",
    content:
      "A versão v1 apresenta anexos de conferência datados de abril de 2029 que não constam mais no índice consolidado enviado à diretoria em maio. A assinatura de revisão permanece visível na margem.",
    originLocationId: "nexora_projetos",
    linkedCharacterIds: ["marina", "helena"],
    sourceChapter: 1,
  },
  {
    id: "log_inconsistencia",
    title: "Log de Consistência Técnica",
    category: "Log Técnico",
    code: "TEC-02",
    summary: "Registro de replicação apontando divergência de hash no módulo de espelhamento.",
    content:
      "O lote 04 sofreu modificação de metadados antes da sincronização final. A diferença não corresponde a perda de conexão, indicando revisão ou reescrita direta.",
    originLocationId: "nexora_engenharia",
    linkedCharacterIds: ["rafael", "andre"],
    sourceChapter: 2,
  },
  {
    id: "memorando_duplicado",
    title: "Memorando Executivo Duplicado",
    category: "Memorando",
    code: "DIR-03",
    summary: "Dois despachos registrados sob o mesmo protocolo com conclusões opostas.",
    content:
      "O protocolo interno registra o mesmo incidente sob duas narrativas: uma recomenda revisão técnica imediata e outra classifica a ocorrência como manutenção rotineira.",
    originLocationId: "nexora_diretoria",
    linkedCharacterIds: ["helena", "eduardo"],
    sourceChapter: 2,
  },
  {
    id: "publicacao_antiga",
    title: "Publicação Arquivada (2025)",
    category: "Acervo",
    code: "UNI-04",
    summary: "Referência em cache universitário sobre a origem acadêmica do modelo ARQUIVO.",
    content:
      "O resumo publicado em 2025 descreve requisitos rígidos de preservação histórica que parecem ter sido suavizados na implantação comercial de 2029.",
    originLocationId: "uni_biblioteca",
    linkedCharacterIds: ["lucas", "andre"],
    sourceChapter: 2,
  },
  {
    id: "dossie_anonimo",
    title: "Envelope Anônimo",
    category: "Dossiê",
    code: "EXT-05",
    summary: "Resumo sem assinatura recebido pela imprensa com datas coincidentes às da NEXORA.",
    content:
      "As datas apontam para a semana da atualização do lote 04. Embora não seja prova isolada, confirma que a informação circulou para fora dos canais oficiais.",
    originLocationId: "praca_cafe",
    linkedCharacterIds: ["beatriz", "marina"],
    sourceChapter: 3,
  },
  {
    id: "parecer_memoria04",
    title: "Parecer do Projeto Memória-04",
    category: "Acervo",
    code: "DOC-06",
    summary: "Estudo comentado pelo Prof. André sobre falhas históricas de documentação digital.",
    content:
      "O parecer documenta como omissão de anexos em sistemas corporativos costuma nascer da combinação entre prazos comprimidos e ausência de auditoria independente.",
    originLocationId: "uni_sala_andre",
    linkedCharacterIds: ["andre", "rafael"],
    sourceChapter: 2,
  },
  {
    id: "copia_ausente",
    title: "Cópia do Documento Ausente",
    category: "Operações",
    code: "OPE-07",
    summary: "Referência à cópia operacional mantida fora do índice oficial do ARQUIVO.",
    content:
      "Este documento preenche exatamente a lacuna encontrada por Marina no lote 04. Sua reintegração ao arquivo oficial permite reconstituir a cronologia completa do projeto.",
    originLocationId: "nexora_operacoes",
    linkedCharacterIds: ["eduardo", "helena", "marina"],
    sourceChapter: 3,
  },
];

export const MAIN_MISSIONS: StoryMainMission[] = [
  {
    id: "main_meet_marina",
    chapter: 1,
    title: "Primeiro contato na NEXORA",
    description: "Converse com Marina Duarte na Ala de Projetos e conheça o projeto ARQUIVO.",
    requirementType: "meet",
    targetId: "marina",
  },
  {
    id: "main_find_relatorio",
    chapter: 1,
    title: "O primeiro indício",
    description: "Adicione o Relatório Divergente v1 ao seu inventário de evidências.",
    requirementType: "evidence",
    targetId: "relatorio_divergente",
  },
  {
    id: "main_meet_network",
    chapter: 2,
    title: "Mapear as versões",
    description: "Encontre pelo menos 4 personagens diferentes entre a NEXORA e a Universidade.",
    requirementType: "meet",
    targetCount: 4,
  },
  {
    id: "main_meet_all",
    chapter: 3,
    title: "Círculo completo",
    description: "Conheça todos os 7 personagens oficiais de O ÚLTIMO REGISTRO.",
    requirementType: "meet",
    targetCount: 7,
  },
  {
    id: "main_unlock_secret",
    chapter: 4,
    title: "Confiança e prova",
    description: "Desbloqueie pelo menos 1 segredo combinando confiança ≥ 60 e a evidência correspondente.",
    requirementType: "secret",
    targetCount: 1,
  },
  {
    id: "main_finish_story",
    chapter: 5,
    title: "O Último Registro",
    description: "Defina o desfecho oficial da investigação no painel Investigação & Decisões.",
    requirementType: "ending",
  },
];

export const GAME_ENDINGS: GameEnding[] = [
  {
    id: "auditoria_oficial",
    title: "Final I — Registro Restabelecido",
    subtitle: "Auditoria institucional completa",
    summary:
      "Gabriel entrega o dossiê verificado à diretoria com respaldo técnico e documental. A NEXORA reintegra os documentos ausentes e abre uma auditoria formal sobre o projeto ARQUIVO.",
    tone: "Equilíbrio institucional e preservação integral da história.",
  },
  {
    id: "publicacao_verificada",
    title: "Final II — Transparência Pública",
    subtitle: "Dossiê verificado em duas fontes",
    summary:
      "Com todas as provas checadas e datas confirmadas, Gabriel autoriza a divulgação da linha do tempo completa junto à apuração independente de Beatriz Almeida.",
    tone: "Compromisso público com a memória verificável.",
  },
  {
    id: "arquivo_preservado",
    title: "Final III — O Silêncio Documentado",
    subtitle: "Preservação cautelosa em andamento",
    summary:
      "Antes de tornar o caso público ou interno, Gabriel preserva uma cópia autenticada ao lado de Marina e do professor André, mantendo o último registro protegido contra novas alterações.",
    tone: "Cautela estratégica e proteção de quem confiou em Gabriel.",
  },
];

export function getLocationById(id: string): GameLocation | null {
  return GAME_LOCATIONS.find((loc) => loc.id === id) || null;
}

export function getEvidenceById(id: string): GameEvidenceItem | null {
  return GAME_EVIDENCES.find((ev) => ev.id === id) || null;
}
