export interface DigitalServiceItem {
  name: string;
  category: string;
  description: string;
  price: string;
  note?: string;
}

export interface BrandCombo {
  code: string;
  name: string;
  tagline: string;
  items: Array<{ label: string; value: string }>;
  total: string;
}

export interface PromptCollection {
  id: number;
  name: string;
  category: string;
  prompts: number;
  price: string;
}

export const BRAND_CONTACT = {
  whatsappDisplay: "+55 21 98637-7749",
  whatsappNumber: "5521986377749",
  website: "PHDIGITALARTES.COM.BR",
  phDigitalArtesSite: "https://phdigitalartes.lovable.app/",
  phPromptSite: "https://phprompt.lovable.app/",
};

export const PH_DIGITAL_SERVICES: DigitalServiceItem[] = [
  { name: "Convite", category: "Design e Artes", description: "Arte personalizada para celebrar sua ocasião.", price: "R$ 10,00" },
  { name: "Banner", category: "Design e Artes", description: "Destaque visual para sua divulgação digital.", price: "R$ 20,00" },
  { name: "Cartaz", category: "Design e Artes", description: "Sua mensagem em uma arte clara e marcante.", price: "R$ 15,00" },
  { name: "Panfleto", category: "Design e Artes", description: "Informações do seu negócio em um material digital.", price: "R$ 10,00" },
  { name: "Carrossel para Instagram", category: "Design e Artes", description: "Conteúdo organizado em uma sequência de artes.", price: "R$ 15,00" },
  { name: "Certificado", category: "Design e Artes", description: "Reconhecimento com apresentação personalizada.", price: "R$ 10,00" },
  { name: "Etiquetas", category: "Design e Artes", description: "Identificação visual personalizada para seus produtos.", price: "R$ 10,00" },
  { name: "Logo", category: "Design e Artes", description: "Identidade visual para sua marca ou projeto.", price: "R$ 10,00" },
  { name: "Tabela de preços", category: "Design e Artes", description: "Serviços e valores organizados visualmente.", price: "R$ 15,00" },
  { name: "Talão de pedido personalizado", category: "Design e Artes", description: "Modelo personalizado para organizar pedidos.", price: "R$ 25,00" },
  { name: "Slide", category: "Design e Artes", description: "Apresentação visual para seu conteúdo.", price: "R$ 35,00" },
  { name: "Edição de foto", category: "Edição e Restauração", description: "Ajustes e edição conforme sua necessidade.", price: "A partir de R$ 10,00" },
  { name: "Edição de vídeo", category: "Edição e Restauração", description: "Edição personalizada para seus vídeos.", price: "A partir de R$ 15,00" },
  { name: "Restauração de fotografia antiga", category: "Edição e Restauração", description: "Recupere suas memórias. Qualidade sujeita à foto original.", price: "R$ 10,00" },
  { name: "Ebook personalizado", category: "Conteúdo Digital", description: "Conteúdo organizado e design adaptado ao tema.", price: "A partir de R$ 40,00" },
  { name: "Site", category: "Presença Digital", description: "Site personalizado para marcas e pequenos negócios.", price: "A partir de R$ 40,00" },
];

export const PH_DIGITAL_COMBOS: BrandCombo[] = [
  {
    code: "01",
    name: "PH Festa Completa",
    tagline: "Identidade digital da sua comemoração.",
    items: [
      { label: "1 convite", value: "R$ 10,00" },
      { label: "1 banner", value: "R$ 20,00" },
      { label: "1 panfleto", value: "R$ 10,00" },
    ],
    total: "R$ 40,00",
  },
  {
    code: "02",
    name: "PH Identidade Visual",
    tagline: "Sua marca com apresentação própria.",
    items: [
      { label: "1 logo", value: "R$ 10,00" },
      { label: "1 banner", value: "R$ 20,00" },
      { label: "1 cartaz", value: "R$ 15,00" },
    ],
    total: "R$ 45,00",
  },
  {
    code: "03",
    name: "PH Divulgação Digital",
    tagline: "Artes para apresentar e divulgar ideias.",
    items: [
      { label: "1 banner", value: "R$ 20,00" },
      { label: "1 carrossel para Instagram", value: "R$ 15,00" },
      { label: "1 cartaz", value: "R$ 15,00" },
    ],
    total: "R$ 50,00",
  },
  {
    code: "04",
    name: "PH Empreendedor",
    tagline: "Materiais digitais para o seu negócio.",
    items: [
      { label: "1 logo", value: "R$ 10,00" },
      { label: "1 tabela de preços", value: "R$ 15,00" },
      { label: "1 banner", value: "R$ 20,00" },
      { label: "1 carrossel", value: "R$ 15,00" },
    ],
    total: "R$ 60,00",
  },
  {
    code: "05",
    name: "PH Organização de Pedidos",
    tagline: "Identidade e organização comercial.",
    items: [
      { label: "1 talão de pedido personalizado", value: "R$ 25,00" },
      { label: "1 logo", value: "R$ 10,00" },
      { label: "1 conjunto de etiquetas", value: "R$ 10,00" },
    ],
    total: "R$ 45,00",
  },
  {
    code: "06",
    name: "PH Escolar",
    tagline: "Apresente conteúdos e reconheça conquistas.",
    items: [
      { label: "1 slide", value: "R$ 35,00" },
      { label: "1 certificado", value: "R$ 10,00" },
    ],
    total: "R$ 45,00",
  },
  {
    code: "07",
    name: "PH Memórias",
    tagline: "Restaure fotos, edite imagens e vídeos de recordações.",
    items: [
      { label: "1 restauração de foto antiga", value: "R$ 10,00" },
      { label: "1 edição de foto", value: "a partir de R$ 10,00" },
      { label: "1 edição de vídeo", value: "a partir de R$ 15,00" },
    ],
    total: "A partir de R$ 35,00",
  },
];

export const PH_PROMPT_CATEGORIES = [
  "Todas",
  "Festas e ocasiões",
  "Negócios e empreendedorismo",
  "Redes sociais e criação de conteúdo",
  "Fotografia e criatividade",
  "Inteligência artificial",
];

export const PH_PROMPT_COLLECTIONS: PromptCollection[] = [
  { id: 1, name: "Aniversário", category: "Festas e ocasiões", prompts: 25, price: "R$ 17,90" },
  { id: 2, name: "Romântico", category: "Festas e ocasiões", prompts: 30, price: "R$ 19,90" },
  { id: 3, name: "Natal", category: "Festas e ocasiões", prompts: 25, price: "R$ 17,90" },
  { id: 4, name: "Dia das Mães", category: "Festas e ocasiões", prompts: 25, price: "R$ 17,90" },
  { id: 5, name: "Casamento", category: "Festas e ocasiões", prompts: 40, price: "R$ 23,90" },
  { id: 6, name: "Formatura", category: "Festas e ocasiões", prompts: 30, price: "R$ 19,90" },
  { id: 7, name: "Páscoa", category: "Festas e ocasiões", prompts: 15, price: "R$ 14,90" },
  { id: 8, name: "Dia dos Pais", category: "Festas e ocasiões", prompts: 15, price: "R$ 14,90" },
  { id: 9, name: "Dia das Crianças", category: "Festas e ocasiões", prompts: 15, price: "R$ 14,90" },
  { id: 10, name: "Volta às Aulas", category: "Festas e ocasiões", prompts: 15, price: "R$ 14,90" },
  { id: 11, name: "Dia dos Professores", category: "Festas e ocasiões", prompts: 15, price: "R$ 14,90" },
  { id: 12, name: "Ano-Novo", category: "Festas e ocasiões", prompts: 15, price: "R$ 14,90" },
  { id: 13, name: "Chá de Bebê", category: "Festas e ocasiões", prompts: 15, price: "R$ 14,90" },
  { id: 14, name: "Chá de Casa Nova", category: "Festas e ocasiões", prompts: 15, price: "R$ 14,90" },
  { id: 15, name: "Empreendedor", category: "Negócios e empreendedorismo", prompts: 50, price: "R$ 27,90" },
  { id: 16, name: "Social Media", category: "Negócios e empreendedorismo", prompts: 40, price: "R$ 23,90" },
  { id: 17, name: "Restaurantes", category: "Negócios e empreendedorismo", prompts: 35, price: "R$ 21,90" },
  { id: 18, name: "Beleza", category: "Negócios e empreendedorismo", prompts: 35, price: "R$ 21,90" },
  { id: 19, name: "Imobiliário", category: "Negócios e empreendedorismo", prompts: 45, price: "R$ 25,90" },
  { id: 20, name: "Black Friday", category: "Negócios e empreendedorismo", prompts: 15, price: "R$ 14,90" },
  { id: 21, name: "YouTube", category: "Redes sociais e criação de conteúdo", prompts: 40, price: "R$ 23,90" },
  { id: 22, name: "TikTok", category: "Redes sociais e criação de conteúdo", prompts: 30, price: "R$ 19,90" },
  { id: 23, name: "Podcast", category: "Redes sociais e criação de conteúdo", prompts: 35, price: "R$ 21,90" },
  { id: 24, name: "Vídeos IA", category: "Redes sociais e criação de conteúdo", prompts: 50, price: "R$ 27,90" },
  { id: 25, name: "Ensaio Fotográfico", category: "Fotografia e criatividade", prompts: 40, price: "R$ 23,90" },
  { id: 26, name: "Produtos", category: "Fotografia e criatividade", prompts: 40, price: "R$ 23,90" },
  { id: 27, name: "Fantasia", category: "Fotografia e criatividade", prompts: 30, price: "R$ 19,90" },
  { id: 28, name: "Pets", category: "Fotografia e criatividade", prompts: 15, price: "R$ 14,90" },
  { id: 29, name: "ChatGPT", category: "Inteligência artificial", prompts: 50, price: "R$ 27,90" },
  { id: 30, name: "Master", category: "Inteligência artificial", prompts: 120, price: "R$ 60,00" },
];

export const PH_PROMPT_COMBOS: BrandCombo[] = [
  {
    code: "01",
    name: "Combo Criador",
    tagline: "Ideias para quem vive de criar conteúdo.",
    items: [
      { label: "YouTube", value: "40 prompts" },
      { label: "TikTok", value: "30 prompts" },
    ],
    total: "R$ 29,90",
  },
  {
    code: "02",
    name: "Combo Empresarial",
    tagline: "Criatividade para dar voz ao seu negócio.",
    items: [
      { label: "Empreendedor", value: "50 prompts" },
      { label: "Social Media", value: "40 prompts" },
    ],
    total: "R$ 39,90",
  },
  {
    code: "03",
    name: "Combo Festas",
    tagline: "Inspiração para celebrar grandes momentos.",
    items: [
      { label: "Aniversário", value: "25 prompts" },
      { label: "Casamento", value: "40 prompts" },
      { label: "Formatura", value: "30 prompts" },
    ],
    total: "R$ 34,90",
  },
  {
    code: "04",
    name: "Combo Fotografia",
    tagline: "Novas possibilidades para suas composições.",
    items: [
      { label: "Ensaio Fotográfico", value: "40 prompts" },
      { label: "Produtos", value: "40 prompts" },
      { label: "Fantasia", value: "30 prompts" },
    ],
    total: "R$ 39,90",
  },
  {
    code: "05",
    name: "Combo IA Completo",
    tagline: "Explore a inteligência artificial de ponta a ponta.",
    items: [
      { label: "ChatGPT", value: "50 prompts" },
      { label: "Vídeos IA", value: "50 prompts" },
      { label: "Master", value: "120 prompts" },
    ],
    total: "R$ 69,90",
  },
];

export const PH_PROMPT_FAQ = [
  { q: "O que é a PH PROMPT?", a: "Marca especializada em coleções de prompts preparados para utilização em ferramentas de inteligência artificial." },
  { q: "Preciso saber programar?", a: "Não. Os prompts são instruções em texto, prontas para copiar, colar e adaptar." },
  { q: "Funcionam em todas as IAs?", a: "A compatibilidade depende da ferramenta utilizada e do tipo de criação; alguns prompts podem precisar de adaptações." },
  { q: "Como comprar e receber?", a: "Escolha a coleção ou combo e confirme pagamento e entrega pelo WhatsApp oficial." },
  { q: "Os resultados são garantidos?", a: "Não. Os resultados variam conforme a ferramenta, as configurações e a interpretação da inteligência artificial." },
];
