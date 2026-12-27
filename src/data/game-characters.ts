export interface CharacterAppearance {
  hair: string;
  eyes: string;
  clothing: string;
}

export interface CharacterRelationNote {
  targetId: string;
  label: string;
  summary: string;
}

export interface CharacterTrustUnlock {
  threshold: number;
  kind: "dialogue" | "info" | "investigation" | "scene" | "side_mission";
  title: string;
  description: string;
}

export interface CharacterSideMission {
  id: string;
  title: string;
  description: string;
  requiredTrust: number;
  requiredEvidenceId?: string;
}

export interface OfficialCharacterBase {
  id: string;
  name: string;
  age: number;
  profession: string;
  company: string;
  personality: string[];
  appearance: CharacterAppearance;
  biography: string;
  objective: string;
  secret: string;
  relationship: string;
  speakingStyle: string;
  initialTrust: number;
  chapters: number[];
  unlockable: boolean;
}

export interface GameCharacterMeta {
  portraitUrl: string;
  initials: string;
  defaultLocationId: string;
  requiredEvidenceId: string;
  requiredEvidenceTitle: string;
  secretUnlockHint: string;
  personalityDirective: string;
  storyStatusByChapter: Record<number, string>;
  interCharacterRelations: CharacterRelationNote[];
  trustUnlocks: CharacterTrustUnlock[];
  sideMission: CharacterSideMission;
}

export type GameCharacter = OfficialCharacterBase & GameCharacterMeta;

// Canonical character list preserved verbatim from the official specification.
export const CHARACTERS: OfficialCharacterBase[] = [
  {
    id: "marina",
    name: "Marina Duarte",
    age: 27,
    profession: "Coordenadora de projetos",
    company: "NEXORA",
    personality: ["inteligente", "organizada", "observadora", "reservada"],
    appearance: {
      hair: "Castanho escuro, comprimento médio",
      eyes: "Castanhos",
      clothing: "Roupas profissionais discretas",
    },
    biography: "Trabalha há quatro anos na NEXORA e participou da organização do projeto ARQUIVO.",
    objective: "Descobrir por que os registros desapareceram.",
    secret: "Encontrou uma versão antiga de um relatório divergente.",
    relationship: "Primeira pessoa a apresentar o projeto a Gabriel.",
    speakingStyle: "Profissional, cuidadosa e objetiva",
    initialTrust: 35,
    chapters: [1, 2, 3, 4, 5],
    unlockable: true,
  },
  {
    id: "rafael",
    name: "Rafael Mendes",
    age: 30,
    profession: "Engenheiro de software",
    company: "NEXORA",
    personality: ["analítico", "reservado", "detalhista", "desconfiado"],
    appearance: {
      hair: "Preto curto",
      eyes: "Castanhos",
      clothing: "Camisa casual e óculos",
    },
    biography: "Participou da construção da estrutura técnica do ARQUIVO.",
    objective: "Descobrir a origem das inconsistências.",
    secret: "Percebeu problemas em uma versão anterior do sistema.",
    relationship: "Possível aliado técnico de Gabriel.",
    speakingStyle: "Técnico, preciso e cauteloso",
    initialTrust: 25,
    chapters: [2, 3, 4, 5],
    unlockable: true,
  },
  {
    id: "helena",
    name: "Helena Costa",
    age: 42,
    profession: "Diretora administrativa",
    company: "NEXORA",
    personality: ["firme", "estratégica", "exigente", "diplomática"],
    appearance: {
      hair: "Castanho curto",
      eyes: "Castanhos",
      clothing: "Roupas sociais elegantes",
    },
    biography: "Supervisiona os departamentos da NEXORA.",
    objective: "Preservar a estabilidade da empresa.",
    secret: "Recebeu relatórios diferentes sobre o incidente.",
    relationship: "Figura de autoridade na investigação.",
    speakingStyle: "Formal, estratégica e direta",
    initialTrust: 20,
    chapters: [2, 3, 5],
    unlockable: true,
  },
  {
    id: "lucas",
    name: "Lucas Ferreira",
    age: 23,
    profession: "Estudante de sistemas de informação",
    company: "Universidade",
    personality: ["comunicativo", "curioso", "criativo", "espontâneo"],
    appearance: {
      hair: "Escuro e cacheado",
      eyes: "Castanhos",
      clothing: "Roupas casuais e mochila",
    },
    biography: "Conhece Gabriel durante a investigação na universidade.",
    objective: "Contribuir com a investigação e ganhar experiência.",
    secret: "Encontrou uma publicação antiga sobre o projeto.",
    relationship: "Amigo e parceiro de investigação.",
    speakingStyle: "Informal, curioso e descontraído",
    initialTrust: 45,
    chapters: [2, 3, 4, 5],
    unlockable: true,
  },
  {
    id: "beatriz",
    name: "Beatriz Almeida",
    age: 26,
    profession: "Jornalista",
    company: "Independente",
    personality: ["investigativa", "independente", "persistente"],
    appearance: {
      hair: "Cacheado, longo e preto",
      eyes: "Castanhos",
      clothing: "Casual elegante",
    },
    biography: "Acompanha acontecimentos envolvendo empresas de tecnologia.",
    objective: "Produzir uma reportagem baseada em informações verificadas.",
    secret: "Recebeu uma informação anônima sobre o projeto.",
    relationship: "Contato externo de Gabriel.",
    speakingStyle: "Questionadora e investigativa",
    initialTrust: 30,
    chapters: [3, 4, 5],
    unlockable: true,
  },
  {
    id: "andre",
    name: "André Carvalho",
    age: 51,
    profession: "Professor universitário",
    company: "Universidade",
    personality: ["paciente", "inteligente", "crítico", "experiente"],
    appearance: {
      hair: "Grisalho",
      eyes: "Castanhos",
      clothing: "Roupas discretas, barba curta e óculos",
    },
    biography: "Especialista em documentação tecnológica e sistemas de informação.",
    objective: "Ajudar Gabriel a interpretar as evidências.",
    secret: "Conhece um antigo projeto documental semelhante.",
    relationship: "Mentor intelectual.",
    speakingStyle: "Didático, reflexivo e paciente",
    initialTrust: 55,
    chapters: [2, 3, 4, 5],
    unlockable: true,
  },
  {
    id: "eduardo",
    name: "Eduardo Nascimento",
    age: 35,
    profession: "Gerente de operações",
    company: "NEXORA",
    personality: ["competitivo", "estratégico", "reservado", "ambicioso"],
    appearance: {
      hair: "Preto alinhado",
      eyes: "Castanhos",
      clothing: "Terno escuro",
    },
    biography: "Supervisionou operações relacionadas ao projeto ARQUIVO.",
    objective: "Manter o projeto funcionando.",
    secret: "Possui uma cópia de um documento ausente do arquivo oficial.",
    relationship: "Relação de tensão narrativa com Gabriel.",
    speakingStyle: "Objetivo, formal e reservado",
    initialTrust: 15,
    chapters: [3, 4, 5],
    unlockable: true,
  },
];

const CHARACTER_PORTRAITS: Record<string, string> = {
  marina: new URL("../assets/images/char_marina_duarte_1798386544411.jpg", import.meta.url).href,
  rafael: new URL("../assets/images/char_rafael_mendes_1798386545489.jpg", import.meta.url).href,
  helena: new URL("../assets/images/char_helena_costa_1798386544342.jpg", import.meta.url).href,
  lucas: new URL("../assets/images/char_lucas_ferreira_1798386546415.jpg", import.meta.url).href,
  beatriz: new URL("../assets/images/char_beatriz_almeida_1798386546210.jpg", import.meta.url).href,
  andre: new URL("../assets/images/char_andre_carvalho_1798386547422.jpg", import.meta.url).href,
  eduardo: new URL("../assets/images/char_eduardo_nascimento_1798386560002.jpg", import.meta.url).href,
};

export const CHARACTER_META: Record<string, GameCharacterMeta> = {
  marina: {
    portraitUrl: CHARACTER_PORTRAITS.marina,
    initials: "MD",
    defaultLocationId: "nexora_projetos",
    requiredEvidenceId: "relatorio_divergente",
    requiredEvidenceTitle: "Relatório Divergente v1",
    secretUnlockHint: "Alcance confiança 60 ou superior e apresente o Relatório Divergente v1.",
    personalityDirective: "Organizada, cautelosa e precisa com datas e protocolos.",
    storyStatusByChapter: {
      1: "Conduzindo o briefing inicial do projeto ARQUIVO com Gabriel.",
      2: "Revisando cronogramas após a primeira divergência de registros.",
      3: "Comparando protocolos internos sob pressão da diretoria.",
      4: "Aguardando confirmação técnica antes de formalizar a denúncia.",
      5: "Pronta para decidir se assina o registro oficial junto a Gabriel.",
    },
    interCharacterRelations: [
      { targetId: "rafael", label: "Colega técnico", summary: "Confia na análise de Rafael, mas evita envolvê-lo sem provas." },
      { targetId: "helena", label: "Reporta diretamente", summary: "Responde à diretoria administrativa e teme uma resposta precipitada." },
      { targetId: "eduardo", label: "Atrito operacional", summary: "Discorda da pressa de Eduardo em encerrar o incidente." },
    ],
    trustUnlocks: [
      { threshold: 45, kind: "dialogue", title: "Contexto dos protocolos", description: "Detalha a ordem exata em que os lotes do ARQUIVO foram arquivados." },
      { threshold: 60, kind: "info", title: "Relatório antigo retido", description: "Com a evidência certa, admite ter guardado a versão divergente." },
      { threshold: 75, kind: "side_mission", title: "Auditoria silenciosa", description: "Desbloqueia o pedido de conferência do lote 04 fora do horário de pico." },
    ],
    sideMission: {
      id: "side_marina_lote04",
      title: "Conferência do Lote 04",
      description: "Reúna o Relatório Divergente v1 e confirme as datas de revisão com Marina Duarte.",
      requiredTrust: 55,
      requiredEvidenceId: "relatorio_divergente",
    },
  },
  rafael: {
    portraitUrl: CHARACTER_PORTRAITS.rafael,
    initials: "RM",
    defaultLocationId: "nexora_engenharia",
    requiredEvidenceId: "log_inconsistencia",
    requiredEvidenceTitle: "Log de Consistência Técnica",
    secretUnlockHint: "Alcance confiança 60 ou superior e apresente o Log de Consistência Técnica.",
    personalityDirective: "Raciocínio técnico, focado em logs, hashes, arquitetura e verificação.",
    storyStatusByChapter: {
      1: "Ainda não encontrado — alocado no andar de Engenharia da NEXORA.",
      2: "Investigando diferenças nos registros de replicação do ARQUIVO.",
      3: "Rastreando alterações antigas no histórico de arquitetura.",
      4: "Testando integridade das cópias paralelas com base nos logs.",
      5: "Decidindo se libera o laudo técnico completo para a auditoria.",
    },
    interCharacterRelations: [
      { targetId: "marina", label: "Parceria cautelosa", summary: "Respeita o rigor de Marina, mas questiona decisões administrativas." },
      { targetId: "eduardo", label: "Desconfiança técnica", summary: "Acredita que operações forçou uma atualização sem janela de testes." },
      { targetId: "andre", label: "Ex-aluno", summary: "Lembra das aulas de André sobre integridade documental." },
    ],
    trustUnlocks: [
      { threshold: 40, kind: "dialogue", title: "Arquitetura do ARQUIVO", description: "Explica como a camada de auditoria deveria impedir exclusões." },
      { threshold: 60, kind: "investigation", title: "Falha na versão anterior", description: "Com o log técnico em mãos, revela o problema encontrado antes do incidente." },
      { threshold: 75, kind: "side_mission", title: "Espelho de integridade", description: "Libera o cruzamento do hash original com a cópia universitária." },
    ],
    sideMission: {
      id: "side_rafael_hash",
      title: "Verificação de Hash",
      description: "Compare o Log de Consistência Técnica junto a Rafael para rastrear a origem da alteração.",
      requiredTrust: 50,
      requiredEvidenceId: "log_inconsistencia",
    },
  },
  helena: {
    portraitUrl: CHARACTER_PORTRAITS.helena,
    initials: "HC",
    defaultLocationId: "nexora_diretoria",
    requiredEvidenceId: "memorando_duplicado",
    requiredEvidenceTitle: "Memorando Executivo Duplicado",
    secretUnlockHint: "Alcance confiança 60 ou superior e apresente o Memorando Executivo Duplicado.",
    personalityDirective: "Postura administrativa, firme, estratégica e diplomática.",
    storyStatusByChapter: {
      1: "Ainda não encontrada — em reuniões executivas na diretoria.",
      2: "Acompanhando de perto o impacto institucional do caso.",
      3: "Equilibrando versões contraditórias recebidas dos setores.",
      4: "Mantendo posição reservada enquanto aguarda provas formais.",
      5: "Definindo o posicionamento oficial da NEXORA perante o conselho.",
    },
    interCharacterRelations: [
      { targetId: "marina", label: "Supervisão direta", summary: "Considera Marina confiável, porém excessivamente cautelosa." },
      { targetId: "eduardo", label: "Cobrança por resultados", summary: "Depende da continuidade operacional conduzida por Eduardo." },
      { targetId: "beatriz", label: "Tensão institucional", summary: "Prefere resolver internamente antes que vire pauta de imprensa." },
    ],
    trustUnlocks: [
      { threshold: 40, kind: "dialogue", title: "Critério de estabilidade", description: "Explica por que exige documentação assinada antes de agir." },
      { threshold: 60, kind: "info", title: "Dois relatórios opostos", description: "Com o memorando duplicado, confirma que recebeu versões incompatíveis." },
      { threshold: 75, kind: "scene", title: "Autorização de auditoria", description: "Habilita acesso diplomático ao protocolo da diretoria no capítulo final." },
    ],
    sideMission: {
      id: "side_helena_protocolo",
      title: "Dossiê para o Conselho",
      description: "Apresente o Memorando Executivo Duplicado para provar a divergência à diretoria.",
      requiredTrust: 55,
      requiredEvidenceId: "memorando_duplicado",
    },
  },
  lucas: {
    portraitUrl: CHARACTER_PORTRAITS.lucas,
    initials: "LF",
    defaultLocationId: "uni_biblioteca",
    requiredEvidenceId: "publicacao_antiga",
    requiredEvidenceTitle: "Publicação Arquivada (2025)",
    secretUnlockHint: "Alcance confiança 60 ou superior e apresente a Publicação Arquivada (2025).",
    personalityDirective: "Curioso, espontâneo, criativo e comunicativo.",
    storyStatusByChapter: {
      1: "Ainda não encontrado — estuda Sistemas de Informação na universidade.",
      2: "Ajudando Gabriel a vasculhar acervos digitais antigos.",
      3: "Mapeando referências públicas esquecidas sobre o projeto.",
      4: "Organizando uma linha do tempo criativa com as descobertas.",
      5: "Pronto para preservar o registro público da investigação.",
    },
    interCharacterRelations: [
      { targetId: "andre", label: "Aluno dedicado", summary: "Procura André sempre que precisa validar uma pista antiga." },
      { targetId: "beatriz", label: "Admiração investigativa", summary: "Gosta do ritmo direto de Beatriz na checagem de fontes." },
    ],
    trustUnlocks: [
      { threshold: 55, kind: "investigation", title: "Cache universitário", description: "Compartilha atalhos usados para recuperar páginas retiradas do ar." },
      { threshold: 60, kind: "info", title: "Publicação antiga", description: "Com a publicação arquivada, revela como encontrou a menção original." },
      { threshold: 75, kind: "side_mission", title: "Linha do tempo pública", description: "Ajuda Gabriel a consolidar a cronologia de 2025 a 2029." },
    ],
    sideMission: {
      id: "side_lucas_cache",
      title: "Rastro de 2025",
      description: "Resgate a Publicação Arquivada (2025) na Biblioteca Central e analise com Lucas.",
      requiredTrust: 55,
      requiredEvidenceId: "publicacao_antiga",
    },
  },
  beatriz: {
    portraitUrl: CHARACTER_PORTRAITS.beatriz,
    initials: "BA",
    defaultLocationId: "praca_cafe",
    requiredEvidenceId: "dossie_anonimo",
    requiredEvidenceTitle: "Envelope Anônimo",
    secretUnlockHint: "Alcance confiança 60 ou superior e apresente o Envelope Anônimo.",
    personalityDirective: "Questiona premissas, exige dupla confirmação e protege fontes.",
    storyStatusByChapter: {
      1: "Ainda não encontrada — acompanha movimentações externas da NEXORA.",
      2: "Ainda não encontrada — apurando pautas sobre empresas de tecnologia.",
      3: "Checando pistas sobre o projeto ARQUIVO em Nova Esperança.",
      4: "Cruzando informações anônimas com documentos oficiais.",
      5: "Decidindo o momento ético e seguro para publicar a apuração.",
    },
    interCharacterRelations: [
      { targetId: "helena", label: "Alvo de apuração", summary: "Sabe que Helena responde por versões institucionais cuidadosamente editadas." },
      { targetId: "eduardo", label: "Fonte evasiva", summary: "Tentou contatar Eduardo para direito de resposta sem sucesso." },
      { targetId: "lucas", label: "Contato universitário", summary: "Valoriza a agilidade de Lucas, mas checa tudo duas vezes." },
    ],
    trustUnlocks: [
      { threshold: 45, kind: "dialogue", title: "Método de checagem", description: "Compartilha critérios usados para diferenciar boato de prova." },
      { threshold: 60, kind: "info", title: "Pista anônima", description: "Com o envelope em pauta, revela que também recebeu um alerta sem assinatura." },
      { threshold: 75, kind: "scene", title: "Coautoria do dossiê", description: "Oferece apoio editorial para tornar o desfecho verificável." },
    ],
    sideMission: {
      id: "side_beatriz_checagem",
      title: "Confirmação em Duas Fontes",
      description: "Verifique o Envelope Anônimo junto a Beatriz antes de decidir pela divulgação.",
      requiredTrust: 55,
      requiredEvidenceId: "dossie_anonimo",
    },
  },
  andre: {
    portraitUrl: CHARACTER_PORTRAITS.andre,
    initials: "AC",
    defaultLocationId: "uni_sala_andre",
    requiredEvidenceId: "parecer_memoria04",
    requiredEvidenceTitle: "Parecer do Projeto Memória-04",
    secretUnlockHint: "Alcance confiança 60 ou superior e apresente o Parecer do Projeto Memória-04.",
    personalityDirective: "Mentor paciente, didático, crítico e reflexivo.",
    storyStatusByChapter: {
      1: "Ainda não encontrado — leciona na Universidade de Nova Esperança.",
      2: "Disponível para ajudar Gabriel a ler a estrutura dos documentos.",
      3: "Comparando o ARQUIVO com precedentes históricos de preservação digital.",
      4: "Revisando inconsistências metodológicas com calma analítica.",
      5: "Acompanhando a conclusão ética da investigação de Gabriel.",
    },
    interCharacterRelations: [
      { targetId: "lucas", label: "Orientador", summary: "Incentiva a curiosidade de Lucas, ensinando rigor documental." },
      { targetId: "rafael", label: "Antigo professor", summary: "Reconhece o rigor técnico de Rafael desde a graduação." },
    ],
    trustUnlocks: [
      { threshold: 60, kind: "info", title: "Precedente documental", description: "Com o parecer em mãos, conta sobre o projeto semelhante arquivado anos atrás." },
      { threshold: 70, kind: "investigation", title: "Leitura de metadados", description: "Ajuda a interpretar o padrão de numeração nos relatórios da NEXORA." },
      { threshold: 80, kind: "scene", title: "Carta de orientação", description: "Oferece uma reflexão decisiva para o encerramento do Capítulo 5." },
    ],
    sideMission: {
      id: "side_andre_memoria",
      title: "Ecos do Memória-04",
      description: "Traga o Parecer do Projeto Memória-04 para André contextualizar o padrão histórico.",
      requiredTrust: 60,
      requiredEvidenceId: "parecer_memoria04",
    },
  },
  eduardo: {
    portraitUrl: CHARACTER_PORTRAITS.eduardo,
    initials: "EN",
    defaultLocationId: "nexora_operacoes",
    requiredEvidenceId: "copia_ausente",
    requiredEvidenceTitle: "Cópia do Documento Ausente",
    secretUnlockHint: "Alcance confiança 60 ou superior e apresente a Cópia do Documento Ausente.",
    personalityDirective: "Estratégico, competitivo, reservado e objetivo.",
    storyStatusByChapter: {
      1: "Ainda não encontrado — supervisiona o núcleo operacional do ARQUIVO.",
      2: "Ainda não encontrado — focado nas metas de continuidade da NEXORA.",
      3: "Monitorando as perguntas feitas por Gabriel nos corredores internos.",
      4: "Negociando o acesso ao que restou fora do arquivo oficial.",
      5: "Enfrentando o peso da própria escolha diante do conselho.",
    },
    interCharacterRelations: [
      { targetId: "helena", label: "Alinhamento executivo", summary: "Protege a operação para manter respaldo junto a Helena." },
      { targetId: "marina", label: "Tensão de projeto", summary: "Considera que a postura reservada de Marina atrasa decisões." },
      { targetId: "rafael", label: "Conflito de prioridade", summary: "Cobra velocidade enquanto Rafael exige garantia técnica." },
    ],
    trustUnlocks: [
      { threshold: 35, kind: "dialogue", title: "Pressão operacional", description: "Explica os prazos externos que recaíram sobre o projeto ARQUIVO." },
      { threshold: 60, kind: "info", title: "Cópia guardada", description: "Com a evidência em mãos, admite ter mantido uma cópia fora do arquivo oficial." },
      { threshold: 75, kind: "scene", title: "Acordo de preservação", description: "Aceita registrar oficialmente o histórico completo no Capítulo 5." },
    ],
    sideMission: {
      id: "side_eduardo_copia",
      title: "Termo de Operações",
      description: "Confronte ou convença Eduardo com a Cópia do Documento Ausente e negocie sua entrega.",
      requiredTrust: 55,
      requiredEvidenceId: "copia_ausente",
    },
  },
};

export const FULL_CHARACTERS: GameCharacter[] = CHARACTERS.map((char) => ({
  ...char,
  ...CHARACTER_META[char.id],
}));

export function getFullCharacterById(id: string): GameCharacter | null {
  return FULL_CHARACTERS.find((c) => c.id === id) || null;
}
