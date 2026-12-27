export type MusicVoiceCategory = "feminina" | "masculina" | "especial";

export interface MusicVoice {
  id: string;
  name: string;
  category: MusicVoiceCategory;
  gender: "female" | "male" | "mixed";
  genreHint: string;
  description: string;
  geminiVoice: string;
  performanceStyle: string;
  lyricHint: string;
  sampleLine: string;
}

export const MUSIC_VOICE_CATEGORIES: Record<"all" | MusicVoiceCategory, string> = {
  all: "Todas (14)",
  masculina: "Masculinas (4)",
  feminina: "Femininas (4)",
  especial: "Louvor, Coral & Estilos (6)",
};

export const MUSIC_VOICES: MusicVoice[] = [
  // MASCULINAS (4) — Perfis vocais sintéticos originais
  {
    id: "mv-masc-aguda",
    name: "Voz Masculina Aguda",
    category: "masculina",
    gender: "male",
    genreHint: "Pop · Worship · Acústico",
    description: "Timbre tenor claro, brilhante e expressivo para notas altas e refrões vivos.",
    geminiVoice: "Puck",
    performanceStyle: "Bright, soaring high tenor male original synthetic vocalist performing expressive melodic lines with crisp clarity.",
    lyricHint: "Frases diretas, refrão elevado e energia contagiante.",
    sampleLine: "Quando o sol nasce no horizonte, nossa voz alcança o céu inteiro!",
  },
  {
    id: "mv-masc-grave",
    name: "Voz Masculina Grave",
    category: "masculina",
    gender: "male",
    genreHint: "Cinematográfico · Sertanejo · Rock",
    description: "Timbre baixo profundo e encorpado com presença marcante e dramática.",
    geminiVoice: "Algenib",
    performanceStyle: "Deep, rich bass-baritone male original synthetic vocalist with commanding chest resonance and emotional weight.",
    lyricHint: "Versos fortes, tom profundo e frases marcantes.",
    sampleLine: "Nas estradas longas da vida, cada passo escreve uma história eterna.",
  },
  {
    id: "mv-masc-suave",
    name: "Voz Masculina Suave",
    category: "masculina",
    gender: "male",
    genreHint: "MPB · Acústico · Balada",
    description: "Delicada, íntima e aveludada, ideal para voz e violão ou baladas.",
    geminiVoice: "Enceladus",
    performanceStyle: "Warm, intimate, soft male original synthetic vocalist performing gentle acoustic ballads with tender sensitivity.",
    lyricHint: "Poesia leve, clima intimista e respiração natural.",
    sampleLine: "Na calma da noite serena, o violão guarda o som da nossa paz.",
  },
  {
    id: "mv-masc-potente",
    name: "Voz Masculina Potente",
    category: "masculina",
    gender: "male",
    genreHint: "Rock · Gospel · Impacto",
    description: "Alta projeção, garra e intensidade vocal para clímax de palco.",
    geminiVoice: "Fenrir",
    performanceStyle: "Powerful, high-projection dramatic male original synthetic vocalist delivering soaring stadium choruses with fierce intensity.",
    lyricHint: "Refrões grandiosos, superação e entrega máxima.",
    sampleLine: "Nada vai deter quem caminha com fé e força dentro do coração!",
  },

  // FEMININAS (4) — Perfis vocais sintéticos originais
  {
    id: "mv-fem-aguda",
    name: "Voz Feminina Aguda",
    category: "feminina",
    gender: "female",
    genreHint: "Pop · Infantil · Cinematográfico",
    description: "Soprano cristalina, luminosa e leve para passagens doces e notas altas.",
    geminiVoice: "Leda",
    performanceStyle: "Crystal-clear bright high soprano female original synthetic vocalist singing with pure lightness and shimmering tone.",
    lyricHint: "Melodia luminosa, esperança e brilho vocal.",
    sampleLine: "Entre estrelas e manhãs douradas, nasce um novo canto de alegria!",
  },
  {
    id: "mv-fem-grave",
    name: "Voz Feminina Grave",
    category: "feminina",
    gender: "female",
    genreHint: "MPB · Soul · Eletrônico",
    description: "Contralto rica, encorpada e envolvente com textura elegante.",
    geminiVoice: "Gacrux",
    performanceStyle: "Rich, warm contralto female original synthetic vocalist performing soulful melodies with deep resonant poise.",
    lyricHint: "Versos intensos, groove elegante e personalidade forte.",
    sampleLine: "No compasso lento desse grave, cada sentimento ganha voz e direção.",
  },
  {
    id: "mv-fem-suave",
    name: "Voz Feminina Suave",
    category: "feminina",
    gender: "female",
    genreHint: "Acústico · MPB · Worship",
    description: "Macia, acolhedora e delicada para atmosferas tranquilas e emocionantes.",
    geminiVoice: "Sulafat",
    performanceStyle: "Tender, soothing, breathy soft female original synthetic vocalist singing intimately with warm emotional gentleness.",
    lyricHint: "Versos afetuosos, calma e sensibilidade.",
    sampleLine: "Como brisa calma da tarde, essa canção envolve todo o coração.",
  },
  {
    id: "mv-fem-potente",
    name: "Voz Feminina Potente",
    category: "feminina",
    gender: "female",
    genreHint: "Pop · Gospel · Pentecostal",
    description: "Grande alcance e força emocional para refrões explosivos e marcantes.",
    geminiVoice: "Laomedeia",
    performanceStyle: "Powerhouse soaring female original synthetic vocalist delivering commanding, emotional arena-level melodies.",
    lyricHint: "Refrão vibrante, vitória e grande presença vocal.",
    sampleLine: "A luz brilhou mais forte hoje e ninguém vai calar a nossa canção!",
  },

  // LOUVOR, CORAL & ESTILOS ESPECÍFICOS (6) — Perfis vocais sintéticos originais
  {
    id: "mv-coral",
    name: "Voz Coral",
    category: "especial",
    gender: "mixed",
    genreHint: "Coral · Cinematográfico · Épico",
    description: "Harmonia ampla com sensação de conjunto vocal solene e grandioso.",
    geminiVoice: "Charon",
    performanceStyle: "Rich, solemn harmonized ensemble choir vocal style with majestic cathedral fullness and balanced resonance.",
    lyricHint: "Estrofes amplas, uníssono majestoso e refrão coral.",
    sampleLine: "Unidos em uma só voz, elevamos este canto de gratidão e glória.",
  },
  {
    id: "mv-gospel",
    name: "Voz Gospel",
    category: "especial",
    gender: "female",
    genreHint: "Gospel · Soul · Adoração",
    description: "Expressão cheia de fé, entrega espiritual e melismas modernos.",
    geminiVoice: "Pulcherrima",
    performanceStyle: "Soulful, uplifting original synthetic gospel vocalist singing with spiritual warmth, dynamic runs, and heartfelt conviction.",
    lyricHint: "Mensagem de fé, graça, esperança e testemunho.",
    sampleLine: "Mesmo quando o mar se agita, Tua mão sustenta e renova a nossa fé!",
  },
  {
    id: "mv-louvor-congregacional",
    name: "Voz de Louvor Congregacional",
    category: "especial",
    gender: "female",
    genreHint: "Worship · Louvor Congregacional",
    description: "Acessível, calorosa e cantável para igreja e momentos de adoração juntos.",
    geminiVoice: "Aoede",
    performanceStyle: "Warm, accessible congregational worship leader synthetic voice inviting collective singing with sincere reverence.",
    lyricHint: "Refrão fácil de cantar junto, devoção e unidade.",
    sampleLine: "Santo, santo é o Teu nome, toda a terra canta em adoração.",
  },
  {
    id: "mv-pentecostal",
    name: "Voz de Interpretação Pentecostal",
    category: "especial",
    gender: "female",
    genreHint: "Pentecostal · Fogo & Vitória",
    description: "Cheia de unção, vibração intensa e clímax emocionante de adoração pentecostal.",
    geminiVoice: "Zephyr",
    performanceStyle: "Fiery, deeply emotional Brazilian pentecostal synthetic lead vocalist performing with triumphant intensity and fervent crescendo.",
    lyricHint: "Promessa, vitória, milagre e clamor poderoso no refrão.",
    sampleLine: "A porta se abre agora, a vitória já desceu e o milagre aconteceu!",
  },
  {
    id: "mv-interpretacao-pop",
    name: "Voz de Interpretação Pop",
    category: "especial",
    gender: "female",
    genreHint: "Pop · Eletrônico · Dance",
    description: "Estilizada, moderna e rítmica para produções pop e eletrônicas.",
    geminiVoice: "Despina",
    performanceStyle: "Modern radio-ready pop synthetic vocalist with crisp rhythmic phrasing, polished breath control, and bright hooks.",
    lyricHint: "Ganchos chiclete, energia urbana e ritmo moderno.",
    sampleLine: "Sobe o volume da cidade, hoje o ritmo acende cada coração!",
  },
  {
    id: "mv-interpretacao-acustica",
    name: "Voz de Interpretação Acústica",
    category: "especial",
    gender: "male",
    genreHint: "Acústico · Sertanejo · MPB",
    description: "Orgânica, próxima e natural como sessão ao vivo com violão e piano.",
    geminiVoice: "Sadaltager",
    performanceStyle: "Organic, unplugged acoustic studio synthetic vocalist with warm timber and storytelling intimacy.",
    lyricHint: "Histórias reais, simplicidade acústica e emoção pura.",
    sampleLine: "No som simples desse acorde, cabe tudo o que a gente sempre sonhou.",
  },
];

export function findMusicVoice(id: string): MusicVoice {
  return MUSIC_VOICES.find((v) => v.id === id) ?? MUSIC_VOICES[0];
}
