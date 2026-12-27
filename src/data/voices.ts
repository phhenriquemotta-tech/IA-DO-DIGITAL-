export type VoiceCategory = "masculina" | "feminina" | "personagem" | "estilo";
export type PersonaFx =
  | "none"
  | "cinema-boom"
  | "dark-drone"
  | "mystic-bell"
  | "sci-fi"
  | "radio-cue"
  | "epic-brass"
  | "cosmic"
  | "festival-beat"
  | "stadium"
  | "zen-chime"
  | "news-ping"
  | "warm-pad";

export interface VoicePersona {
  id: string;
  name: string;
  category: VoiceCategory;
  gender: "male" | "female" | "neutral";
  tag: string;
  description: string;
  sampleLine: string;
  /** Unique real neural voice ID from Google's official 30-voice Gemini TTS studio catalog */
  geminiVoice: string;
  /** Expressive flagship TTS model for characters & iconic acting styles, fast Lite TTS for everyday voices */
  ttsModelMode: "fast" | "expressive";
  /** Acting / prosody direction passed to Gemini TTS speech_metadata */
  voiceStylePrompt: string;
  pitch: number;
  rate: number;
  voiceSlot: number;
  fx: PersonaFx;
  scriptStyle: string;
}

export const VOICE_ACCENTS: Array<{ id: string; label: string; promptHint: string }> = [
  { id: "neutro", label: "Brasil Neutro (Padrão)", promptHint: "Neutral standard Brazilian Portuguese accent" },
  { id: "paulista", label: "Paulista", promptHint: "Natural São Paulo Brazilian accent" },
  { id: "carioca", label: "Carioca", promptHint: "Natural Rio de Janeiro Brazilian accent" },
  { id: "mineiro", label: "Mineiro", promptHint: "Warm Minas Gerais Brazilian accent" },
  { id: "nordestino", label: "Nordestino", promptHint: "Expressive Northeastern Brazilian accent" },
  { id: "sulista", label: "Sulista", promptHint: "Crisp Southern Brazilian accent" },
  { id: "internacional", label: "Internacional", promptHint: "Clean international studio accent" },
];

export const VOICE_EMOTIONS: Array<{ id: string; label: string; promptHint: string }> = [
  { id: "natural", label: "Natural", promptHint: "natural conversational warmth" },
  { id: "empolgada", label: "Empolgada / Energia", promptHint: "enthusiastic, energetic and uplifting emotion" },
  { id: "inspiradora", label: "Inspiradora / Fé", promptHint: "deeply inspiring, hopeful and heartfelt emotion" },
  { id: "seria", label: "Séria / Institucional", promptHint: "serious, credible and authoritative demeanor" },
  { id: "calma", label: "Calma / Acolhedora", promptHint: "calm, gentle and soothing presence" },
  { id: "dramatica", label: "Dramática / Épica", promptHint: "dramatic, intense cinematic storytelling emotion" },
  { id: "alegre", label: "Alegre / Divertida", promptHint: "bright, smiling and cheerful energy" },
];

export const VOICE_CATEGORY_LABELS: Record<"all" | VoiceCategory, string> = {
  all: "Todas (28)",
  masculina: "Masculinas (8)",
  feminina: "Femininas (8)",
  personagem: "Personagens & Infantil (6)",
  estilo: "Estilos de Locução (6)",
};

export const VOICE_PERSONAS: VoicePersona[] = [
  // MASCULINAS (8)
  {
    id: "m-jovem",
    name: "Voz Masculina Jovem",
    category: "masculina",
    gender: "male",
    tag: "Masculina · Jovem",
    description: "Leve, ágil e espontânea para Reels, YouTube e TikTok (Ator neural Puck).",
    sampleLine: "Para tudo! Olha esse truque rápido que quase ninguém usa ainda!",
    geminiVoice: "Puck",
    ttsModelMode: "fast",
    voiceStylePrompt: "Youthful, bright, spontaneous Brazilian male content creator speaking naturally with excitement and modern conversational energy.",
    pitch: 1.08,
    rate: 1.06,
    voiceSlot: 3,
    fx: "none",
    scriptStyle: "Linguagem moderna, direta, conversada e com ganchos rápidos.",
  },
  {
    id: "m-adulta",
    name: "Voz Masculina Adulta",
    category: "masculina",
    gender: "male",
    tag: "Masculina · Adulta",
    description: "Equilibrada, clara e confiável para empresas, cursos e narrações (Ator neural Orus).",
    sampleLine: "Nosso compromisso é entregar qualidade e resultado real para cada projeto.",
    geminiVoice: "Orus",
    ttsModelMode: "fast",
    voiceStylePrompt: "Balanced, clear, poised adult Brazilian male narrator with crisp diction and confident clarity.",
    pitch: 0.9,
    rate: 1.0,
    voiceSlot: 5,
    fx: "none",
    scriptStyle: "Postura profissional, vocabulário preciso, claro e confiante.",
  },
  {
    id: "m-grave",
    name: "Voz Masculina Grave",
    category: "masculina",
    gender: "male",
    tag: "Masculina · Grave",
    description: "Profunda, encorpada e imponente estilo cinema (Ator neural Algenib).",
    sampleLine: "No silêncio da noite... uma nova era digital acaba de começar.",
    geminiVoice: "Algenib",
    ttsModelMode: "fast",
    voiceStylePrompt: "Deep, textured bass male narrator speaking with commanding gravitas and dramatic pauses.",
    pitch: 0.72,
    rate: 0.94,
    voiceSlot: 0,
    fx: "cinema-boom",
    scriptStyle: "Frases curtas, pausas dramáticas com reticências, tom imponente e profundo.",
  },
  {
    id: "m-radio",
    name: "Locutor Publicitário",
    category: "masculina",
    gender: "male",
    tag: "Masculina · Publicitária",
    description: "Clássico locutor comercial rápido, vibrante e persuasivo (Ator neural Sadachbia).",
    sampleLine: "Atenção! Chegou a oportunidade que vai transformar o seu negócio hoje!",
    geminiVoice: "Sadachbia",
    ttsModelMode: "fast",
    voiceStylePrompt: "Upbeat, lively Brazilian commercial announcer with crisp projection, smiling energy, and persuasive rhythm.",
    pitch: 0.92,
    rate: 1.06,
    voiceSlot: 1,
    fx: "radio-cue",
    scriptStyle: "Ritmo ágil, entonação clara, energia comercial e chamada para ação marcante.",
  },
  {
    id: "m-mentor",
    name: "Mentor Calmo",
    category: "masculina",
    gender: "male",
    tag: "Masculina · Serena",
    description: "Maduro, acolhedor e compassado para aulas e podcasts (Ator neural Sadaltager).",
    sampleLine: "Respire fundo... e dê o primeiro passo com clareza e propósito.",
    geminiVoice: "Sadaltager",
    ttsModelMode: "fast",
    voiceStylePrompt: "Warm, wise, knowledgeable male mentor speaking calmly and intimately, reassuring and thoughtful.",
    pitch: 0.84,
    rate: 0.92,
    voiceSlot: 2,
    fx: "warm-pad",
    scriptStyle: "Tom humano, pausado, próximo e inspirador.",
  },
  {
    id: "m-misterio",
    name: "Narrador de Mistério",
    category: "masculina",
    gender: "male",
    tag: "Masculina · Sombria",
    description: "Baixo, sussurrado e tenso para suspense e histórias reais (Ator neural Enceladus).",
    sampleLine: "Ninguém jamais explicou... o que aconteceu depois da meia-noite.",
    geminiVoice: "Enceladus",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Breathy, hushed, eerie male mystery storyteller speaking softly with suspense and measured pauses.",
    pitch: 0.68,
    rate: 0.88,
    voiceSlot: 4,
    fx: "dark-drone",
    scriptStyle: "Atmosfera intrigante, suspense crescente e frases marcantes.",
  },
  {
    id: "m-profissional",
    name: "Voz Profissional de Locução",
    category: "masculina",
    gender: "male",
    tag: "Masculina · Estúdio",
    description: "Dicção de estúdio padrão ouro para VSLs e treinamentos (Ator neural Rasalgethi).",
    sampleLine: "Bem-vindo à apresentação oficial. Veja na prática como tudo funciona.",
    geminiVoice: "Rasalgethi",
    ttsModelMode: "fast",
    voiceStylePrompt: "Crisp, articulate professional voiceover talent with neutral studio resonance and steady authoritative rhythm.",
    pitch: 0.88,
    rate: 0.98,
    voiceSlot: 6,
    fx: "none",
    scriptStyle: "Fluidez de estúdio, clareza absoluta em apresentações e vídeos comerciais.",
  },
  {
    id: "m-animada",
    name: "Voz Animada / Entretenimento",
    category: "masculina",
    gender: "male",
    tag: "Masculina · Animada",
    description: "Expressiva, alegre e dinâmica para desenhos e YouTube (Ator neural Autonoe).",
    sampleLine: "E aí, pessoal! Bora descobrir o que tem de mais incrível nesse vídeo!",
    geminiVoice: "Autonoe",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Animated, playful, lively male entertainment narrator with dynamic inflection and joyful momentum.",
    pitch: 1.06,
    rate: 1.05,
    voiceSlot: 7,
    fx: "none",
    scriptStyle: "Entonação viva, ganchos divertidos e ritmo cativante.",
  },

  // FEMININAS (8)
  {
    id: "f-jovem",
    name: "Voz Feminina Jovem",
    category: "feminina",
    gender: "female",
    tag: "Feminina · Jovem",
    description: "Alegre, moderna e vibrante para Reels, TikTok e lançamentos (Atriz neural Laomedeia).",
    sampleLine: "Você não vai acreditar no resultado incrível que acabou de sair!",
    geminiVoice: "Laomedeia",
    ttsModelMode: "fast",
    voiceStylePrompt: "High-energy, bright, young female creator bursting with genuine enthusiasm and snappy modern rhythm.",
    pitch: 1.18,
    rate: 1.06,
    voiceSlot: 4,
    fx: "radio-cue",
    scriptStyle: "Energia alta, ganchos rápidos e entusiasmo genuíno.",
  },
  {
    id: "f-adulta",
    name: "Voz Feminina Adulta",
    category: "feminina",
    gender: "female",
    tag: "Feminina · Adulta",
    description: "Natural, clara e segura para vídeos institucionais e YouTube (Atriz neural Aoede).",
    sampleLine: "Oi! Hoje eu vou te mostrar um jeito simples de transformar suas ideias!",
    geminiVoice: "Aoede",
    ttsModelMode: "fast",
    voiceStylePrompt: "Authentic, warm, poised adult Brazilian female presenter speaking naturally with clarity.",
    pitch: 1.04,
    rate: 1.0,
    voiceSlot: 0,
    fx: "none",
    scriptStyle: "Conversa calorosa, natural e envolvente.",
  },
  {
    id: "f-suave",
    name: "Voz Feminina Suave",
    category: "feminina",
    gender: "female",
    tag: "Feminina · Suave",
    description: "Doce, delicada e acolhedora para mensagens e storytelling (Atriz neural Sulafat).",
    sampleLine: "Cada detalhe foi pensado com carinho especial para tocar quem ouve.",
    geminiVoice: "Sulafat",
    ttsModelMode: "fast",
    voiceStylePrompt: "Warm, tender, soft-spoken female voice with gentle emotional warmth and soothing cadence.",
    pitch: 1.1,
    rate: 0.92,
    voiceSlot: 1,
    fx: "warm-pad",
    scriptStyle: "Tom doce, gentil, afetuoso e pausado.",
  },
  {
    id: "f-executiva",
    name: "Executiva Elegante",
    category: "feminina",
    gender: "female",
    tag: "Feminina · Séria",
    description: "Articulada, firme e sofisticada para marcas premium (Atriz neural Kore).",
    sampleLine: "Inovação e elegância caminham juntas quando a estratégia é precisa.",
    geminiVoice: "Kore",
    ttsModelMode: "fast",
    voiceStylePrompt: "Firm, sophisticated, poised female brand executive with refined articulation and calm leadership.",
    pitch: 1.0,
    rate: 0.98,
    voiceSlot: 2,
    fx: "none",
    scriptStyle: "Elegância editorial, firmeza suave e ritmo impecável.",
  },
  {
    id: "f-documental",
    name: "Voz Documental Feminina",
    category: "feminina",
    gender: "female",
    tag: "Feminina · Documental",
    description: "Madura, rica e cadenciada para documentários e cursos (Atriz neural Gacrux).",
    sampleLine: "Por trás de cada grande mudança existe uma ideia que ousou nascer.",
    geminiVoice: "Gacrux",
    ttsModelMode: "fast",
    voiceStylePrompt: "Mature, resonant, expressive female documentary narrator with cinematic pacing and intellectual poise.",
    pitch: 0.92,
    rate: 0.94,
    voiceSlot: 3,
    fx: "cinema-boom",
    scriptStyle: "Narrativa envolvente, ritmo cinematográfico e clareza jornalística.",
  },
  {
    id: "f-zen",
    name: "Guia Serena & Zen",
    category: "feminina",
    gender: "female",
    tag: "Feminina · Relaxante",
    description: "Macia, calma e contemplativa para meditação e devocionais (Atriz neural Vindemiatrix).",
    sampleLine: "Solte os ombros... ouça a calma... e permita-se desacelerar agora.",
    geminiVoice: "Vindemiatrix",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Serene, gentle meditation guide speaking very softly and slowly with peaceful breathing spaces.",
    pitch: 1.02,
    rate: 0.86,
    voiceSlot: 5,
    fx: "zen-chime",
    scriptStyle: "Frases tranquilas, pausas respiratórias e serenidade absoluta.",
  },
  {
    id: "f-publicitaria",
    name: "Locutora Publicitária",
    category: "feminina",
    gender: "female",
    tag: "Feminina · Publicitária",
    description: "Convincente, cristalina e alegre para comerciais e ofertas (Atriz neural Callirrhoe).",
    sampleLine: "Aproveite condições exclusivas e transforme sua rotina hoje mesmo!",
    geminiVoice: "Callirrhoe",
    ttsModelMode: "fast",
    voiceStylePrompt: "Bright, crisp, persuasive Brazilian female commercial voiceover artist with smiling energy.",
    pitch: 1.08,
    rate: 1.04,
    voiceSlot: 6,
    fx: "radio-cue",
    scriptStyle: "Clareza comercial, sorriso na voz e chamada objetiva.",
  },
  {
    id: "f-acolhedora-gospel",
    name: "Narradora Inspiradora & Gospel",
    category: "feminina",
    gender: "female",
    tag: "Feminina · Fé / Mensagens",
    description: "Emocionante, sincera e acolhedora para mensagens e reflexões (Atriz neural Zephyr).",
    sampleLine: "Creia no propósito que foi colocado em suas mãos. O tempo certo chegou.",
    geminiVoice: "Zephyr",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Warm, heartfelt, inspiring female storyteller speaking with deep sincerity, gentle hope and emotional resonance.",
    pitch: 1.04,
    rate: 0.94,
    voiceSlot: 7,
    fx: "warm-pad",
    scriptStyle: "Mensagem edificante, sincera e tocante.",
  },

  // PERSONAGENS & INFANTIL SINTÉTICA (6)
  {
    id: "p-infantil",
    name: "Voz Infantil Sintética Apropriada",
    category: "personagem",
    gender: "neutral",
    tag: "Infantil · Educativa",
    description: "Personagem infantil lúdica e alegre para histórias e conteúdo infantil (Leda).",
    sampleLine: "Oi amiguinhos! Vamos juntos aprender uma história super divertida hoje?",
    geminiVoice: "Leda",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Playful, cheerful, child-friendly synthetic cartoon storytelling character speaking clearly with bright innocent wonder.",
    pitch: 1.28,
    rate: 1.02,
    voiceSlot: 4,
    fx: "cosmic",
    scriptStyle: "Linguagem simples, lúdica, educativa e carinhosa para crianças.",
  },
  {
    id: "p-heroi",
    name: "Herói Épico",
    category: "personagem",
    gender: "male",
    tag: "Personagem · Épico",
    description: "Corajoso, firme e grandioso com acorde heroico (Ator neural Alnilam).",
    sampleLine: "Mesmo diante da tempestade, nós nunca recuamos diante do nosso destino!",
    geminiVoice: "Alnilam",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Bold, heroic epic protagonist speaking with fierce courage and inspiring passion.",
    pitch: 0.82,
    rate: 0.98,
    voiceSlot: 0,
    fx: "epic-brass",
    scriptStyle: "Discurso corajoso, frases memoráveis e intensidade heroica.",
  },
  {
    id: "p-mago",
    name: "Mago Ancião",
    category: "personagem",
    gender: "male",
    tag: "Personagem · Fantasia",
    description: "Sábio, antigo e solene com sino místico (Ator neural Charon).",
    sampleLine: "O verdadeiro poder... revela-se apenas àqueles que ousam enxergar além.",
    geminiVoice: "Charon",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Ancient, solemn, mystical fantasy wizard speaking slowly with deep wise resonance.",
    pitch: 0.68,
    rate: 0.84,
    voiceSlot: 1,
    fx: "mystic-bell",
    scriptStyle: "Vocabulário poético, tom solene, pausado e misterioso.",
  },
  {
    id: "p-vilao",
    name: "Vilão Sombrio",
    category: "personagem",
    gender: "male",
    tag: "Personagem · Teatro",
    description: "Frio, irônico e ameaçador com drone grave (Ator neural Umbriel).",
    sampleLine: "Vocês acreditam que estão no controle... mas o jogo apenas começou.",
    geminiVoice: "Umbriel",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Cold, calculating theatrical villain speaking smoothly with chilling calm.",
    pitch: 0.66,
    rate: 0.88,
    voiceSlot: 2,
    fx: "dark-drone",
    scriptStyle: "Ironia sutil, pausas calculadas e dramaticidade intensa.",
  },
  {
    id: "p-robo",
    name: "Robô Cibernético",
    category: "personagem",
    gender: "neutral",
    tag: "Personagem · Sci-Fi",
    description: "Cadência precisa, neutra e futurista com pulso sci-fi (Ator neural Schedar).",
    sampleLine: "Sistemas neurais calibrados. Transmissão digital autorizada.",
    geminiVoice: "Schedar",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Precise futuristic android with clean metronomic pacing and synthetic clarity.",
    pitch: 0.86,
    rate: 1.0,
    voiceSlot: 3,
    fx: "sci-fi",
    scriptStyle: "Estilo direto, tecnológico, cadência exata.",
  },
  {
    id: "p-ia-neural",
    name: "IA Neural Futurista",
    category: "personagem",
    gender: "female",
    tag: "Personagem · Assistente",
    description: "Cristalina, elegante e precisa como assistente sci-fi (Atriz neural Erinome).",
    sampleLine: "Análise concluída. Todos os parâmetros estão prontos para você.",
    geminiVoice: "Erinome",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Crystal-clear, calm futuristic AI assistant speaking with serene polish.",
    pitch: 1.04,
    rate: 1.0,
    voiceSlot: 5,
    fx: "sci-fi",
    scriptStyle: "Clareza absoluta, elegância tecnológica e frases curtas.",
  },

  // ESTILOS DE LOCUÇÃO (6)
  {
    id: "e-trailer",
    name: "Voz Documental & Trailer",
    category: "estilo",
    gender: "male",
    tag: "Estilo · Cinema / Documental",
    description: "Super dramática e grandiosa estilo cinema e documentário (Ator neural Algieba).",
    sampleLine: "Em um mundo em transformação... uma única ideia muda tudo.",
    geminiVoice: "Algieba",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Iconic documentary and movie trailer baritone building dramatic tension with cinematic pauses.",
    pitch: 0.68,
    rate: 0.9,
    voiceSlot: 0,
    fx: "cinema-boom",
    scriptStyle: "Abertura grandiosa em três atos, frases curtas com pausas de impacto.",
  },
  {
    id: "e-jornal",
    name: "Voz Séria / Jornalismo",
    category: "estilo",
    gender: "male",
    tag: "Estilo · Séria",
    description: "Séria, confiável e formal para notícias e comunicados oficiais (Ator neural Iapetus).",
    sampleLine: "Boa noite. Nossa edição especial mostra o avanço da inteligência digital.",
    geminiVoice: "Iapetus",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Authoritative primetime news anchor delivering an urgent broadcast with impeccable clarity and seriousness.",
    pitch: 0.88,
    rate: 1.02,
    voiceSlot: 1,
    fx: "news-ping",
    scriptStyle: "Objetividade jornalística, ritmo firme e credibilidade.",
  },
  {
    id: "e-podcaster",
    name: "Podcaster Conversacional",
    category: "estilo",
    gender: "male",
    tag: "Estilo · Podcast",
    description: "Carismática, solta e envolvente como grandes podcasts (Ator neural Achird).",
    sampleLine: "Para pra pensar nisso comigo: essa ferramenta muda o jogo inteiro!",
    geminiVoice: "Achird",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Charismatic, relaxed Brazilian podcast host chatting right into the mic with warm emphasis.",
    pitch: 0.98,
    rate: 1.06,
    voiceSlot: 2,
    fx: "none",
    scriptStyle: "Tom espontâneo, perguntas retóricas e conexão real com o ouvinte.",
  },
  {
    id: "e-palestrante",
    name: "Palestrante Motivacional",
    category: "estilo",
    gender: "female",
    tag: "Estilo · Palco",
    description: "Forte, inspiradora e elétrica para grandes plateias (Atriz neural Pulcherrima).",
    sampleLine: "Não espere o momento perfeito. O momento perfeito é agora!",
    geminiVoice: "Pulcherrima",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Passionate, electrifying female motivational keynote speaker addressing a packed arena.",
    pitch: 1.06,
    rate: 1.04,
    voiceSlot: 3,
    fx: "epic-brass",
    scriptStyle: "Clímax emocional, repetição enfática e energia de palco.",
  },
  {
    id: "e-dj",
    name: "Locutor de Evento & DJ",
    category: "estilo",
    gender: "male",
    tag: "Estilo · Energia",
    description: "Explosiva, animada e vibrante para chamadas e eventos (Zubenelgenubi).",
    sampleLine: "Aumenta o som que a energia acabou de subir no máximo!",
    geminiVoice: "Zubenelgenubi",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Explosive, hyped event MC pumping up thousands of fans with punchy rhythm.",
    pitch: 1.08,
    rate: 1.12,
    voiceSlot: 4,
    fx: "festival-beat",
    scriptStyle: "Frases explosivas, curtas e rítmicas.",
  },
  {
    id: "e-esporte",
    name: "Narrador Esportivo",
    category: "estilo",
    gender: "male",
    tag: "Estilo · Ação / Live",
    description: "Intensa, vibrante e empolgante estilo lance decisivo (Ator neural Fenrir).",
    sampleLine: "Acelera pela direita, prepara o chute e vai pro tudo ou nada!",
    geminiVoice: "Fenrir",
    ttsModelMode: "expressive",
    voiceStylePrompt: "Thrilling, fast Brazilian live sports commentator building explosive excitement.",
    pitch: 1.12,
    rate: 1.16,
    voiceSlot: 5,
    fx: "stadium",
    scriptStyle: "Aceleração progressiva, verbos de ação e clímax vibrante.",
  },
];

const FEMALE_NAME_HINTS =
  /\b(luciana|maria|francisca|raquel|vitoria|camila|fernanda|helena|leticia|ana|paula|clara|isabela|julia|beatriz|sofia|carla|heloisa|samantha|victoria|karen|zira|monica|paulina|sabina|elsa|susan|hazel|thalita|brenda|giovanna|leila|manuela|yara|female|mulher|feminina)\b/i;
const MALE_NAME_HINTS =
  /\b(antonio|daniel|ricardo|felipe|lucas|gabriel|carlos|joao|marcos|rafael|jorge|diego|pedro|david|mark|george|james|alex|thomas|donato|fabio|humberto|julio|nicolau|valerio|male|homem|masculina)\b/i;
const NATURAL_VOICE_HINTS =
  /\b(natural|neural|online|premium|enhanced|google|microsoft|samantha|luciana|francisca|antonio|thalita|brenda|donato|fabio|giovanna|humberto|julio|leila|leticia|manuela|nicolau|raquel|valerio|yara)\b/i;

export function getInstalledVoicesForLang(langCode: string): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const all = window.speechSynthesis.getVoices();
  if (!all.length) return [];
  const prefix = langCode.slice(0, 2).toLowerCase();
  const matching = all.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  return matching.length > 0 ? matching : all;
}

export function pickBestBrowserVoice(
  persona: VoicePersona,
  langCode: string,
  explicitVoiceUri?: string,
): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const all = window.speechSynthesis.getVoices();
  if (!all.length) return null;

  if (explicitVoiceUri) {
    const exact = all.find((v) => v.voiceURI === explicitVoiceUri);
    if (exact) return exact;
  }

  const pool = getInstalledVoicesForLang(langCode);
  const exactLang = pool.filter((v) => v.lang.toLowerCase() === langCode.toLowerCase());
  const candidates = exactLang.length > 0 ? exactLang : pool;

  const genderPool =
    persona.gender === "female"
      ? candidates.filter((v) => FEMALE_NAME_HINTS.test(v.name))
      : persona.gender === "male"
      ? candidates.filter((v) => MALE_NAME_HINTS.test(v.name))
      : [];

  const finalPool = genderPool.length > 0 ? genderPool : candidates;
  const ranked = [...finalPool].sort((a, b) => {
    const sa = (NATURAL_VOICE_HINTS.test(a.name) ? 10 : 0) + (/natural|neural|online/i.test(a.name) ? 15 : 0);
    const sb = (NATURAL_VOICE_HINTS.test(b.name) ? 10 : 0) + (/natural|neural|online/i.test(b.name) ? 15 : 0);
    return sb - sa;
  });

  if (ranked.length === 0) return all[0] ?? null;
  return ranked[persona.voiceSlot % ranked.length];
}

let sharedFxCtx: AudioContext | null = null;
function playPersonaFx(fx: PersonaFx): void {
  if (fx === "none" || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedFxCtx) sharedFxCtx = new AudioCtx();
    const ctx = sharedFxCtx;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => undefined);
    }
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.14, now);
    master.connect(ctx.destination);

    const tone = (
      type: OscillatorType,
      freqStart: number,
      freqEnd: number,
      dur: number,
      delay = 0,
      vol = 0.5
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now + delay);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + delay + dur);
      }
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(vol, now + delay + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.04);
    };

    if (fx === "cinema-boom") {
      tone("sawtooth", 78, 36, 1.2, 0, 0.35);
      tone("sine", 52, 32, 1.4, 0, 0.6);
    } else if (fx === "dark-drone") {
      tone("sawtooth", 58, 52, 1.2, 0, 0.22);
      tone("sine", 110, 98, 1.2, 0, 0.2);
    } else if (fx === "mystic-bell") {
      tone("sine", 523.25, 520, 1.0, 0, 0.34);
      tone("triangle", 1046.5, 1030, 0.8, 0.06, 0.18);
    } else if (fx === "sci-fi") {
      tone("square", 880, 1320, 0.08, 0, 0.18);
      tone("square", 1175, 660, 0.1, 0.09, 0.16);
      tone("sine", 1760, 1046, 0.16, 0.2, 0.14);
    } else if (fx === "radio-cue") {
      tone("triangle", 523, 659, 0.1, 0, 0.28);
      tone("triangle", 659, 784, 0.1, 0.1, 0.28);
      tone("triangle", 784, 1046, 0.2, 0.2, 0.32);
    } else if (fx === "epic-brass") {
      tone("sawtooth", 146.83, 146.83, 0.75, 0, 0.16);
      tone("sawtooth", 220, 220, 0.75, 0.04, 0.16);
      tone("sawtooth", 293.66, 293.66, 0.7, 0.08, 0.12);
    } else if (fx === "cosmic") {
      tone("sine", 659, 1318, 0.4, 0, 0.24);
      tone("sine", 987, 1975, 0.48, 0.1, 0.18);
    } else if (fx === "festival-beat") {
      for (let i = 0; i < 3; i++) {
        tone("sine", 140, 42, 0.14, i * 0.16, 0.52);
      }
      tone("sawtooth", 440, 880, 0.22, 0.32, 0.16);
    } else if (fx === "stadium") {
      tone("triangle", 392, 523, 0.12, 0, 0.28);
      tone("triangle", 523, 659, 0.2, 0.12, 0.3);
    } else if (fx === "zen-chime") {
      tone("sine", 432, 430, 1.5, 0, 0.28);
      tone("sine", 648, 646, 1.2, 0.08, 0.14);
    } else if (fx === "news-ping") {
      tone("sine", 880, 880, 0.11, 0, 0.28);
      tone("sine", 1175, 1175, 0.16, 0.11, 0.28);
    } else if (fx === "warm-pad") {
      tone("sine", 220, 220, 1.0, 0, 0.2);
      tone("sine", 277.18, 277.18, 1.0, 0.05, 0.16);
    }
  } catch {
    // Silent fallback
  }
}

const clientNeuralCache = new Map<string, string>();
let activeAudioEl: HTMLAudioElement | null = null;
let activeAbortCtrl: AbortController | null = null;
let activeRequestToken = 0;

export function stopAllSpeech(): void {
  activeRequestToken += 1;
  if (activeAbortCtrl) {
    activeAbortCtrl.abort();
    activeAbortCtrl = null;
  }
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.currentTime = 0;
    activeAudioEl = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function downloadVoiceWav(dataUrl: string, filename = "locucao-ia.wav"): void {
  if (!dataUrl || typeof document === "undefined") return;
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename.endsWith(".wav") ? filename : `${filename}.wav`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export interface SpeakOptions {
  text: string;
  persona: VoicePersona;
  language?: string;
  accent?: string;
  emotion?: string;
  rateOverride?: number;
  pitchOverride?: number;
  explicitVoiceUri?: string;
  playFx?: boolean;
  onLoading?: (loading: boolean) => void;
  onAudioReady?: (dataUrl: string, mimeType: string) => void;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (errMessage?: string) => void;
}

function splitIntoNaturalPhrases(text: string): string[] {
  const cleaned = text
    .replace(/\[[^\]]+\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return [];
  const raw = cleaned.match(/[^.!?\n]+[.!?]?/g) ?? [cleaned];
  return raw.map((s) => s.trim()).filter((s) => s.length > 0);
}

function speakBrowserFallback(opts: SpeakOptions, token: number): void {
  if (token !== activeRequestToken) return;
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    opts.onLoading?.(false);
    opts.onError?.("Seu navegador não suporta síntese de voz reserva.");
    return;
  }
  const phrases = splitIntoNaturalPhrases(opts.text || "");
  if (phrases.length === 0) {
    opts.onLoading?.(false);
    opts.onEnd?.();
    return;
  }
  const langTag = opts.language === "en" ? "en-US" : opts.language === "es" ? "es-ES" : "pt-BR";
  const matched = pickBestBrowserVoice(opts.persona, langTag, opts.explicitVoiceUri);
  const baseRate = Math.max(0.55, Math.min(1.55, opts.rateOverride ?? opts.persona.rate));
  const basePitch = Math.max(0.4, Math.min(1.8, opts.pitchOverride ?? opts.persona.pitch));

  window.speechSynthesis.cancel();
  if (opts.playFx !== false && opts.persona.fx !== "none") {
    playPersonaFx(opts.persona.fx);
  }
  opts.onLoading?.(false);
  opts.onStart?.();

  phrases.forEach((phrase, idx) => {
    const utter = new SpeechSynthesisUtterance(phrase);
    utter.lang = langTag;
    if (matched) utter.voice = matched;
    const pitchMod = phrase.endsWith("?") ? 0.06 : phrase.endsWith("!") ? 0.04 : 0;
    utter.rate = baseRate;
    utter.pitch = Math.max(0.4, Math.min(1.85, basePitch + pitchMod));
    if (idx === phrases.length - 1) {
      utter.onend = () => {
        if (token === activeRequestToken) opts.onEnd?.();
      };
    }
    utter.onerror = (ev) => {
      if (ev.error === "canceled" || ev.error === "interrupted") return;
      if (token === activeRequestToken) opts.onError?.();
    };
    window.speechSynthesis.speak(utter);
  });
}

export async function speakWithPersona(opts: SpeakOptions): Promise<void> {
  const cleanText = (opts.text || "").replace(/\[[^\]]+\]/g, " ").replace(/\s+/g, " ").trim();
  if (!cleanText) {
    opts.onEnd?.();
    return;
  }

  stopAllSpeech();
  const token = activeRequestToken;

  if (opts.explicitVoiceUri) {
    speakBrowserFallback(opts, token);
    return;
  }

  const language = opts.language || "pt-BR";
  const langLabel = language === "en" ? "English" : language === "es" ? "Spanish" : "Brazilian Portuguese";
  const accentObj = VOICE_ACCENTS.find((a) => a.id === opts.accent);
  const emotionObj = VOICE_EMOTIONS.find((e) => e.id === opts.emotion);
  const accentHint = accentObj ? accentObj.promptHint : "";
  const emotionHint = emotionObj ? emotionObj.promptHint : "";
  const stylePrompt = `${opts.persona.voiceStylePrompt} Spoken natively in ${langLabel}. ${accentHint} ${emotionHint}`.trim();

  const cacheKey = `${opts.persona.geminiVoice}|${opts.persona.ttsModelMode}|${language}|${opts.accent || ""}|${opts.emotion || ""}|${cleanText.slice(0, 2200)}`;
  const playbackRate = Math.max(0.65, Math.min(1.5, opts.rateOverride ?? opts.persona.rate));

  const playDataUrl = (dataUrl: string, mimeType: string) => {
    if (token !== activeRequestToken) return;
    opts.onLoading?.(false);
    opts.onAudioReady?.(dataUrl, mimeType);
    if (opts.playFx !== false && opts.persona.fx !== "none") {
      playPersonaFx(opts.persona.fx);
    }
    const audio = new Audio(dataUrl);
    audio.playbackRate = playbackRate;
    activeAudioEl = audio;
    audio.onplay = () => {
      if (token === activeRequestToken) opts.onStart?.();
    };
    audio.onended = () => {
      if (token === activeRequestToken) {
        activeAudioEl = null;
        opts.onEnd?.();
      }
    };
    audio.onerror = () => {
      if (token === activeRequestToken) {
        activeAudioEl = null;
        opts.onError?.("Não foi possível reproduzir o áudio neural.");
      }
    };
    audio.play().catch(() => {
      if (token === activeRequestToken) {
        activeAudioEl = null;
        opts.onError?.("Clique novamente para permitir reprodução de áudio.");
      }
    });
  };

  const cachedUrl = clientNeuralCache.get(cacheKey);
  if (cachedUrl) {
    playDataUrl(cachedUrl, "audio/wav");
    return;
  }

  const abortCtrl = new AbortController();
  activeAbortCtrl = abortCtrl;
  opts.onLoading?.(true);

  try {
    const res = await fetch("/api/ai/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: cleanText.slice(0, 2200),
        voice: opts.persona.geminiVoice,
        style: stylePrompt,
        modelMode: opts.persona.ttsModelMode,
        language,
        accent: accentObj?.label,
        emotion: emotionObj?.label,
      }),
      signal: abortCtrl.signal,
    });

    if (token !== activeRequestToken) return;
    const raw = await res.text();
    let data: { audioBase64?: string; mimeType?: string; error?: string } = {};
    try {
      data = JSON.parse(raw) as { audioBase64?: string; mimeType?: string; error?: string };
    } catch {
      throw new Error("Resposta inválida do servidor de voz.");
    }

    if (!res.ok || !data.audioBase64) {
      throw new Error(data.error || "Falha ao gerar voz neural.");
    }

    const mimeType = data.mimeType || "audio/wav";
    const dataUrl = `data:${mimeType};base64,${data.audioBase64}`;
    clientNeuralCache.set(cacheKey, dataUrl);
    if (clientNeuralCache.size > 32) {
      const oldest = clientNeuralCache.keys().next().value;
      if (oldest) clientNeuralCache.delete(oldest);
    }

    playDataUrl(dataUrl, mimeType);
  } catch (err) {
    if (token !== activeRequestToken) return;
    if (err instanceof Error && err.name === "AbortError") return;
    speakBrowserFallback(opts, token);
  } finally {
    if (activeAbortCtrl === abortCtrl) {
      activeAbortCtrl = null;
    }
  }
}

export function findVoicePersona(id: string): VoicePersona {
  return VOICE_PERSONAS.find((v) => v.id === id) ?? VOICE_PERSONAS[0];
}
