export type AppRoute =
  | "home"
  | "studio"
  | "estudo"
  | "sites"
  | "ai_central"
  | "tools_central"
  | "projects"
  | "library"
  | "community"
  | "account"
  | "support"
  // Deep internal subviews preserved cleanly (accessible via Home/Support/Footer, NOT in main 12-tab menu):
  | "brands"
  | "chat"
  | "extras"
  | "tools"
  | "tracking"
  | "news"
  | "creator"
  | "universe"
  | "game";

export type StudioToolId =
  | "ebook"
  | "video"
  | "image"
  | "music"
  | "landing"
  | "carousel"
  | "deck"
  | "copy"
  | "prompt"
  | "brand"
  | "voice"
  | "calendar"
  | "course"
  | "article"
  | "research"
  | "ads"
  | "social"
  | "newsletter"
  | "proposal"
  | "quiz"
  | "checklist";

export type SubscriptionPlanTier = "gratuito" | "plus" | "premium" | "digital_pro";
export type ActivationTarget =
  | "estudo_digital"
  | "plus"
  | "premium"
  | "digital_pro"
  | "estudio_criacao"
  | "central_ferramentas"
  | "criacao_sites";
export type PlanStatusLabel = "ATIVO" | "EXPIRADO" | "GRATUITO" | "SUSPENSO";

export interface MonthlyUsageSummary {
  month: string;
  resetAt: string;
  used: { images: number; videos: number; ebooks: number };
  limits: { images: number; videos: number; ebooks: number };
}

export interface PaymentHistoryEntry {
  id: string;
  date: string;
  target: ActivationTarget | SubscriptionPlanTier;
  amountLabel: string;
  method: string;
  status: "CONFIRMADO" | "ATIVADO" | "EXPIRADO";
  note?: string;
  codeUsed?: string;
}

export interface UserProfileSummary {
  id: string;
  name: string;
  email: string;
  plan: SubscriptionPlanTier;
  planActivatedAt?: string | null;
  planExpiresAt: string | null;
  estudoDigitalExpiresAt: string | null;
  estudioCriacaoExpiresAt: string | null;
  centralFerramentasExpiresAt: string | null;
  criacaoSitesExpiresAt: string | null;
  suspended?: boolean;
  createdAt: string;
}

export interface UserAccountState {
  authenticated: boolean;
  user: UserProfileSummary | null;
  isCreator: boolean;
  creatorConfigured: boolean;
  plan: SubscriptionPlanTier;
  planStatus?: PlanStatusLabel;
  planPriceLabel?: string;
  estudoDigitalActive: boolean;
  estudoDigitalExpired: boolean;
  estudioCriacaoActive: boolean;
  estudioCriacaoExpired: boolean;
  centralFerramentasActive: boolean;
  centralFerramentasExpired: boolean;
  criacaoSitesActive: boolean;
  criacaoSitesExpired: boolean;
  usage?: MonthlyUsageSummary;
  paymentHistory?: PaymentHistoryEntry[];
  toolSettings?: Record<string, boolean>;
  profile?: CommunityProfile | null;
  personalProfile?: CommunityProfile | null;
  officialProfile?: CommunityProfile | null;
  sessionToken?: string | null;
}

export interface ActivationCodeRecord {
  code: string;
  target: ActivationTarget;
  durationDays: number;
  note: string;
  createdAt: string;
  paymentConfirmedAt?: string;
  sentAt?: string;
  amountLabel?: string;
  active: boolean;
  redeemedByUserId?: string;
  redeemedByName?: string;
  redeemedByEmail?: string;
  redeemedAt?: string;
}

export interface MusicTrackData {
  id?: string;
  title: string;
  genre: string;
  mood: string;
  bpm: number;
  musicalKey: string;
  mode: "vocal" | "instrumental" | "focus";
  durationSeconds: number;
  vocalStyle?: string;
  leadInstrument?: string;
  structure?: string;
  ambience?: string;
  synopsis: string;
  lyrics: string;
  chordProgression: string[];
  chordsFreq: number[][];
  melody: Array<{ freq: number; step: number; dur: number }>;
  bass: Array<{ freq: number; step: number; dur: number }>;
  drums: {
    kick: number[];
    snare: number[];
    hihat: number[];
  };
  productionNotes: string;
  externalPrompt: string;
  vocalAudioBase64?: string;
  vocalAudioMime?: string;
  musicVoiceId?: string;
  musicVoiceName?: string;
  createdAt: string;
}

export interface CalendarData {
  tool: "calendar";
  title: string;
  summary: string;
  platform: string;
  entries: Array<{
    day: number;
    format: string;
    pillar: string;
    headline: string;
    hook: string;
    cta: string;
  }>;
  createdAt: string;
}

export type GenerationProfileId =
  | "equilibrado"
  | "sol"
  | "luna"
  | "gemini"
  | "editorial"
  | "impacto"
  | "criativo"
  | "profundo"
  | "direto"
  | "tecnico";
export type StudioLanguage = "pt-BR" | "en" | "es";

export type CoverThemeId = "cobalt" | "obsidian" | "titanium" | "sapphire" | "custom";

export type CoverStyleId =
  | "geometric"
  | "minimal"
  | "editorial"
  | "modern"
  | "gradient"
  | "minimalista"
  | "luxuoso"
  | "moderno"
  | "tecnologico"
  | "religioso"
  | "empresarial"
  | "infantil"
  | "educativo"
  | "academico"
  | "romantico"
  | "cinematografico"
  | "realista"
  | "3d"
  | "ilustrado"
  | "elegante"
  | "vintage"
  | "futurista"
  | "fotografico";

export type EbookPdfFormatId = "a4" | "book" | "square";

export interface EbookChapter {
  number: number;
  title: string;
  objective: string;
  paragraphs: string[];
  keyTakeaways: string[];
  callout: string;
  checklist: string[];
}

export type EbookCoverLayoutId = "classic" | "centered" | "bottom" | "magazine";

export interface EbookCoverPrompts {
  lunaChatgpt: string;
  midjourney: string;
  flux: string;
  ideogram: string;
  recraft: string;
  imagen: string;
  leonardo: string;
  firefly: string;
}

export interface EbookCoverResult {
  svgArt: string;
  coverPrompts: EbookCoverPrompts;
  negativePrompt: string;
  recommendedPalette: string[];
  typographyTip: string;
  suggestedTagline: string;
  artDirection: string;
}

export interface EbookData {
  id?: string;
  title: string;
  subtitle: string;
  author: string;
  targetAudience: string;
  summary: string;
  coverTheme: CoverThemeId;
  customCoverHex?: string;
  coverAccentHex?: string;
  coverGradientHex?: string;
  coverStyle?: CoverStyleId;
  coverLayout?: EbookCoverLayoutId;
  coverDescription?: string;
  coverTagline?: string;
  coverFontFamily?: string;
  coverTexture?: string;
  coverLighting?: string;
  coverElements?: string;
  coverShadowDepth?: number;
  coverViewMode?: "2d" | "3d";
  coverSvgCode?: string;
  coverImageDataUrl?: string;
  coverHideOverlayText?: boolean;
  coverPrompts?: EbookCoverPrompts;
  coverNegativePrompt?: string;
  pdfFormat?: EbookPdfFormatId;
  chapters: EbookChapter[];
  conclusion: string;
  actionPlan: string[];
  createdAt: string;
}

export type VideoVisualArchetype =
  | "city"
  | "space"
  | "studio"
  | "nature"
  | "data"
  | "stage"
  | "product"
  | "abstract";

export type VideoCaptionStyle = "viral" | "kinetic" | "cinema" | "minimal";
export type VideoAspectRatio = "16:9" | "9:16" | "1:1" | "4:5" | "21:9";
export type VideoResolutionId = "720p" | "1080p" | "4k";

export interface VideoEnginePrompts {
  veo: string;
  sora: string;
  runway: string;
  kling: string;
  luma: string;
  pika: string;
}

export interface VideoScene {
  index: number;
  startTimeSec: number;
  endTimeSec: number;
  actTitle: string;
  narration: string;
  onScreenText: string;
  visualDirection: string;
  cameraMovement: string;
  imagePrompt: string;
  accentHex: string;
  visualArchetype?: VideoVisualArchetype;
  transitionStyle?: "fade" | "zoom" | "wipe" | "flash";
  enginePrompts?: VideoEnginePrompts;
}

export interface VideoProjectData {
  id?: string;
  title: string;
  synopsis: string;
  totalDurationSeconds: number;
  aspectRatio: VideoAspectRatio;
  videoCategory?: string;
  resolution?: VideoResolutionId;
  visualStyle: string;
  voiceTone: string;
  musicMood: string;
  soundtrackMood?: string;
  thumbnailPrompt: string;
  seoTitle: string;
  seoDescription: string;
  tags: string[];
  scenes: VideoScene[];
  captionStyle?: VideoCaptionStyle;
  letterbox?: boolean;
  filmGrain?: boolean;
  voiceAccent?: string;
  voiceEmotion?: string;
  createdAt: string;
}

export interface ImageArtData {
  id?: string;
  title: string;
  svgCode: string;
  promptPt: string;
  promptEn: string;
  negativePrompt: string;
  palette: string[];
  artDirectionNotes: string;
  style: string;
  format: "1:1" | "16:9" | "9:16";
  viewBox: string;
  createdAt: string;
}

export interface LandingData {
  tool: "landing";
  title: string;
  summary: string;
  htmlCode: string;
  createdAt: string;
}

export interface CarouselSlide {
  number: number;
  role: string;
  headline: string;
  body: string;
  visualTip: string;
}

export interface CarouselData {
  tool: "carousel";
  title: string;
  platform: string;
  caption: string;
  hashtags: string[];
  slides: CarouselSlide[];
  createdAt: string;
}

export interface DeckSlide {
  number: number;
  title: string;
  subtitle: string;
  bullets: string[];
  speakerNotes: string;
}

export interface DeckData {
  tool: "deck";
  title: string;
  subtitle: string;
  slides: DeckSlide[];
  createdAt: string;
}

export interface BrandData {
  tool: "brand";
  brandName: string;
  nameOptions: string[];
  tagline: string;
  positioning: string;
  toneOfVoice: string[];
  typography: {
    display: string;
    body: string;
    rationale: string;
  };
  palette: Array<{ name: string; hex: string; usage: string }>;
  briefingSummary: string;
  createdAt: string;
}

export interface StructuredToolData {
  tool: string;
  title: string;
  summary: string;
  sections: Array<{ heading: string; content: string; bullets?: string[] }>;
  readyToCopy: string;
  nextSteps: string[];
  createdAt: string;
}

export interface LibraryItem {
  id: string;
  kind:
    | StudioToolId
    | "business"
    | "photo_edit"
    | "video_edit"
    | "thumbnail"
    | "subtitle"
    | "audio"
    | "website"
    | "ai_central";
  title: string;
  subtitle: string;
  folder?: string;
  createdAt: string;
  payload: unknown;
}

export interface WebsiteProductMediaItem {
  id: string;
  title: string;
  price?: string;
  caption?: string;
  dataUrl: string;
}

export interface WebsiteProjectData {
  id: string;
  siteType: string;
  brandName: string;
  tagline?: string;
  customDomain?: string;
  customSlug?: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex?: string;
  themeTone?: "vibrant" | "dark_bold" | "clean_strong";
  fontStyle: string;
  title: string;
  summary: string;
  tabs?: string[];
  sectionsSummary: string[];
  productImages?: WebsiteProductMediaItem[];
  ctaText?: string;
  whatsappNumber?: string;
  htmlCode: string;
  createdAt: string;
}

export interface AiCentralResult {
  toolId: string;
  title: string;
  content: string;
  variations: string[];
  tips: string[];
  createdAt: string;
}

export type ProjectCategoryId =
  | "imagens"
  | "videos"
  | "sites"
  | "capas"
  | "textos"
  | "documentos"
  | "edicao"
  | "outros";

export interface UnifiedProjectRecord {
  id: string;
  ownerId: string;
  category: ProjectCategoryId;
  name: string;
  subtitle: string;
  sourceRoute: AppRoute;
  sourceTool?: StudioToolId;
  previewImage?: string;
  payload: unknown;
  createdAt: string;
  updatedAt: string;
}

export type DigiLoveReactionType = "gostei" | "adorei" | "incrivel" | "apoio";

export interface StoryStickerPoll {
  question: string;
  options: Array<{ id: string; text: string; votes: string[] }>;
}

export interface StoryStickerQuestion {
  prompt: string;
  answers: Array<{ id: string; userId: string; userName: string; text: string; createdAt: string }>;
}

export interface StoryStickerCountdown {
  title: string;
  targetIso: string;
}

export interface StoryHighlight {
  id: string;
  title: string;
  coverUrl?: string;
  storyIds: string[];
  storiesSnapshot: CommunityStory[];
  createdAt: string;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  icon: string;
  tier: "bronze" | "prata" | "ouro" | "diamante";
  unlocked: boolean;
  progress: number;
  target: number;
}

export interface CommunityPrivacySettings {
  isPrivate: boolean;
  allowMessagesFrom: "everyone" | "followers" | "nobody";
  allowComments: boolean;
  showActiveStatus: boolean;
  teenSafetyMode?: boolean;
  restrictUnknownDms?: boolean;
}

export interface CommunityProfile {
  userId: string;
  name: string;
  handle: string;
  bio: string;
  roleTag?: string;
  websiteUrl?: string;
  location?: string;
  pinnedNote?: string;
  avatarUrl?: string;
  coverImageUrl?: string;
  coverHex: string;
  instagramHandle?: string;
  youtubeUrl?: string;
  whatsappNumber?: string;
  skills?: string[];
  interests?: string[];
  feedPreferences?: CommunityFeedPreferences;
  matchConnections?: string[];
  profileTheme?: "classic" | "ocean" | "dark_pro" | "sunset";
  verified?: boolean;
  plan: SubscriptionPlanTier;
  followers: string[];
  following: string[];
  pendingFollowRequests?: string[];
  blockedUsers?: string[];
  highlights?: StoryHighlight[];
  privacy: CommunityPrivacySettings;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityFeedPreferences {
  favoriteCategories: string[];
  prioritizeFollowed: boolean;
  showSuggested: boolean;
}

export interface CommunityCollaborator {
  userId: string;
  name: string;
  handle: string;
  avatarUrl?: string;
  status: "pending" | "accepted" | "rejected";
  showOnProfile?: boolean;
  invitedAt: string;
  respondedAt?: string;
}

export interface CommunityRepostCredit {
  userId: string;
  name: string;
  handle?: string;
  title?: string;
  createdAt?: string;
}

export interface DigitalMatchRequest {
  id: string;
  senderId: string;
  receiverId: string;
  sharedInterests: string[];
  note?: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
  updatedAt?: string;
}

export interface CollectiveGalleryItem {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  title: string;
  description: string;
  category: string;
  mediaType: "image" | "video";
  mediaUrl: string;
  visibility: "public" | "followers" | "private";
  featured?: boolean;
  tags?: string[];
  likes: string[];
  savedBy: string[];
  sharesCount: number;
  comments: CommunityComment[];
  createdAt: string;
}

export interface CollectiveGalleryCollection {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  itemIds: string[];
  createdAt: string;
}

export interface UserAchievementUnlock {
  id: string;
  userId: string;
  key: string;
  title: string;
  description: string;
  unlockedAt: string;
}

export interface WikiCollaborator {
  userId: string;
  name: string;
  handle: string;
  avatarUrl?: string;
}

export interface WikiRevision {
  id: string;
  version: number;
  title: string;
  summary: string;
  content: string;
  category: string;
  imageUrl?: string;
  references: string[];
  relatedArticleIds: string[];
  editorId: string;
  editorName: string;
  editorHandle: string;
  editNote: string;
  createdAt: string;
}

export interface WikiSuggestion {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  summary: string;
  proposedContent: string;
  status: "pending" | "accepted" | "dismissed";
  createdAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface WikiArticle {
  id: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  imageUrl?: string;
  references: string[];
  relatedArticleIds: string[];
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  collaborators: WikiCollaborator[];
  featured?: boolean;
  likes: string[];
  savedBy: string[];
  sharesCount: number;
  reports: number;
  revisions: WikiRevision[];
  suggestions: WikiSuggestion[];
  createdAt: string;
  updatedAt: string;
}

export interface DigitalRemix {
  id: string;
  originalPostId: string;
  originalAuthorId: string;
  originalAuthorName: string;
  originalAuthorHandle: string;
  originalAuthorAvatar?: string;
  originalPostTitle: string;
  originalPostDescription: string;
  originalMediaType?: "image" | "video";
  originalMediaUrl?: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  title: string;
  description: string;
  customText: string;
  mediaType?: "image" | "video";
  mediaUrl?: string;
  sharedPostId?: string;
  likes: string[];
  createdAt: string;
}

export interface TranslationResult {
  detectedLanguageCode: string;
  detectedLanguageName: string;
  targetLanguageCode: string;
  targetLanguageName: string;
  translatedText: string;
}

export interface CommunityCommentReply {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle?: string;
  text: string;
  createdAt: string;
}

export interface CommunityComment {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle?: string;
  text: string;
  replies?: CommunityCommentReply[];
  createdAt: string;
}

export type CommunityAudioSource = "original" | "spotify" | "youtube_music";

export interface CommunityAudioTrack {
  source: CommunityAudioSource;
  url?: string;
  embedId?: string;
  embedKind?: "track" | "album" | "playlist" | "episode" | "video";
  title?: string;
  artist?: string;
  muteOriginalVideo?: boolean;
}

export interface PostPollData {
  question: string;
  options: Array<{ id: string; text: string; votes: string[] }>;
  closesAt?: string;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle?: string;
  authorAvatar?: string;
  title: string;
  description: string;
  category: string;
  kind: string;
  mediaType?: "image" | "video";
  videoUrl?: string;
  audioTrack?: CommunityAudioTrack;
  location?: string;
  tags?: string[];
  mentions?: string[];
  previewImage?: string;
  visualEffect?: string;
  featured?: boolean;
  likes: string[];
  reactions?: Record<string, DigiLoveReactionType>;
  reposts?: string[];
  viewsCount?: number;
  sharesCount?: number;
  groupId?: string;
  collabUserId?: string;
  collabUserName?: string;
  collabUserHandle?: string;
  collabStatus?: "pending" | "accepted" | "rejected";
  collaborators?: CommunityCollaborator[];
  repostOfPostId?: string;
  repostComment?: string;
  repostAuthorCredit?: CommunityRepostCredit;
  poll?: PostPollData;
  status?: "published" | "scheduled" | "draft";
  scheduledAt?: string;
  comments: CommunityComment[];
  reports: number;
  createdAt: string;
  updatedAt?: string;
}

export interface CommunityStory {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  authorVerified?: boolean;
  mediaType: "image" | "video" | "text";
  mediaUrl?: string;
  textOverlay?: string;
  bgGradient?: string;
  visualEffect?: string;
  audioTrack?: CommunityAudioTrack;
  durationSec?: number;
  stickerEmoji?: string;
  poll?: StoryStickerPoll;
  questionBox?: StoryStickerQuestion;
  countdown?: StoryStickerCountdown;
  reactions?: Record<string, string>;
  viewers: string[];
  likes: string[];
  createdAt: string;
  expiresAt: string;
}

export interface DigiChatMessage {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  mediaUrl?: string;
  replyToId?: string;
  replyToText?: string;
  reactions?: Record<string, string>;
  createdAt: string;
  read: boolean;
}

export interface CommunityNotification {
  id: string;
  recipientId: string;
  actorId: string;
  actorName: string;
  actorHandle: string;
  type:
    | "digilove"
    | "comment"
    | "follow"
    | "follow_request"
    | "digichat"
    | "group"
    | "collab"
    | "live";
  postId?: string;
  groupId?: string;
  previewText?: string;
  read: boolean;
  createdAt: string;
}

/* ============================================================================
   GRUPOS DIGITAIS / PLAY / LIVE / GROWTH / MODERATION / KNOWLEDGE BASE
   ============================================================================ */

export type DigitalGroupCategory =
  | "Tecnologia"
  | "IA"
  | "Música"
  | "Jogos"
  | "Estudos"
  | "Empreendedorismo"
  | "Fotografia"
  | "Design"
  | "Entretenimento"
  | "Criatividade";

export interface DigitalGroupMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderHandle: string;
  senderAvatar?: string;
  text: string;
  mediaUrl?: string;
  replyToText?: string;
  createdAt: string;
}

export interface DigitalGroupEvent {
  id: string;
  title: string;
  description: string;
  dateIso: string;
  attendeeIds: string[];
  createdBy: string;
  createdAt: string;
}

export interface DigitalGroupPoll {
  id: string;
  question: string;
  options: Array<{ id: string; text: string; votes: string[] }>;
  createdBy: string;
  createdAt: string;
}

export interface DigitalGroup {
  id: string;
  name: string;
  description: string;
  category: DigitalGroupCategory;
  visibility: "public" | "private" | "approval";
  avatarUrl?: string;
  coverUrl?: string;
  rules: string[];
  ownerId: string;
  adminIds: string[];
  moderatorIds: string[];
  memberIds: string[];
  pendingIds: string[];
  bannedIds: string[];
  inviteCode: string;
  notices: Array<{ id: string; text: string; authorName: string; createdAt: string }>;
  polls: DigitalGroupPoll[];
  events: DigitalGroupEvent[];
  chatMessages: DigitalGroupMessage[];
  pinnedPostIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DigitalPlayChannel {
  id: string;
  ownerId: string;
  name: string;
  handle: string;
  description: string;
  avatarUrl?: string;
  bannerUrl?: string;
  subscribers: string[];
  createdAt: string;
}

export interface DigitalPlayPlaylist {
  id: string;
  channelId: string;
  ownerId: string;
  title: string;
  videoIds: string[];
  createdAt: string;
}

export interface DigitalPlayVideo {
  id: string;
  channelId: string;
  ownerId: string;
  title: string;
  description: string;
  category: string;
  thumbnailUrl?: string;
  videoUrl: string;
  durationSec: number;
  views: number;
  likes: string[];
  comments: CommunityComment[];
  playlistId?: string;
  createdAt: string;
}

export interface DigitalLiveChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderHandle: string;
  text: string;
  createdAt: string;
}

export interface DigitalLiveSession {
  id: string;
  hostId: string;
  hostName: string;
  hostHandle: string;
  hostAvatar?: string;
  title: string;
  description?: string;
  coverUrl?: string;
  category: string;
  visibility?: "public" | "private";
  inviteCode?: string;
  status: "live" | "scheduled" | "ended";
  scheduledFor?: string;
  viewerIds: string[];
  mutedUserIds: string[];
  bannedUserIds: string[];
  moderatorIds: string[];
  chatMessages: DigitalLiveChatMessage[];
  reactionCounts: Record<string, number>;
  recordingUrl?: string;
  recordingConsent?: boolean;
  startedAt: string;
  endedAt?: string;
}

export interface DigitalChallenge {
  id: string;
  title: string;
  description: string;
  hashtag: string;
  category: string;
  creatorId: string;
  creatorName: string;
  participantIds: string[];
  endsAt: string;
  createdAt: string;
}

export interface ModerationReport {
  id: string;
  targetType: "post" | "comment" | "user" | "group" | "live";
  targetId: string;
  reporterId: string;
  reporterName: string;
  reason: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface ModerationLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetSummary: string;
  createdAt: string;
}

export interface PlatformFeedbackItem {
  id: string;
  authorId: string;
  authorName: string;
  topic: "sugestao" | "bug" | "melhoria" | "grupos";
  text: string;
  votes: string[];
  createdAt: string;
}

export interface CommercialKnowledgeBase {
  updatedAt: string;
  lastSyncedSource?: string;
  platformSlogan: string;
  whatsappDisplay: string;
  whatsappNumber: string;
  phDigitalArtes: {
    siteUrl: string;
    slogan: string;
    notes: string;
    services: Array<{ name: string; category: string; description: string; price: string }>;
    combos: Array<{ code: string; name: string; tagline: string; itemsText: string; total: string }>;
  };
  phPrompt: {
    siteUrl: string;
    description: string;
    collections: Array<{ id: number; name: string; category: string; prompts: number; price: string }>;
    combos: Array<{ code: string; name: string; tagline: string; itemsText: string; total: string }>;
  };
}

export interface VerifiedRequirementsConfig {
  minFollowers: number;
  minPosts: number;
  requireAvatarAndBio: boolean;
  requireNoReports: boolean;
}

export interface CreatorProfileReviewItem {
  userId: string;
  name: string;
  handle: string;
  email: string;
  bio: string;
  roleTag?: string;
  avatarUrl?: string;
  plan: SubscriptionPlanTier;
  verified: boolean;
  isOfficial: boolean;
  suspended: boolean;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  shortsCount: number;
  openReportsCount: number;
  hasAvatar: boolean;
  hasBio: boolean;
  hasHandle: boolean;
  profileComplete: boolean;
  metCount: number;
  totalRequirements: number;
  eligibleForVerified: boolean;
  requirements: Array<{ key: string; label: string; met: boolean; current: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  attachmentName?: string;
  attachmentPreview?: string;
  createdAt: string;
}

export interface ChatConversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
  createdAt: string;
}

/* ============================================================================
   ESTUDO DIGITAL & FERRAMENTAS EXTRAS TYPES
   ============================================================================ */

export type PhotoBlendMode =
  | "source-over"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten";

export type PhotoFilterPresetId =
  | "original"
  | "retrato"
  | "cinematografico"
  | "vintage"
  | "pb"
  | "hdr"
  | "paisagem"
  | "retro"
  | "moderno";

export interface PhotoAdjustments {
  brightness: number; // -100 to 100
  contrast: number; // -100 to 100
  exposure: number; // -100 to 100
  saturation: number; // -100 to 100
  temperature: number; // -100 to 100
  hue: number; // -180 to 180
  sharpness: number; // 0 to 100
  shadows: number; // -100 to 100
  highlights: number; // -100 to 100
  curvesContrast: number; // -50 to 50
  levelsBlack: number; // 0 to 80
  levelsWhite: number; // 175 to 255
  colorBalanceR: number; // -50 to 50
  colorBalanceG: number; // -50 to 50
  colorBalanceB: number; // -50 to 50
  blur: number; // 0 to 20
  vignette: number; // 0 to 100
  grain: number; // 0 to 80
  lightGlow: number; // 0 to 100
  textureOverlay: "none" | "paper" | "halftone" | "grid";
  preset: PhotoFilterPresetId;
}

export interface PhotoLayer {
  id: string;
  name: string;
  type: "image" | "text" | "shape" | "paint";
  visible: boolean;
  locked: boolean;
  opacity: number; // 0 to 1
  blendMode: PhotoBlendMode;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  skewX: number; // -0.6 to 0.6
  skewY: number; // -0.6 to 0.6
  flipH: boolean;
  flipV: boolean;
  shadowBlur: number;
  shadowColor: string;
  reflectionAlpha: number; // 0 to 0.5
  maskInverted?: boolean;
  // Type-specific fields
  imageDataUrl?: string;
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  textColor?: string;
  textBg?: string;
  shapeKind?: "rect" | "circle" | "pill" | "line";
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  adjustments?: PhotoAdjustments;
}

export interface PhotoProjectData {
  id: string;
  name: string;
  width: number;
  height: number;
  backgroundColor: string;
  layers: PhotoLayer[];
  updatedAt: string;
  thumbnailDataUrl?: string;
}

export type VideoTimelineTrackType = "video" | "overlay" | "text" | "audio";

export type VideoTransitionType =
  | "none"
  | "fade"
  | "wipe"
  | "zoom"
  | "flash"
  | "slide_up"
  | "slide_left";

export type VideoKenBurnsPreset = "none" | "zoom_in" | "zoom_out" | "pan_left" | "pan_right";

export interface VideoKeyframe {
  timeOffsetSec: number;
  opacity: number;
  scale: number;
  x: number;
  y: number;
}

export interface VideoTimelineClip {
  id: string;
  track: VideoTimelineTrackType;
  name: string;
  mediaType: "image" | "video" | "audio" | "text" | "subtitle";
  startTimeSec: number;
  durationSec: number;
  trimStartSec: number;
  speed: number; // 0.25 to 4
  volume: number; // 0 to 1.5
  muted: boolean;
  noiseReduction?: boolean;
  audioFadeInSec?: number;
  audioFadeOutSec?: number;
  transitionIn: VideoTransitionType;
  transitionOut: VideoTransitionType;
  kenBurns?: VideoKenBurnsPreset;
  filterPreset: PhotoFilterPresetId;
  opacity: number;
  scale: number;
  x: number;
  y: number;
  keyframes?: VideoKeyframe[];
  // Media/Text payloads
  srcDataUrl?: string;
  textContent?: string;
  textStyle?: "bold" | "subtitle" | "lower_third" | "neon" | "badge" | "viral_yellow";
  textColor?: string;
  textBgColor?: string;
  fontSize?: number;
  fontFamily?: string;
}

export interface SubtitleSegment {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface VideoEditorProjectData {
  id: string;
  name: string;
  aspectRatio: "16:9" | "9:16" | "1:1";
  resolution: VideoResolutionId;
  fps: 24 | 30 | 60;
  backgroundColor: string;
  clips: VideoTimelineClip[];
  updatedAt: string;
  thumbnailDataUrl?: string;
}

export interface EstudoProjectRecord {
  id: string;
  ownerId: string;
  kind: "photo" | "video";
  name: string;
  updatedAt: string;
  thumbnailDataUrl?: string;
  data: PhotoProjectData | VideoEditorProjectData;
}

export interface BrandKitData {
  id: string;
  ownerId: string;
  name: string;
  tagline: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  backgroundHex: string;
  displayFont: string;
  bodyFont: string;
  logoDataUrl?: string;
  updatedAt: string;
}

export interface HandoffMediaPayload {
  id: string;
  title: string;
  mediaType: "image" | "video" | "audio" | "subtitles";
  dataUrl?: string;
  subtitles?: SubtitleSegment[];
  target: "photo_studio" | "video_editor" | "bg_remover" | "audio_studio" | "thumbnail";
}

export const STUDIO_IMAGE_PATHS = {
  mascot: new URL("../assets/images/ia_digital_official_mascot.jpg", import.meta.url).href,
  heroTech: new URL("../assets/images/hero_studio_tech_1798008020006.jpg", import.meta.url).href,
  ebookCover: new URL("../assets/images/ebook_studio_cover_1798008022051.jpg", import.meta.url).href,
  videoSuite: new URL("../assets/images/video_suite_visual_1798008021346.jpg", import.meta.url).href,
  robotCenterpiece: new URL("../assets/images/ia_digital_official_mascot.jpg", import.meta.url).href,
};
