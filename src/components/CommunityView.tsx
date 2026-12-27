import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Ban,
  BarChart3,
  Bell,
  Bookmark,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Compass,
  Copy,
  Crown,
  ExternalLink,
  Film,
  Flag,
  Flame,
  Grid3X3,
  Heart,
  Home,
  Image as ImageIcon,
  Languages,
  Layers,
  Link2,
  Lock,
  MapPin,
  MessageCircle,
  Moon,
  Music2,
  Pause,
  Pencil,
  Play,
  PlusSquare,
  Radio,
  Repeat2,
  Search,
  Send,
  Share2,
  Shield,
  ShieldCheck,
  Smile,
  Sparkles,
  Sun,
  Trash2,
  TrendingUp,
  Tv,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from "lucide-react";
import {
  STUDIO_IMAGE_PATHS,
  type CommunityAudioSource,
  type CommunityNotification,
  type CommunityPost,
  type CommunityPrivacySettings,
  type CommunityProfile,
  type DigiChatMessage,
  type DigiLoveReactionType,
  type LibraryItem,
  type StoryHighlight,
  type UserAccountState,
  type UserAchievementUnlock,
} from "../types/studio";
import { safeFetchJson } from "../lib/api";
import {
  getAudioEmbedUrl,
  getAudioOpenUrl,
  getAudioSourceLabel,
  parseAudioTrackLink,
} from "../lib/audioLink";
import {
  formatCommunityNotificationText,
  getBrowserNotificationPermission,
  isInsideEmbeddedFrame,
  loadNotificationsEnabledPref,
  playNotificationChime,
  requestBrowserNotificationPermission,
  saveNotificationsEnabledPref,
  sendBrowserNotification,
  type BrowserNotificationPermission,
} from "../lib/notifications";
import {
  deletePersistedPost,
  loadDeletedPostIds,
  loadPersistedPosts,
  loadPersistedProfiles,
  mergePosts,
  mergeProfiles,
  savePersistedPost,
  savePersistedPosts,
  savePersistedProfile,
  savePersistedProfiles,
} from "../lib/persistentDb";
import {
  deletePostFromCloud,
  fetchCloudPosts,
  fetchCloudProfiles,
  syncPostToCloud,
  syncProfileToCloud,
  toggleCloudLikeAtomic,
} from "../lib/cloudSync";
import { auth, isFirebaseAdminUser, subscribeFirebaseAuth } from "../lib/firebase";
import {
  COMMUNITY_OFFICIAL_RULES,
  COMMUNITY_VISUAL_EFFECTS,
  getVisualEffectPreset,
  getVisualEffectStyle,
} from "../lib/communityEffects";
import { CloudSyncButton } from "./CloudSyncButton";
import { CommunityStories } from "./CommunityStories";
import { GroupsHubSection } from "./groups/GroupsHubSection";
import { DigitalPlaySection } from "./groups/DigitalPlaySection";
import { DigitalLiveSection } from "./groups/DigitalLiveSection";
import { DigitalGrowthSection } from "./groups/DigitalGrowthSection";
import { DigitalMatchSection } from "./community/DigitalMatchSection";
import { CollectiveGallerySection } from "./community/CollectiveGallerySection";
import { RepostModal } from "./community/RepostModal";
import { DigitalWikiSection } from "./community/DigitalWikiSection";
import { DigitalRemixSection } from "./community/DigitalRemixSection";
import { DigitalTranslationSection, TranslationControl } from "./community/TranslationControl";
import { AnimatedCounter } from "./fx/AnimatedCounter";

const OFFICIAL_COMMUNITY_USER_ID = "official-ia-digital";

export type CommunitySection =
  | "feed"
  | "shorts"
  | "explore"
  | "search"
  | "groups"
  | "play"
  | "live"
  | "match"
  | "gallery"
  | "wiki"
  | "remix"
  | "translate"
  | "ranking"
  | "insights"
  | "connections"
  | "digichat"
  | "notifications"
  | "profile";

const DIGILOVE_OPTIONS: Array<{ id: DigiLoveReactionType; label: string; emoji: string }> = [
  { id: "gostei", label: "Gostei", emoji: "👍" },
  { id: "adorei", label: "Adorei", emoji: "❤️" },
  { id: "incrivel", label: "Incrível", emoji: "🤩" },
  { id: "apoio", label: "Apoio", emoji: "💙" },
];

interface CommunityViewProps {
  account: UserAccountState;
  library: LibraryItem[];
  onNavigateAccount: () => void;
  onOpenAuthModal?: (afterAuth?: () => void) => void;
  onBackToPlatform?: () => void;
  onProfileUpdated?: (profile: CommunityProfile) => void;
  initialProfileId?: string;
  initialSection?: CommunitySection;
  initialLiveId?: string;
  initialLiveInviteCode?: string;
  onConsumeInitialView?: () => void;
}

interface BootstrapResponse {
  myProfile: CommunityProfile | null;
  personalProfile?: CommunityProfile | null;
  officialProfile?: CommunityProfile | null;
  profiles: CommunityProfile[];
  posts: CommunityPost[];
  unreadNotifications: number;
  unreadMessages: number;
}

const CATEGORIES = ["Todas", "Imagens", "Sites", "Capas", "Vídeos", "Textos"];

const COVER_SWATCHES = [
  "#0b3ba8",
  "#1e293b",
  "#0f766e",
  "#4338ca",
  "#7c3aed",
  "#be123c",
  "#0284c7",
  "#b45309",
];

const ROLE_SUGGESTIONS = [
  "Criador Digital",
  "Designer IA",
  "Editor de Vídeos",
  "Dev Web",
  "Social Media",
  "Empreendedor Digital",
];

const SKILL_SUGGESTIONS = [
  "Design IA",
  "Edição 4K",
  "Criação de Sites",
  "Ebooks & Textos",
  "Social Media",
  "Branding",
  "Motion / Shorts",
  "Tráfego & Vendas",
];

function sendYouTubeCommand(
  iframe: HTMLIFrameElement | null | undefined,
  func: "playVideo" | "pauseVideo" | "mute" | "unMute",
): void {
  try {
    iframe?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func, args: [] }),
      "*",
    );
  } catch {
    // ignore cross-origin postMessage failures
  }
}

const COMMUNITY_CACHE_KEY = "ia_digital_community_cache_v1";

interface CommunitySnapshotCache {
  profiles: CommunityProfile[];
  posts: CommunityPost[];
  officialProfile: CommunityProfile | null;
  personalProfile: CommunityProfile | null;
}

function loadCommunityCache(): CommunitySnapshotCache | null {
  try {
    const raw = window.localStorage.getItem(COMMUNITY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CommunitySnapshotCache>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      officialProfile: parsed.officialProfile || null,
      personalProfile: parsed.personalProfile || null,
    };
  } catch {
    return null;
  }
}

function saveCommunityCache(data: CommunitySnapshotCache): void {
  try {
    // Only cache safe metadata / server media URLs (avoid overflowing localStorage with huge inline base64 videos)
    const compactPosts = data.posts.slice(0, 60).map((p) => ({
      ...p,
      videoUrl: p.videoUrl && p.videoUrl.startsWith("data:") ? undefined : p.videoUrl,
      previewImage:
        p.previewImage && p.previewImage.startsWith("data:") && p.previewImage.length > 180_000
          ? undefined
          : p.previewImage,
      authorAvatar:
        p.authorAvatar && p.authorAvatar.startsWith("data:") && p.authorAvatar.length > 90_000
          ? undefined
          : p.authorAvatar,
    }));
    const compactProfiles = data.profiles.map((prof) => ({
      ...prof,
      avatarUrl:
        prof.avatarUrl && prof.avatarUrl.startsWith("data:") && prof.avatarUrl.length > 90_000
          ? undefined
          : prof.avatarUrl,
      coverImageUrl:
        prof.coverImageUrl && prof.coverImageUrl.startsWith("data:") && prof.coverImageUrl.length > 120_000
          ? undefined
          : prof.coverImageUrl,
    }));
    const payload: CommunitySnapshotCache = {
      profiles: compactProfiles,
      posts: compactPosts,
      officialProfile: data.officialProfile
        ? compactProfiles.find((p) => p.userId === data.officialProfile?.userId) || data.officialProfile
        : null,
      personalProfile: data.personalProfile
        ? compactProfiles.find((p) => p.userId === data.personalProfile?.userId) || data.personalProfile
        : null,
    };
    const serialized = JSON.stringify(payload);
    if (serialized.length < 2_200_000) {
      window.localStorage.setItem(COMMUNITY_CACHE_KEY, serialized);
    }
  } catch {
    // ignore storage quota errors
  }
}

function toSafeHttpUrl(raw?: string): string | null {
  const trimmed = (raw || "").trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getSavedPostsKey(userId?: string | null): string {
  return userId ? `ia_digital_saved_posts_${userId}` : "ia_digital_saved_posts_guest";
}

function loadSavedPostIds(userId?: string | null): string[] {
  try {
    const raw = window.localStorage.getItem(getSavedPostsKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - Date.parse(iso);
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return "agora";
  if (mins < 60) return `há ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `há ${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `há ${days}d`;
  return new Date(iso).toLocaleDateString("pt-BR");
}

function resizeImageFileToDataUrl(file: File, maxSize: number, quality = 0.84): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Falha ao ler arquivo."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Imagem inválida."));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function AvatarCircle({
  name,
  avatarUrl,
  size = "md",
  showOnline,
}: {
  name: string;
  avatarUrl?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  showOnline?: boolean;
}) {
  const sizeClass =
    size === "xs"
      ? "h-6 w-6 text-[10px]"
      : size === "sm"
      ? "h-9 w-9 text-xs"
      : size === "md"
      ? "h-11 w-11 text-sm"
      : size === "lg"
      ? "h-16 w-16 text-lg"
      : "h-24 w-24 text-2xl";
  const initial = (name || "U").trim().charAt(0).toUpperCase();

  return (
    <div className={`relative shrink-0 ${sizeClass}`}>
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={name}
          className="h-full w-full rounded-full border border-[#dbe6f5] object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-[#0b3ba8] to-[#2563eb] font-display font-extrabold text-white">
          {initial}
        </div>
      )}
      {showOnline && (
        <span
          title="Online na Comunidade Digital"
          className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500"
        />
      )}
    </div>
  );
}

export function CommunityView({
  account,
  library,
  onNavigateAccount,
  onOpenAuthModal,
  onBackToPlatform,
  onProfileUpdated,
  initialProfileId,
  initialSection,
  initialLiveId,
  initialLiveInviteCode,
  onConsumeInitialView,
}: CommunityViewProps) {
  const [section, setSection] = useState<CommunitySection>(
    initialLiveId ? "live" : initialSection || "feed",
  );
  const [pendingLiveTarget, setPendingLiveTarget] = useState<{
    liveId: string;
    inviteCode?: string;
  } | null>(() =>
    initialLiveId ? { liveId: initialLiveId, inviteCode: initialLiveInviteCode } : null,
  );
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [feedMode, setFeedMode] = useState<"for_you" | "following" | "recent" | "featured">("for_you");
  const [repostTargetPost, setRepostTargetPost] = useState<CommunityPost | null>(null);
  const [repostSubmitting, setRepostSubmitting] = useState(false);
  const [category, setCategory] = useState("Todas");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "error" | "ok"; text: string } | null>(null);

  const initialCache = useMemo(() => loadCommunityCache(), []);
  const [myProfile, setMyProfile] = useState<CommunityProfile | null>(null);
  const [personalProfile, setPersonalProfile] = useState<CommunityProfile | null>(
    initialCache?.personalProfile || null,
  );
  const [officialProfile, setOfficialProfile] = useState<CommunityProfile | null>(
    initialCache?.officialProfile || null,
  );
  const [profiles, setProfiles] = useState<CommunityProfile[]>(initialCache?.profiles || []);
  const [posts, setPosts] = useState<CommunityPost[]>(initialCache?.posts || []);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const [viewedProfileId, setViewedProfileId] = useState<string>(initialProfileId || "");

  const canActInCommunity = Boolean(account.authenticated || account.isCreator);
  const isViewingOfficialProfile =
    section === "profile" && viewedProfileId === OFFICIAL_COMMUNITY_USER_ID;
  const actAsOfficial = Boolean(
    account.isCreator &&
      (isViewingOfficialProfile || (!personalProfile && !account.user?.id)),
  );
  const activeProfileIdentity = actAsOfficial
    ? officialProfile || myProfile
    : myProfile || personalProfile;
  const activeActorId = actAsOfficial
    ? OFFICIAL_COMMUNITY_USER_ID
    : activeProfileIdentity?.userId || account.user?.id || "";

  const [savedPostIds, setSavedPostIds] = useState<string[]>(() =>
    loadSavedPostIds(account.user?.id),
  );
  const [heartBurstId, setHeartBurstId] = useState("");

  const [communityThemeMode, setCommunityThemeMode] = useState<"light" | "dark">(() =>
    typeof window !== "undefined" && window.localStorage.getItem("ia_digital_groups_theme") === "dark"
      ? "dark"
      : "light",
  );
  const isDark = communityThemeMode === "dark";
  const toggleCommunityTheme = () => {
    setCommunityThemeMode((cur) => {
      const next = cur === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem("ia_digital_groups_theme", next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  const [digiLoveMenuFor, setDigiLoveMenuFor] = useState<string | null>(null);
  const [likersModalPost, setLikersModalPost] = useState<CommunityPost | null>(null);
  const [replyingToComment, setReplyingToComment] = useState<{ postId: string; commentId: string } | null>(null);
  const [replyInput, setReplyInput] = useState("");
  const [highlightViewer, setHighlightViewer] = useState<StoryHighlight | null>(null);
  const [highlightStoryIndex, setHighlightStoryIndex] = useState(0);
  const viewedShortIdsRef = useRef<Set<string>>(new Set());

  const [profileGridTab, setProfileGridTab] = useState<"posts" | "shorts" | "saved">("posts");
  const [followListModal, setFollowListModal] = useState<"followers" | "following" | null>(null);
  const [detailPost, setDetailPost] = useState<CommunityPost | null>(null);

  const [shortsIndex, setShortsIndex] = useState(0);
  const [shortsMuted, setShortsMuted] = useState(false);
  const [shortsPaused, setShortsPaused] = useState(false);
  const [shortsCommentsOpen, setShortsCommentsOpen] = useState(false);
  const [shortsAudioOpen, setShortsAudioOpen] = useState(false);
  const [shortsAudioReloadKey, setShortsAudioReloadKey] = useState(0);
  const [shortsAutoplayBlockedSound, setShortsAutoplayBlockedSound] = useState(false);
  const [expandedAudioFor, setExpandedAudioFor] = useState<Record<string, boolean>>({});
  const [autoplayAudioFor, setAutoplayAudioFor] = useState<Record<string, boolean>>({});
  const shortsVideoRef = useRef<HTMLVideoElement | null>(null);
  const shortsAudioIframeRef = useRef<HTMLIFrameElement | null>(null);
  const postAudioIframeRefs = useRef<Record<string, HTMLIFrameElement | null>>({});

  const [copiedCommunityLink, setCopiedCommunityLink] = useState(false);

  const [openCommentsFor, setOpenCommentsFor] = useState<Record<string, boolean>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [busyActionId, setBusyActionId] = useState("");

  const [showPublish, setShowPublish] = useState(false);
  const [pubActorUserId, setPubActorUserId] = useState("");
  const [pubMediaType, setPubMediaType] = useState<"image" | "video">("image");
  const [selectedLibraryId, setSelectedLibraryId] = useState("");
  const [pubTitle, setPubTitle] = useState("");
  const [pubDesc, setPubDesc] = useState("");
  const [pubCat, setPubCat] = useState("Imagens");
  const [pubLocation, setPubLocation] = useState("");
  const [pubTagsText, setPubTagsText] = useState("");
  const [pubGroupId, setPubGroupId] = useState("");
  const [pubStatusMode, setPubStatusMode] = useState<"published" | "scheduled" | "draft">("published");
  const [pubScheduledAt, setPubScheduledAt] = useState("");
  const [pubCollabUserId, setPubCollabUserId] = useState("");
  const [pubPollEnabled, setPubPollEnabled] = useState(false);
  const [pubPollQuestion, setPubPollQuestion] = useState("");
  const [pubPollOptions, setPubPollOptions] = useState<string[]>(["", ""]);
  const [pubPreviewImg, setPubPreviewImg] = useState<string | undefined>(undefined);
  const [pubVideoUrl, setPubVideoUrl] = useState<string | undefined>(undefined);
  const [pubVisualEffect, setPubVisualEffect] = useState<string>("normal");
  const [pubAudioSource, setPubAudioSource] = useState<CommunityAudioSource>("original");
  const [pubAudioUrl, setPubAudioUrl] = useState("");
  const [pubAudioTitle, setPubAudioTitle] = useState("");
  const [pubAudioArtist, setPubAudioArtist] = useState("");
  const [pubKeepOriginalSound, setPubKeepOriginalSound] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const publishImgRef = useRef<HTMLInputElement | null>(null);
  const publishVideoRef = useRef<HTMLInputElement | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [serverSearchPosts, setServerSearchPosts] = useState<CommunityPost[] | null>(null);

  const [connTab, setConnTab] = useState<"discover" | "following" | "followers">("discover");
  const [connFilter, setConnFilter] = useState("");

  const [allMessages, setAllMessages] = useState<DigiChatMessage[]>([]);
  const [activeChatUserId, setActiveChatUserId] = useState("");
  const [chatThread, setChatThread] = useState<DigiChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState("");
  const [chatMediaPreview, setChatMediaPreview] = useState<string | undefined>(undefined);
  const [chatReplyTo, setChatReplyTo] = useState<{ id: string; text: string } | null>(null);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [chatError, setChatError] = useState("");
  const [chatSearch, setChatSearch] = useState("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatMediaInputRef = useRef<HTMLInputElement | null>(null);

  const [notifications, setNotifications] = useState<CommunityNotification[]>([]);
  const [remixTargetPostId, setRemixTargetPostId] = useState<string | null>(null);
  const [browserNotifPerm, setBrowserNotifPerm] = useState<BrowserNotificationPermission>(() =>
    getBrowserNotificationPermission(),
  );
  const [browserNotifEnabled, setBrowserNotifEnabled] = useState<boolean>(() =>
    loadNotificationsEnabledPref(),
  );

  const [editingPost, setEditingPost] = useState<CommunityPost | null>(null);
  const [editPostTitle, setEditPostTitle] = useState("");
  const [editPostDesc, setEditPostDesc] = useState("");
  const [editPostCat, setEditPostCat] = useState("Imagens");
  const [editPostLocation, setEditPostLocation] = useState("");
  const [editPostTags, setEditPostTags] = useState("");
  const [editPostVisualEffect, setEditPostVisualEffect] = useState("normal");
  const [editPostAudioSource, setEditPostAudioSource] = useState<CommunityAudioSource>("original");
  const [editPostAudioUrl, setEditPostAudioUrl] = useState("");
  const [editPostAudioTitle, setEditPostAudioTitle] = useState("");
  const [editPostAudioArtist, setEditPostAudioArtist] = useState("");
  const [editPostKeepOriginalSound, setEditPostKeepOriginalSound] = useState(true);
  const [savingPostEdit, setSavingPostEdit] = useState(false);
  const [confirmDeletePost, setConfirmDeletePost] = useState<CommunityPost | null>(null);
  const [deletingPost, setDeletingPost] = useState(false);

  const [showEditProfile, setShowEditProfile] = useState(false);
  const [editName, setEditName] = useState("");
  const [editHandle, setEditHandle] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editRoleTag, setEditRoleTag] = useState("");
  const [editWebsiteUrl, setEditWebsiteUrl] = useState("");
  const [editInstagram, setEditInstagram] = useState("");
  const [editYoutube, setEditYoutube] = useState("");
  const [editWhatsapp, setEditWhatsapp] = useState("");
  const [editSkills, setEditSkills] = useState<string[]>([]);
  const [editSkillDraft, setEditSkillDraft] = useState("");
  const [editProfileTheme, setEditProfileTheme] = useState<"classic" | "ocean" | "dark_pro" | "sunset">("classic");
  const [editLocation, setEditLocation] = useState("");
  const [editPinnedNote, setEditPinnedNote] = useState("");
  const [editCoverHex, setEditCoverHex] = useState("#0b3ba8");
  const [editCoverImageUrl, setEditCoverImageUrl] = useState<string | undefined>(undefined);
  const [editAvatarUrl, setEditAvatarUrl] = useState<string | undefined>(undefined);
  const [editPrivacy, setEditPrivacy] = useState<CommunityPrivacySettings>({
    isPrivate: false,
    allowMessagesFrom: "everyone",
    allowComments: true,
    showActiveStatus: true,
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaveFeedback, setProfileSaveFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const loadedEditProfileKeyRef = useRef("");
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const quickAvatarRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const quickCoverRef = useRef<HTMLInputElement | null>(null);

  const showNotice = useCallback((type: "error" | "ok", text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((cur) => (cur?.text === text ? null : cur));
    }, 4500);
  }, []);

  useEffect(() => {
    setSavedPostIds(loadSavedPostIds(account.user?.id));
  }, [account.user?.id]);

  const toggleSaveBookmark = (postId: string) => {
    setSavedPostIds((prev) => {
      const exists = prev.includes(postId);
      const next = exists ? prev.filter((id) => id !== postId) : [postId, ...prev];
      try {
        window.localStorage.setItem(getSavedPostsKey(account.user?.id), JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const [serverRes, localProfiles, localPosts, deletedIds] = await Promise.all([
        safeFetchJson<BootstrapResponse>("/api/community/bootstrap").catch(() => null),
        loadPersistedProfiles(),
        loadPersistedPosts(),
        loadDeletedPostIds(),
      ]);

      const serverProfiles = serverRes?.profiles || [];
      const serverPosts = serverRes?.posts || [];

      let cloudProfiles: CommunityProfile[] = [];
      let cloudPosts: CommunityPost[] = [];
      if (auth.currentUser) {
        try {
          [cloudProfiles, cloudPosts] = await Promise.all([
            fetchCloudProfiles(),
            fetchCloudPosts(),
          ]);
        } catch {
          // keep local/server data if cloud read fails transiently
        }
      }

      const combinedLocalAndCloudProfiles = mergeProfiles(cloudProfiles, localProfiles, false);
      const profileMerge = mergeProfiles(serverProfiles, combinedLocalAndCloudProfiles.merged, true);
      const mergedProfiles = profileMerge.merged;

      const combinedLocalAndCloudPosts = mergePosts(cloudPosts, localPosts, deletedIds);
      const postMerge = mergePosts(serverPosts, combinedLocalAndCloudPosts.merged, deletedIds);
      const mergedPosts = postMerge.merged;

      const nextOfficial =
        mergedProfiles.find((p) => p.userId === OFFICIAL_COMMUNITY_USER_ID) ||
        serverRes?.officialProfile ||
        null;
      const myCandidateId =
        serverRes?.personalProfile?.userId ||
        (serverRes?.myProfile && serverRes.myProfile.userId !== OFFICIAL_COMMUNITY_USER_ID
          ? serverRes.myProfile.userId
          : null) ||
        (account.user?.id && account.user.id !== OFFICIAL_COMMUNITY_USER_ID
          ? account.user.id
          : null);
      const nextPersonal =
        (myCandidateId ? mergedProfiles.find((p) => p.userId === myCandidateId) : null) ||
        serverRes?.personalProfile ||
        (serverRes?.myProfile && serverRes.myProfile.userId !== OFFICIAL_COMMUNITY_USER_ID
          ? serverRes.myProfile
          : null) ||
        (account.isCreator
          ? mergedProfiles.find((p) => p.userId !== OFFICIAL_COMMUNITY_USER_ID) || null
          : null);
      const nextMyProfile =
        (serverRes?.myProfile
          ? mergedProfiles.find((p) => p.userId === serverRes.myProfile?.userId) ||
            serverRes.myProfile
          : null) || nextPersonal;

      setMyProfile(nextMyProfile);
      setPersonalProfile(nextPersonal);
      setOfficialProfile(nextOfficial);
      setProfiles(mergedProfiles);
      setPosts(mergedPosts);
      if (serverRes) {
        setUnreadNotifications(serverRes.unreadNotifications || 0);
        setUnreadMessages(serverRes.unreadMessages || 0);
      }
      saveCommunityCache({
        profiles: mergedProfiles,
        posts: mergedPosts,
        officialProfile: nextOfficial,
        personalProfile: nextPersonal,
      });
      void savePersistedProfiles(mergedProfiles);
      void savePersistedPosts(mergedPosts);

      // Silently re-sync any newer local/cloud profiles and missing posts back to server
      if (account.authenticated || account.isCreator) {
        for (const prof of profileMerge.toSyncToServer.slice(0, 5)) {
          const isOwned =
            prof.userId === account.user?.id ||
            (account.isCreator && prof.userId === OFFICIAL_COMMUNITY_USER_ID) ||
            account.isCreator;
          if (!isOwned) continue;
          void safeFetchJson<{ profile: CommunityProfile }>("/api/community/profile", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              targetUserId: prof.userId,
              name: prof.name,
              handle: prof.handle,
              bio: prof.bio,
              roleTag: prof.roleTag || "",
              websiteUrl: prof.websiteUrl || "",
              instagramHandle: prof.instagramHandle || "",
              youtubeUrl: prof.youtubeUrl || "",
              whatsappNumber: prof.whatsappNumber || "",
              skills: prof.skills || [],
              profileTheme: prof.profileTheme || "classic",
              location: prof.location || "",
              pinnedNote: prof.pinnedNote || "",
              coverHex: prof.coverHex,
              coverImageUrl: prof.coverImageUrl ?? null,
              avatarUrl: prof.avatarUrl ?? null,
              privacy: prof.privacy,
            }),
          }).catch(() => undefined);
        }
        for (const missingPost of postMerge.missingOnServer.slice(0, 10)) {
          const canRestore =
            account.isCreator ||
            (account.user?.id && missingPost.authorId === account.user.id);
          if (!canRestore) continue;
          void safeFetchJson<{ post: CommunityPost }>("/api/community", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: missingPost.id,
              createdAt: missingPost.createdAt,
              title: missingPost.title,
              description: missingPost.description,
              category: missingPost.category,
              kind: missingPost.kind,
              mediaType: missingPost.mediaType,
              location: missingPost.location,
              tags: missingPost.tags,
              previewImage: missingPost.previewImage,
              videoUrl: missingPost.videoUrl,
              audioTrack: missingPost.audioTrack,
              actAsUserId: missingPost.authorId,
            }),
          }).catch(() => undefined);
        }
      }

      // If Google Cloud is connected, push only owned/admin newer edits/posts up to Firestore
      if (auth.currentUser?.emailVerified) {
        const isCloudAdmin = isFirebaseAdminUser(auth.currentUser);
        const editableProfiles = [
          nextPersonal,
          ...(isCloudAdmin ? [nextOfficial] : []),
        ].filter((p): p is CommunityProfile => Boolean(p));
        for (const prof of editableProfiles) {
          const canWriteProf =
            isCloudAdmin || (account.user?.id && prof.userId === account.user.id);
          if (!canWriteProf) continue;
          const cloudProf = cloudProfiles.find((cp) => cp.userId === prof.userId);
          const localTs = Date.parse(prof.updatedAt || "") || 0;
          const cloudTs = Date.parse(cloudProf?.updatedAt || "") || 0;
          if (!cloudProf || localTs > cloudTs) {
            void syncProfileToCloud(prof).catch(() => undefined);
          }
        }
        for (const post of mergedPosts.slice(0, 20)) {
          const isMine =
            isCloudAdmin ||
            (account.user?.id && post.authorId === account.user.id);
          if (isMine && !cloudPosts.some((cp) => cp.id === post.id)) {
            void syncPostToCloud(post).catch(() => undefined);
          }
        }
      }
    } catch {
      // keep cached/IndexedDB data intact on transient errors
    } finally {
      setLoading(false);
    }
  }, [account.authenticated, account.isCreator, account.user?.id]);

  // Hydrate immediately from IndexedDB so edits and full Shorts appear in 0ms
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [localProfiles, localPosts, deletedIds] = await Promise.all([
        loadPersistedProfiles(),
        loadPersistedPosts(),
        loadDeletedPostIds(),
      ]);
      if (cancelled) return;
      if (localProfiles.length > 0) {
        setProfiles((prev) => mergeProfiles(prev, localProfiles).merged);
        const off = localProfiles.find((p) => p.userId === OFFICIAL_COMMUNITY_USER_ID);
        if (off) setOfficialProfile((cur) => cur || off);
        const pers = account.user?.id
          ? localProfiles.find((p) => p.userId === account.user?.id)
          : localProfiles.find((p) => p.userId !== OFFICIAL_COMMUNITY_USER_ID);
        if (pers) setPersonalProfile((cur) => cur || pers);
      }
      if (localPosts.length > 0) {
        setPosts((prev) => mergePosts(prev, localPosts, deletedIds).merged);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [account.user?.id]);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  // Re-sync automatically whenever Google Cloud Sync signs in
  useEffect(() => {
    let initialized = false;
    const unsub = subscribeFirebaseAuth((user) => {
      if (!initialized) {
        initialized = true;
        return;
      }
      if (user) {
        void loadBootstrap();
      }
    });
    return unsub;
  }, [loadBootstrap]);

  useEffect(() => {
    if (!initialProfileId && !initialSection && !initialLiveId) return;
    if (initialProfileId) {
      setViewedProfileId(initialProfileId);
      setProfileGridTab("posts");
    }
    if (initialLiveId) {
      setPendingLiveTarget({ liveId: initialLiveId, inviteCode: initialLiveInviteCode });
      setSection("live");
    } else if (initialSection) {
      setSection(initialSection);
    }
    onConsumeInitialView?.();
  }, [
    initialProfileId,
    initialSection,
    initialLiveId,
    initialLiveInviteCode,
    account.isCreator,
    onConsumeInitialView,
  ]);

  useEffect(() => {
    if (!detailPost) return;
    const updated = posts.find((p) => p.id === detailPost.id);
    if (updated) setDetailPost(updated);
  }, [posts, detailPost]);

  const loadNotifications = useCallback(async () => {
    if (!canActInCommunity) return;
    try {
      const qs = actAsOfficial ? `?actAsUserId=${OFFICIAL_COMMUNITY_USER_ID}` : "";
      const data = await safeFetchJson<{
        notifications: CommunityNotification[];
        unreadCount?: number;
      }>(`/api/community/notifications${qs}`);
      const list = data.notifications || [];
      setNotifications(list);
      const nextUnread =
        typeof data.unreadCount === "number"
          ? data.unreadCount
          : list.filter((n) => !n.read).length;
      setUnreadNotifications(nextUnread);
      window.dispatchEvent(
        new CustomEvent("ia-digital:notifications-sync", {
          detail: { unreadCount: nextUnread },
        }),
      );
    } catch {
      // ignore
    }
  }, [canActInCommunity, actAsOfficial]);

  useEffect(() => {
    if (!canActInCommunity) return undefined;
    void loadNotifications();
    const onNewNotif = (ev: Event) => {
      const custom = ev as CustomEvent<{ notifications?: CommunityNotification[] }>;
      const incoming = custom.detail?.notifications || [];
      if (incoming.length === 0) return;
      setNotifications((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const merged = [...incoming.filter((i) => !seen.has(i.id)), ...prev].slice(0, 60);
        const unread = merged.filter((n) => !n.read).length;
        setUnreadNotifications(unread);
        return merged;
      });
    };
    window.addEventListener("ia-digital:new-notification", onNewNotif);
    return () => window.removeEventListener("ia-digital:new-notification", onNewNotif);
  }, [canActInCommunity, section, loadNotifications]);

  const loadMessages = useCallback(
    async (targetId?: string) => {
      if (!canActInCommunity) return;
      try {
        const params = new URLSearchParams();
        if (targetId) params.set("withUserId", targetId);
        if (actAsOfficial) params.set("actAsUserId", OFFICIAL_COMMUNITY_USER_ID);
        const qs = params.toString() ? `?${params.toString()}` : "";
        const data = await safeFetchJson<{
          messages: DigiChatMessage[];
          thread: DigiChatMessage[];
          actingAsUserId?: string;
        }>(`/api/community/messages${qs}`);
        setAllMessages(data.messages || []);
        if (targetId) setChatThread(data.thread || []);
        const actor = data.actingAsUserId || activeActorId;
        if (actor) {
          const unread = (data.messages || []).filter(
            (m) => m.receiverId === actor && !m.read,
          ).length;
          setUnreadMessages(unread);
        }
      } catch (err) {
        if (targetId && err instanceof Error) {
          setChatError(err.message);
        }
      }
    },
    [canActInCommunity, actAsOfficial, activeActorId],
  );

  useEffect(() => {
    if (section === "digichat" && canActInCommunity) {
      void loadMessages(activeChatUserId || undefined);
      const timer = window.setInterval(() => {
        void loadMessages(activeChatUserId || undefined);
      }, 5000);
      return () => window.clearInterval(timer);
    }
    return undefined;
  }, [section, canActInCommunity, activeChatUserId, loadMessages]);

  useEffect(() => {
    if (chatThread.length > 0) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [chatThread.length]);

  useEffect(() => {
    if (section !== "search") return;
    const q = searchQuery.trim();
    if (!q) {
      setServerSearchPosts(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void safeFetchJson<{ posts: CommunityPost[] }>(
        `/api/community?q=${encodeURIComponent(q)}`,
      )
        .then((res) => setServerSearchPosts(res.posts || []))
        .catch(() => {});
    }, 220);
    return () => window.clearTimeout(timer);
  }, [section, searchQuery]);

  const profileMap = useMemo(
    () => new Map(profiles.map((p) => [p.userId, p])),
    [profiles],
  );

  const openCreatorProfile = (userId: string, openEdit = false) => {
    setViewedProfileId(userId);
    setProfileGridTab("posts");
    setShowEditProfile(openEdit);
    setFollowListModal(null);
    setDetailPost(null);
    setSection("profile");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openDigiChatWith = (userId: string) => {
    if (!canActInCommunity) {
      onNavigateAccount();
      return;
    }
    setActiveChatUserId(userId);
    setChatError("");
    setDetailPost(null);
    setFollowListModal(null);
    setSection("digichat");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const exclusiveCommunityUrl = useMemo(() => {
    if (typeof window === "undefined") return "/comunidade";
    return `${window.location.origin}/comunidade`;
  }, []);

  const handleCopyExclusiveLink = async () => {
    try {
      await navigator.clipboard.writeText(exclusiveCommunityUrl);
      setCopiedCommunityLink(true);
      showNotice("ok", `Link exclusivo copiado: ${exclusiveCommunityUrl}`);
      window.setTimeout(() => setCopiedCommunityLink(false), 3000);
    } catch {
      showNotice("ok", `Link exclusivo da Comunidade Digital: ${exclusiveCommunityUrl}`);
    }
  };

  const openPublishModal = (mode: "image" | "video" = "image", _forceOfficial = false, groupId = "") => {
    if (!canActInCommunity) {
      onNavigateAccount();
      return;
    }
    setPubMediaType(mode);
    setPubCat(mode === "video" ? "Vídeos" : "Imagens");
    setPubGroupId(groupId);
    setShowPublish(true);
  };

  const handleSelectFromLibrary = (id: string) => {
    setSelectedLibraryId(id);
    const item = library.find((i) => i.id === id);
    if (!item) return;
    setPubTitle(item.title);
    setPubDesc(item.subtitle);
    if (item.kind === "website" || item.kind === "landing") {
      setPubCat("Sites");
      setPubMediaType("image");
    } else if (item.kind === "ebook") {
      setPubCat("Capas");
      setPubMediaType("image");
    } else if (item.kind === "video" || item.kind === "video_edit") {
      setPubCat("Vídeos");
      setPubMediaType("video");
    } else if (item.kind === "image" || item.kind === "photo_edit" || item.kind === "thumbnail") {
      setPubCat("Imagens");
      setPubMediaType("image");
    } else {
      setPubCat("Textos");
      setPubMediaType("image");
    }

    const payload = item.payload as Record<string, unknown> | null;
    if (payload && typeof payload.videoUrl === "string") setPubVideoUrl(payload.videoUrl);
    else if (
      payload &&
      typeof payload.dataUrl === "string" &&
      payload.dataUrl.startsWith("data:video/")
    ) {
      setPubVideoUrl(payload.dataUrl);
    } else {
      setPubVideoUrl(undefined);
    }

    if (payload && typeof payload.dataUrl === "string" && !payload.dataUrl.startsWith("data:video/"))
      setPubPreviewImg(payload.dataUrl);
    else if (payload && typeof payload.coverDataUrl === "string") setPubPreviewImg(payload.coverDataUrl);
    else if (payload && typeof payload.coverImageDataUrl === "string")
      setPubPreviewImg(payload.coverImageDataUrl);
    else if (payload && typeof payload.thumbnailDataUrl === "string")
      setPubPreviewImg(payload.thumbnailDataUrl);
    else setPubPreviewImg(undefined);
  };

  const handleUploadPostImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.type === "image/gif") {
        if (file.size > 20 * 1024 * 1024) {
          showNotice("error", "GIFs devem ter no máximo 20 MB.");
          e.target.value = "";
          return;
        }
        const gifUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error("Falha ao ler GIF."));
          reader.onload = () => resolve(String(reader.result || ""));
          reader.readAsDataURL(file);
        });
        setPubPreviewImg(gifUrl);
        setSelectedLibraryId("");
      } else {
        const dataUrl = await resizeImageFileToDataUrl(file, 1080, 0.85);
        setPubPreviewImg(dataUrl);
        setSelectedLibraryId("");
      }
    } catch {
      showNotice("error", "Não foi possível carregar essa imagem ou GIF.");
    }
    e.target.value = "";
  };

  const handleUploadPostVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      showNotice("error", "Selecione um arquivo de vídeo válido (MP4, WebM ou MOV).");
      e.target.value = "";
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      showNotice("error", "O vídeo deve ter no máximo 100 MB.");
      e.target.value = "";
      return;
    }
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Falha ao ler vídeo."));
        reader.onload = () => resolve(String(reader.result || ""));
        reader.readAsDataURL(file);
      });
      setPubVideoUrl(dataUrl);
      setPubMediaType("video");
      setPubCat("Vídeos");
      setSelectedLibraryId("");
    } catch {
      showNotice("error", "Não foi possível carregar esse vídeo.");
    }
    e.target.value = "";
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canActInCommunity) {
      onNavigateAccount();
      return;
    }
    if (!pubTitle.trim() || !pubDesc.trim()) {
      showNotice("error", "Informe título e legenda para publicar.");
      return;
    }
    if (pubMediaType === "video" && !pubVideoUrl && !pubPreviewImg) {
      showNotice("error", "Envie um vídeo curto (.mp4 / .webm) ou imagem de capa para seu Short.");
      return;
    }

    let audioTrackPayload:
      | {
          source: CommunityAudioSource;
          url?: string;
          embedId?: string;
          embedKind?: "track" | "album" | "playlist" | "episode" | "video";
          title?: string;
          artist?: string;
          muteOriginalVideo?: boolean;
        }
      | undefined;

    if (pubAudioSource === "spotify" || pubAudioSource === "youtube_music") {
      if (!pubAudioUrl.trim()) {
        showNotice(
          "error",
          `Cole o link válido do ${getAudioSourceLabel(pubAudioSource)} ou escolha Áudio Original.`,
        );
        return;
      }
      const parsedAudio = parseAudioTrackLink(pubAudioUrl, pubAudioSource);
      if (!parsedAudio) {
        showNotice(
          "error",
          pubAudioSource === "spotify"
            ? "Link do Spotify inválido. Cole um link como https://open.spotify.com/track/..."
            : "Link do YouTube Music inválido. Cole um link como https://music.youtube.com/watch?v=... ou youtu.be/...",
        );
        return;
      }
      audioTrackPayload = {
        source: parsedAudio.source,
        url: parsedAudio.canonicalUrl,
        embedId: parsedAudio.embedId,
        embedKind: parsedAudio.embedKind,
        title: pubAudioTitle.trim() || undefined,
        artist: pubAudioArtist.trim() || undefined,
        muteOriginalVideo: pubMediaType === "video" ? !pubKeepOriginalSound : false,
      };
    } else if (pubMediaType === "video" || pubAudioTitle.trim() || pubAudioArtist.trim()) {
      audioTrackPayload = {
        source: "original",
        title: pubAudioTitle.trim() || undefined,
        artist: pubAudioArtist.trim() || undefined,
        muteOriginalVideo: false,
      };
    }

    setPublishing(true);
    try {
      const tags = pubTagsText
        .split(/[\s,]+/)
        .map((t) => t.replace(/^#/, "").trim())
        .filter(Boolean)
        .slice(0, 20);
      const isShort = pubMediaType === "video";
      const targetPublishActorId = pubActorUserId || activeActorId || undefined;
      const pollPayload =
        pubPollEnabled && pubPollQuestion.trim() && pubPollOptions.filter((o) => o.trim()).length >= 2
          ? {
              question: pubPollQuestion.trim(),
              options: pubPollOptions.map((o) => o.trim()).filter(Boolean),
            }
          : undefined;
      const res = await safeFetchJson<{ post: CommunityPost }>("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: pubTitle.trim(),
          description: pubDesc.trim(),
          category: isShort ? "Vídeos" : pubCat,
          kind: isShort ? "short" : pubCat.toLowerCase(),
          mediaType: isShort ? "video" : "image",
          location: pubLocation.trim() || undefined,
          tags,
          groupId: pubGroupId || undefined,
          collabUserId: pubCollabUserId || undefined,
          poll: pollPayload,
          status: pubStatusMode,
          scheduledAt: pubStatusMode === "scheduled" && pubScheduledAt ? new Date(pubScheduledAt).toISOString() : undefined,
          previewImage: pubPreviewImg,
          videoUrl: isShort ? pubVideoUrl : undefined,
          visualEffect: pubVisualEffect !== "normal" ? pubVisualEffect : undefined,
          audioTrack: audioTrackPayload,
          actAsUserId: targetPublishActorId,
        }),
      });
      const savedPost: CommunityPost = {
        ...res.post,
        videoUrl: res.post.videoUrl || (isShort ? pubVideoUrl : undefined),
      };
      void savePersistedPost(savedPost);
      void syncPostToCloud(res.post).catch(() => undefined);
      setPosts((prev) => {
        const nextPosts = [savedPost, ...prev.filter((p) => p.id !== savedPost.id)];
        saveCommunityCache({ profiles, posts: nextPosts, officialProfile, personalProfile });
        return nextPosts;
      });
      setShowPublish(false);
      setPubTitle("");
      setPubDesc("");
      setPubLocation("");
      setPubTagsText("");
      setPubGroupId("");
      setPubStatusMode("published");
      setPubScheduledAt("");
      setPubCollabUserId("");
      setPubPollEnabled(false);
      setPubPollQuestion("");
      setPubPollOptions(["", ""]);
      setPubPreviewImg(undefined);
      setPubVideoUrl(undefined);
      setPubVisualEffect("normal");
      setPubAudioSource("original");
      setPubAudioUrl("");
      setPubAudioTitle("");
      setPubAudioArtist("");
      setPubKeepOriginalSound(true);
      setSelectedLibraryId("");
      if (pubStatusMode === "draft") {
        showNotice("ok", "Rascunho salvo! Acesse em Insights para finalizar.");
      } else if (pubStatusMode === "scheduled") {
        showNotice("ok", "Publicação agendada na Comunidade Digital!");
      } else if (isShort) {
        setShortsIndex(0);
        setShortsPaused(false);
        setShortsAudioOpen(false);
        setSection("shorts");
        showNotice("ok", "Short publicado com áudio preservado na aba Shorts!");
      } else {
        if (!pubGroupId) setSection("feed");
        showNotice("ok", "Publicação compartilhada na Comunidade Digital!");
      }
    } catch (err) {
      showNotice(
        "error",
        err instanceof Error ? err.message : "Não foi possível publicar agora.",
      );
    } finally {
      setPublishing(false);
    }
  };

  const promptSignIn = useCallback(
    (afterAuth?: () => void) => {
      if (onOpenAuthModal) {
        onOpenAuthModal(afterAuth);
      } else {
        onNavigateAccount();
      }
    },
    [onOpenAuthModal, onNavigateAccount],
  );

  const handleToggleDigiLove = async (postId: string, showBurst = false) => {
    if (!canActInCommunity) {
      promptSignIn();
      return;
    }
    if (showBurst) {
      setHeartBurstId(postId);
      window.setTimeout(() => setHeartBurstId((cur) => (cur === postId ? "" : cur)), 750);
    }
    try {
      const res = await safeFetchJson<{ post: CommunityPost }>(
        `/api/community/${postId}/like`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined }),
        },
      );
      void savePersistedPost(res.post);
      void toggleCloudLikeAtomic(postId).catch(() => undefined);
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao enviar DigiLove.";
      if (/entre na sua conta/i.test(msg)) {
        promptSignIn();
        return;
      }
      showNotice("error", msg);
    }
  };

  const handleReactDigiLove = async (postId: string, reaction: DigiLoveReactionType) => {
    if (!canActInCommunity) {
      promptSignIn();
      return;
    }
    setDigiLoveMenuFor(null);
    setHeartBurstId(postId);
    window.setTimeout(() => setHeartBurstId((cur) => (cur === postId ? "" : cur)), 650);
    try {
      const res = await safeFetchJson<{ post: CommunityPost }>(`/api/community/${postId}/react`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reaction,
          actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
        }),
      });
      void savePersistedPost(res.post);
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao reagir.");
    }
  };

  const handleRepost = async (postId: string, comment?: string) => {
    if (!canActInCommunity) {
      promptSignIn();
      return;
    }
    const target = posts.find((p) => p.id === postId);
    const alreadyReposted = Boolean(
      target && activeActorId && (target.reposts || []).includes(activeActorId),
    );
    setRepostSubmitting(true);
    try {
      if (alreadyReposted && comment === undefined) {
        const res = await safeFetchJson<{ ok: boolean; post: CommunityPost | null; removedId?: string | null }>(
          `/api/community/${postId}/repost-digital?actAsUserId=${encodeURIComponent(activeActorId || "")}`,
          { method: "DELETE" },
        );
        setPosts((prev) =>
          prev
            .filter((p) => p.id !== res.removedId)
            .map((p) => (p.id === postId && res.post ? res.post : p)),
        );
        showNotice("ok", "Repost removido.");
      } else {
        const res = await safeFetchJson<{
          post: CommunityPost;
          repostPost?: CommunityPost;
          achievement?: UserAchievementUnlock | null;
        }>(`/api/community/${postId}/repost-digital`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            comment: comment || undefined,
            actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
          }),
        });
        void savePersistedPost(res.post);
        setPosts((prev) => {
          const updated = prev.map((p) => (p.id === postId ? res.post : p));
          if (res.repostPost && !updated.some((p) => p.id === res.repostPost!.id)) {
            return [res.repostPost, ...updated];
          }
          return updated;
        });
        if (res.achievement) {
          window.dispatchEvent(new CustomEvent("ia-digital:achievement", { detail: res.achievement }));
        }
        setRepostTargetPost(null);
        showNotice("ok", "Repost Digital publicado no seu perfil e feed!");
      }
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao repostar.");
    } finally {
      setRepostSubmitting(false);
    }
  };

  const handleSharePost = async (post: CommunityPost) => {
    try {
      const res = await safeFetchJson<{ sharesCount: number }>(`/api/community/${post.id}/share`, {
        method: "POST",
      });
      setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, sharesCount: res.sharesCount } : p)));
    } catch {
      // ignore
    }
    const shareUrl = `${window.location.origin}/comunidade`;
    try {
      if (navigator.share) {
        await navigator.share({ title: post.title, text: post.description, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(`${post.title} — ${shareUrl}`);
        showNotice("ok", "Link da publicação copiado!");
      }
    } catch {
      // ignore cancel
    }
  };

  const handleVotePostPoll = async (postId: string, optionId: string) => {
    if (!canActInCommunity) {
      promptSignIn();
      return;
    }
    try {
      const res = await safeFetchJson<{ post: CommunityPost }>(`/api/community/${postId}/poll-vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          optionId,
          actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
        }),
      });
      void savePersistedPost(res.post);
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao votar na enquete.");
    }
  };

  const handleRespondCollab = async (postId: string, action: "accept" | "reject") => {
    try {
      const res = await safeFetchJson<{ post: CommunityPost }>(`/api/community/${postId}/collab`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
        }),
      });
      void savePersistedPost(res.post);
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
      showNotice("ok", action === "accept" ? "Colab aceita! Seu perfil agora aparece em destaque." : "Convite de colab recusado.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao responder colab.");
    }
  };

  const handleAddComment = async (postId: string) => {
    if (!canActInCommunity) {
      promptSignIn();
      return;
    }
    const text = (commentInputs[postId] || "").trim();
    if (!text) return;
    setBusyActionId(postId);
    try {
      const res = await safeFetchJson<{ post: CommunityPost }>(
        `/api/community/${postId}/comment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
          }),
        },
      );
      void savePersistedPost(res.post);
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
      setCommentInputs((prev) => ({ ...prev, [postId]: "" }));
      setOpenCommentsFor((prev) => ({ ...prev, [postId]: true }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao comentar.";
      if (/entre na sua conta/i.test(msg)) {
        promptSignIn();
        return;
      }
      showNotice("error", msg);
    } finally {
      setBusyActionId("");
    }
  };

  const handleAddCommentReply = async (postId: string, commentId: string) => {
    if (!canActInCommunity) {
      promptSignIn();
      return;
    }
    const text = replyInput.trim();
    if (!text) return;
    try {
      const res = await safeFetchJson<{ post: CommunityPost }>(
        `/api/community/${postId}/comments/${commentId}/reply`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
          }),
        },
      );
      void savePersistedPost(res.post);
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
      setReplyingToComment(null);
      setReplyInput("");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao responder.");
    }
  };

  const executeFollowRequest = useCallback(
    async (targetUserId: string, useOfficialActor?: boolean) => {
      setBusyActionId(targetUserId);
      try {
        const res = await safeFetchJson<{
          following: boolean;
          requested?: boolean;
          myProfile: CommunityProfile;
          targetProfile: CommunityProfile;
        }>(`/api/community/profiles/${targetUserId}/follow`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            actAsUserId: useOfficialActor ? OFFICIAL_COMMUNITY_USER_ID : undefined,
          }),
        });
        const nextOfficial =
          res.myProfile.userId === OFFICIAL_COMMUNITY_USER_ID
            ? res.myProfile
            : res.targetProfile.userId === OFFICIAL_COMMUNITY_USER_ID
            ? res.targetProfile
            : officialProfile;
        const nextPersonal =
          res.myProfile.userId !== OFFICIAL_COMMUNITY_USER_ID
            ? res.myProfile
            : personalProfile;

        if (nextOfficial && (res.myProfile.userId === OFFICIAL_COMMUNITY_USER_ID || res.targetProfile.userId === OFFICIAL_COMMUNITY_USER_ID)) {
          setOfficialProfile(nextOfficial);
        }
        if (res.myProfile.userId !== OFFICIAL_COMMUNITY_USER_ID) {
          setPersonalProfile(res.myProfile);
          setMyProfile(res.myProfile);
        } else if (!personalProfile && !account.user?.id) {
          setMyProfile(res.myProfile);
        }

        let updatedListSnapshot: CommunityProfile[] = [];
        setProfiles((prev) => {
          const next = [...prev];
          for (const updated of [res.myProfile, res.targetProfile]) {
            const idx = next.findIndex((p) => p.userId === updated.userId);
            if (idx >= 0) next[idx] = updated;
            else next.push(updated);
          }
          updatedListSnapshot = next;
          return next;
        });

        const listToPersist = updatedListSnapshot.length > 0 ? updatedListSnapshot : profiles;
        void savePersistedProfiles(listToPersist);
        saveCommunityCache({
          profiles: listToPersist,
          posts,
          officialProfile: nextOfficial,
          personalProfile: nextPersonal,
        });

        showNotice(
          "ok",
          res.requested
            ? `Solicitação para seguir @${res.targetProfile.handle} enviada!`
            : res.following
            ? `Agora você está seguindo ${res.targetProfile.name}!`
            : `Você deixou de seguir ${res.targetProfile.name}.`,
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Erro ao atualizar conexão.";
        if (/entre na sua conta/i.test(msg)) {
          promptSignIn(() => void executeFollowRequest(targetUserId, false));
          return;
        }
        showNotice("error", msg);
      } finally {
        setBusyActionId("");
      }
    },
    [account.user?.id, officialProfile, personalProfile, posts, profiles, promptSignIn, showNotice],
  );

  const handleToggleFollow = async (targetUserId: string) => {
    if (!canActInCommunity) {
      promptSignIn(() => void executeFollowRequest(targetUserId, false));
      return;
    }
    await executeFollowRequest(targetUserId, actAsOfficial);
  };

  const handleRespondFollowRequest = async (requesterId: string, action: "accept" | "reject") => {
    try {
      const res = await safeFetchJson<{ myProfile: CommunityProfile }>(
        `/api/community/follow-requests/${requesterId}/respond`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
          }),
        },
      );
      applySavedProfile(res.myProfile);
      showNotice("ok", action === "accept" ? "Solicitação aceita!" : "Solicitação recusada.");
      void loadBootstrap();
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao responder solicitação.");
    }
  };

  const handleRemoveFollower = async (followerId: string) => {
    try {
      const res = await safeFetchJson<{ myProfile: CommunityProfile }>(
        `/api/community/followers/${followerId}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
          }),
        },
      );
      applySavedProfile(res.myProfile);
      showNotice("ok", "Seguidor removido.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao remover seguidor.");
    }
  };

  const handleToggleBlockUser = async (targetUserId: string) => {
    if (!canActInCommunity) {
      promptSignIn();
      return;
    }
    try {
      const res = await safeFetchJson<{ blocked: boolean; myProfile: CommunityProfile }>(
        `/api/community/profiles/${targetUserId}/block`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
          }),
        },
      );
      applySavedProfile(res.myProfile);
      showNotice("ok", res.blocked ? "Usuário bloqueado." : "Usuário desbloqueado.");
      void loadBootstrap();
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao atualizar bloqueio.");
    }
  };

  const handleDeleteHighlight = async (highlightId: string) => {
    try {
      const res = await safeFetchJson<{ profile: CommunityProfile }>(
        `/api/community/highlights/${highlightId}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
          }),
        },
      );
      applySavedProfile(res.profile);
      setHighlightViewer(null);
      showNotice("ok", "Destaque removido do perfil.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao remover destaque.");
    }
  };

  const openEditPostModal = (post: CommunityPost) => {
    setEditingPost(post);
    setEditPostTitle(post.title || "");
    setEditPostDesc(post.description || "");
    setEditPostCat(post.category || "Imagens");
    setEditPostLocation(post.location || "");
    setEditPostTags((post.tags || []).join(" "));
    setEditPostVisualEffect(post.visualEffect || "normal");
    const audio = post.audioTrack;
    setEditPostAudioSource(audio?.source || "original");
    setEditPostAudioUrl(audio?.url || "");
    setEditPostAudioTitle(audio?.title || "");
    setEditPostAudioArtist(audio?.artist || "");
    setEditPostKeepOriginalSound(!audio?.muteOriginalVideo);
  };

  const handleSavePostEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost) return;
    if (!editPostTitle.trim() || !editPostDesc.trim()) {
      showNotice("error", "Informe título e legenda para salvar a edição.");
      return;
    }

    let audioTrackPayload:
      | {
          source: CommunityAudioSource;
          url?: string;
          embedId?: string;
          embedKind?: "track" | "album" | "playlist" | "episode" | "video";
          title?: string;
          artist?: string;
          muteOriginalVideo?: boolean;
        }
      | undefined;

    if (editPostAudioSource === "spotify" || editPostAudioSource === "youtube_music") {
      if (!editPostAudioUrl.trim()) {
        showNotice(
          "error",
          `Cole o link válido do ${getAudioSourceLabel(editPostAudioSource)} ou escolha Áudio Original.`,
        );
        return;
      }
      const parsedAudio = parseAudioTrackLink(editPostAudioUrl, editPostAudioSource);
      if (!parsedAudio) {
        showNotice(
          "error",
          editPostAudioSource === "spotify"
            ? "Link do Spotify inválido. Cole um link como https://open.spotify.com/track/..."
            : "Link do YouTube Music inválido. Cole um link como https://music.youtube.com/watch?v=... ou youtu.be/...",
        );
        return;
      }
      audioTrackPayload = {
        source: parsedAudio.source,
        url: parsedAudio.canonicalUrl,
        embedId: parsedAudio.embedId,
        embedKind: parsedAudio.embedKind,
        title: editPostAudioTitle.trim() || undefined,
        artist: editPostAudioArtist.trim() || undefined,
        muteOriginalVideo: editingPost.mediaType === "video" ? !editPostKeepOriginalSound : false,
      };
    } else {
      audioTrackPayload = {
        source: "original",
        title: editPostAudioTitle.trim() || undefined,
        artist: editPostAudioArtist.trim() || undefined,
        muteOriginalVideo: false,
      };
    }

    setSavingPostEdit(true);
    try {
      const tags = editPostTags
        .split(/[\s,]+/)
        .map((t) => t.replace(/^#/, "").trim())
        .filter(Boolean)
        .slice(0, 20);
      const res = await safeFetchJson<{ post: CommunityPost }>(
        `/api/community/${editingPost.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: editPostTitle.trim(),
            description: editPostDesc.trim(),
            category: editingPost.mediaType === "video" ? "Vídeos" : editPostCat,
            location: editPostLocation.trim(),
            tags,
            visualEffect: editPostVisualEffect,
            audioTrack: audioTrackPayload,
          }),
        },
      );
      void savePersistedPost(res.post);
      void syncPostToCloud(res.post).catch(() => undefined);
      setPosts((prev) => {
        const nextPosts = prev.map((p) => (p.id === res.post.id ? res.post : p));
        saveCommunityCache({ profiles, posts: nextPosts, officialProfile, personalProfile });
        return nextPosts;
      });
      if (detailPost?.id === res.post.id) setDetailPost(res.post);
      setEditingPost(null);
      showNotice("ok", "Publicação atualizada e salva permanentemente!");
    } catch (err) {
      showNotice(
        "error",
        err instanceof Error ? err.message : "Não foi possível salvar a edição.",
      );
    } finally {
      setSavingPostEdit(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    setDeletingPost(true);
    try {
      await safeFetchJson(`/api/community/${postId}`, { method: "DELETE" });
      void deletePersistedPost(postId);
      void deletePostFromCloud(postId).catch(() => undefined);
      setPosts((prev) => {
        const nextPosts = prev.filter((p) => p.id !== postId);
        saveCommunityCache({ profiles, posts: nextPosts, officialProfile, personalProfile });
        return nextPosts;
      });
      if (detailPost?.id === postId) setDetailPost(null);
      setConfirmDeletePost(null);
      showNotice("ok", "Publicação apagada permanentemente.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao remover.");
    } finally {
      setDeletingPost(false);
    }
  };

  const handleToggleBrowserNotifications = async () => {
    if (browserNotifPerm === "default") {
      const result = await requestBrowserNotificationPermission();
      setBrowserNotifPerm(result);
      if (result === "granted") {
        setBrowserNotifEnabled(true);
        sendBrowserNotification({
          title: "Notificações ativadas!",
          body: "Agora você receberá avisos da Comunidade Digital e do DigiChat.",
          tag: "ia-digital-notif-on",
        });
        showNotice("ok", "Notificações ativadas no navegador!");
      } else if (result === "denied") {
        showNotice("error", "Notificações bloqueadas no navegador. Libere nas configurações do site.");
      }
      return;
    }
    if (browserNotifPerm === "granted") {
      const next = !browserNotifEnabled;
      saveNotificationsEnabledPref(next);
      setBrowserNotifEnabled(next);
      showNotice(
        "ok",
        next ? "Notificações ativadas neste dispositivo." : "Notificações pausadas neste dispositivo.",
      );
    }
  };

  const handleReportPost = async (postId: string) => {
    try {
      await safeFetchJson(`/api/community/${postId}/report`, { method: "POST" });
      await safeFetchJson("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "post",
          targetId: postId,
          reason: "Denúncia enviada pela Comunidade Digital",
        }),
      }).catch(() => undefined);
      showNotice("ok", "Publicação sinalizada para moderação.");
    } catch {
      // ignore
    }
  };

  const handleUploadChatMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl =
        file.type === "image/gif"
          ? await new Promise<string>((resolve, reject) => {
              const r = new FileReader();
              r.onerror = () => reject(new Error("Erro GIF"));
              r.onload = () => resolve(String(r.result || ""));
              r.readAsDataURL(file);
            })
          : await resizeImageFileToDataUrl(file, 960, 0.84);
      setChatMediaPreview(dataUrl);
    } catch {
      showNotice("error", "Não foi possível anexar essa imagem.");
    }
    e.target.value = "";
  };

  const handleReactChatMessage = async (msgId: string, emoji: string) => {
    try {
      const res = await safeFetchJson<{ message: DigiChatMessage }>(
        `/api/community/messages/${msgId}/react`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            emoji,
            actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
          }),
        },
      );
      setChatThread((prev) => prev.map((m) => (m.id === msgId ? res.message : m)));
    } catch {
      // ignore
    }
  };

  const sendDirectMessageText = async (textToSend: string, clearDraft = false) => {
    const cleanText = textToSend.trim();
    if (!activeChatUserId || (!cleanText && !chatMediaPreview)) return;
    setSendingMsg(true);
    setChatError("");
    try {
      const res = await safeFetchJson<{ message: DigiChatMessage; autoReply?: DigiChatMessage | null }>(
        "/api/community/messages",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            receiverId: activeChatUserId,
            text: cleanText,
            mediaUrl: chatMediaPreview,
            replyToId: chatReplyTo?.id,
            replyToText: chatReplyTo?.text,
            actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
          }),
        },
      );
      const added = res.autoReply ? [res.message, res.autoReply] : [res.message];
      setChatThread((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...added.filter((m) => !seen.has(m.id))];
      });
      setAllMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...added.filter((m) => !seen.has(m.id))];
      });
      if (clearDraft) {
        setChatDraft("");
        setChatMediaPreview(undefined);
        setChatReplyTo(null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível enviar a mensagem.";
      setChatError(msg);
      showNotice("error", msg);
    } finally {
      setSendingMsg(false);
    }
  };

  const handleSendDigiChat = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendDirectMessageText(chatDraft, true);
  };

  const handleMarkNotificationsRead = async (notificationId?: string) => {
    try {
      const res = await safeFetchJson<{ ok: boolean; unreadCount?: number }>(
        "/api/community/notifications/read",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            notificationId,
            actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
          }),
        },
      );
      setNotifications((prev) => {
        const updated = prev.map((n) =>
          !notificationId || n.id === notificationId ? { ...n, read: true } : n,
        );
        const nextUnread =
          typeof res.unreadCount === "number"
            ? res.unreadCount
            : updated.filter((n) => !n.read).length;
        setUnreadNotifications(nextUnread);
        window.dispatchEvent(
          new CustomEvent("ia-digital:notifications-sync", {
            detail: { unreadCount: nextUnread },
          }),
        );
        return updated;
      });
    } catch {
      // ignore
    }
  };

  const [testingNotif, setTestingNotif] = useState(false);
  const handleSendTestNotification = async () => {
    if (!canActInCommunity) {
      promptSignIn();
      return;
    }
    setTestingNotif(true);
    try {
      const res = await safeFetchJson<{ ok: boolean; notification?: CommunityNotification }>(
        "/api/community/notifications/test",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            actAsUserId: actAsOfficial ? OFFICIAL_COMMUNITY_USER_ID : undefined,
          }),
        },
      );
      if (res.notification) {
        setNotifications((prev) => {
          if (prev.some((n) => n.id === res.notification!.id)) return prev;
          const next = [res.notification!, ...prev];
          const unread = next.filter((n) => !n.read).length;
          setUnreadNotifications(unread);
          window.dispatchEvent(
            new CustomEvent("ia-digital:notifications-sync", {
              detail: { unreadCount: unread },
            }),
          );
          return next;
        });
        playNotificationChime();
        if (browserNotifPerm === "granted" && browserNotifEnabled) {
          const { body } = formatCommunityNotificationText(res.notification);
          sendBrowserNotification({
            title: "A I.A DO DIGITAL",
            body,
            tag: `ia-digital-${res.notification.id}`,
          });
        }
      }
      showNotice("ok", "Notificação real enviada e entregue!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao enviar notificação de teste.");
    } finally {
      setTestingNotif(false);
    }
  };

  const applySavedProfile = (saved: CommunityProfile) => {
    const nextOfficial = saved.userId === OFFICIAL_COMMUNITY_USER_ID ? saved : officialProfile;
    const nextPersonal = saved.userId !== OFFICIAL_COMMUNITY_USER_ID ? saved : personalProfile;
    if (saved.userId === OFFICIAL_COMMUNITY_USER_ID) {
      setOfficialProfile(saved);
    } else {
      setPersonalProfile(saved);
    }
    if (!myProfile || myProfile.userId === saved.userId) {
      setMyProfile(saved);
    }
    onProfileUpdated?.(saved);
    const nextProfiles = profiles.some((p) => p.userId === saved.userId)
      ? profiles.map((p) => (p.userId === saved.userId ? saved : p))
      : [...profiles, saved];
    const nextPosts = posts.map((p) =>
      p.authorId === saved.userId
        ? {
            ...p,
            authorName: saved.name,
            authorHandle: saved.handle,
            authorAvatar: saved.avatarUrl,
          }
        : p,
    );
    setProfiles(nextProfiles);
    setPosts(nextPosts);
    void savePersistedProfile(saved);
    void savePersistedPosts(nextPosts);
    if (
      auth.currentUser?.emailVerified &&
      (saved.userId !== OFFICIAL_COMMUNITY_USER_ID || isFirebaseAdminUser(auth.currentUser))
    ) {
      void syncProfileToCloud(saved).catch(() => undefined);
    }
    saveCommunityCache({
      profiles: nextProfiles,
      posts: nextPosts,
      officialProfile: nextOfficial,
      personalProfile: nextPersonal,
    });
  };

  const handleToggleEditSkill = (skill: string) => {
    const clean = skill.trim().slice(0, 28);
    if (!clean) return;
    setEditSkills((prev) =>
      prev.includes(clean) ? prev.filter((s) => s !== clean) : prev.length < 6 ? [...prev, clean] : prev,
    );
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 420, 0.85);
      setEditAvatarUrl(dataUrl);
    } catch {
      showNotice("error", "Não foi possível carregar a foto de perfil.");
    }
    e.target.value = "";
  };

  const handleUploadCoverImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 1200, 0.82);
      setEditCoverImageUrl(dataUrl);
    } catch {
      showNotice("error", "Não foi possível carregar a imagem de capa.");
    }
    e.target.value = "";
  };

  const handleQuickAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetProf = activeViewedProfile || myProfile;
    if (!file || !targetProf) {
      e.target.value = "";
      return;
    }
    setSavingProfile(true);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 420, 0.85);
      setEditAvatarUrl(dataUrl);
      const res = await safeFetchJson<{ profile: CommunityProfile }>(
        "/api/community/profile",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetUserId: targetProf.userId,
            name: targetProf.name,
            handle: targetProf.handle,
            bio: targetProf.bio,
            roleTag: targetProf.roleTag || "",
            websiteUrl: targetProf.websiteUrl || "",
            instagramHandle: targetProf.instagramHandle || "",
            youtubeUrl: targetProf.youtubeUrl || "",
            whatsappNumber: targetProf.whatsappNumber || "",
            skills: targetProf.skills || [],
            profileTheme: targetProf.profileTheme || "classic",
            location: targetProf.location || "",
            pinnedNote: targetProf.pinnedNote || "",
            coverHex: targetProf.coverHex,
            coverImageUrl: targetProf.coverImageUrl ?? null,
            avatarUrl: dataUrl,
            privacy: targetProf.privacy,
          }),
        },
      );
      loadedEditProfileKeyRef.current = `${res.profile.userId}:${res.profile.updatedAt || ""}`;
      applySavedProfile(res.profile);
      setProfileSaveFeedback({ type: "ok", text: "Foto de perfil atualizada e salva!" });
      showNotice("ok", "Foto de perfil atualizada!");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível atualizar a foto de perfil.";
      setProfileSaveFeedback({ type: "error", text: msg });
      showNotice("error", msg);
    } finally {
      setSavingProfile(false);
      e.target.value = "";
    }
  };

  const handleQuickCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetProf = activeViewedProfile || myProfile;
    if (!file || !targetProf) {
      e.target.value = "";
      return;
    }
    setSavingProfile(true);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 1200, 0.82);
      setEditCoverImageUrl(dataUrl);
      const res = await safeFetchJson<{ profile: CommunityProfile }>(
        "/api/community/profile",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetUserId: targetProf.userId,
            name: targetProf.name,
            handle: targetProf.handle,
            bio: targetProf.bio,
            roleTag: targetProf.roleTag || "",
            websiteUrl: targetProf.websiteUrl || "",
            instagramHandle: targetProf.instagramHandle || "",
            youtubeUrl: targetProf.youtubeUrl || "",
            whatsappNumber: targetProf.whatsappNumber || "",
            skills: targetProf.skills || [],
            profileTheme: targetProf.profileTheme || "classic",
            location: targetProf.location || "",
            pinnedNote: targetProf.pinnedNote || "",
            coverHex: targetProf.coverHex,
            coverImageUrl: dataUrl,
            avatarUrl: targetProf.avatarUrl ?? null,
            privacy: targetProf.privacy,
          }),
        },
      );
      loadedEditProfileKeyRef.current = `${res.profile.userId}:${res.profile.updatedAt || ""}`;
      applySavedProfile(res.profile);
      setProfileSaveFeedback({ type: "ok", text: "Foto de capa atualizada e salva!" });
      showNotice("ok", "Foto de capa atualizada!");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível atualizar a foto de capa.";
      setProfileSaveFeedback({ type: "error", text: msg });
      showNotice("error", msg);
    } finally {
      setSavingProfile(false);
      e.target.value = "";
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProf = activeViewedProfile || myProfile;
    const cleanName = editName.trim();
    if (cleanName.length < 2) {
      const msg = "Informe um nome exibido com pelo menos 2 caracteres.";
      setProfileSaveFeedback({ type: "error", text: msg });
      showNotice("error", msg);
      return;
    }
    setSavingProfile(true);
    setProfileSaveFeedback(null);
    try {
      const res = await safeFetchJson<{ profile: CommunityProfile }>(
        "/api/community/profile",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetUserId: targetProf?.userId,
            name: cleanName,
            handle: editHandle.trim(),
            bio: editBio.trim(),
            roleTag: editRoleTag.trim(),
            websiteUrl: editWebsiteUrl.trim(),
            instagramHandle: editInstagram.trim(),
            youtubeUrl: editYoutube.trim(),
            whatsappNumber: editWhatsapp.trim(),
            skills: editSkills,
            profileTheme: editProfileTheme,
            location: editLocation.trim(),
            pinnedNote: editPinnedNote.trim(),
            coverHex: editCoverHex,
            coverImageUrl: editCoverImageUrl ?? null,
            avatarUrl: editAvatarUrl ?? null,
            privacy: editPrivacy,
          }),
        },
      );
      loadedEditProfileKeyRef.current = `${res.profile.userId}:${res.profile.updatedAt || ""}`;
      applySavedProfile(res.profile);
      setShowEditProfile(false);
      setProfileSaveFeedback({ type: "ok", text: "Perfil, foto, bio e personalização salvos!" });
      showNotice("ok", "Perfil, foto, bio e personalização salvos!");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao salvar perfil.";
      setProfileSaveFeedback({ type: "error", text: msg });
      showNotice("error", msg);
    } finally {
      setSavingProfile(false);
    }
  };

  const filteredFeedPosts = useMemo(() => {
    const base = posts.filter((p) => {
      if (p.status && p.status !== "published") return false;
      if (category !== "Todas" && p.category !== category) return false;
      if (feedMode === "following") {
        if (!activeProfileIdentity) return false;
        return (
          p.authorId === activeProfileIdentity.userId ||
          activeProfileIdentity.following.includes(p.authorId)
        );
      }
      if (feedMode === "featured") {
        return Boolean(p.featured) || p.likes.length >= 2 || (p.reposts || []).length >= 1;
      }
      return true;
    });
    if (feedMode === "recent") {
      return [...base].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
    if (feedMode === "featured") {
      return [...base].sort(
        (a, b) =>
          (b.featured ? 30 : 0) +
          b.likes.length * 3 +
          (b.reposts || []).length * 4 -
          ((a.featured ? 30 : 0) + a.likes.length * 3 + (a.reposts || []).length * 4),
      );
    }
    const followingSet = new Set(activeProfileIdentity?.following || []);
    return [...base].sort((a, b) => {
      const score = (p: CommunityPost) =>
        (followingSet.has(p.authorId) ? 18 : 0) +
        (p.featured ? 15 : 0) +
        p.likes.length * 2 +
        p.comments.length * 2 +
        (p.reposts || []).length * 3;
      return score(b) - score(a) || Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [posts, category, feedMode, activeProfileIdentity]);

  const explorePosts = useMemo(() => {
    const base =
      category === "Todas" ? posts : posts.filter((p) => p.category === category);
    return [...base].sort((a, b) => {
      const scoreB = b.likes.length * 2 + b.comments.length + (b.featured ? 10 : 0);
      const scoreA = a.likes.length * 2 + a.comments.length + (a.featured ? 10 : 0);
      return scoreB - scoreA || Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [posts, category]);

  const matchingProfilesSearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q) ||
        p.bio.toLowerCase().includes(q),
    );
  }, [profiles, searchQuery]);

  const matchingPostsSearch = useMemo(() => {
    if (serverSearchPosts) return serverSearchPosts;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return posts.slice(0, 12);
    return posts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        (p.authorHandle || "").toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q)),
    );
  }, [posts, searchQuery, serverSearchPosts]);

  const activeViewedProfile: CommunityProfile | null = useMemo(() => {
    if (viewedProfileId) {
      return profiles.find((p) => p.userId === viewedProfileId) || myProfile;
    }
    return myProfile || officialProfile || profiles[0] || null;
  }, [viewedProfileId, profiles, myProfile, officialProfile]);

  const isViewingMyProfile = Boolean(
    (myProfile && activeViewedProfile && myProfile.userId === activeViewedProfile.userId) ||
    (personalProfile && activeViewedProfile && personalProfile.userId === activeViewedProfile.userId),
  );

  const canEditViewedProfile = Boolean(
    isViewingMyProfile ||
      (account.isCreator &&
        activeViewedProfile &&
        (isViewingOfficialProfile || activeViewedProfile.userId === personalProfile?.userId)),
  );

  useEffect(() => {
    const editableTarget = canEditViewedProfile ? activeViewedProfile : myProfile;
    if (!editableTarget) return;
    const targetKey = `${editableTarget.userId}:${editableTarget.updatedAt || ""}`;
    const currentLoadedUserId = loadedEditProfileKeyRef.current.split(":")[0];
    if (showEditProfile && currentLoadedUserId === editableTarget.userId) {
      return;
    }
    if (loadedEditProfileKeyRef.current === targetKey) {
      return;
    }
    loadedEditProfileKeyRef.current = targetKey;
    setEditName(editableTarget.name);
    setEditHandle(editableTarget.handle);
    setEditBio(editableTarget.bio || "");
    setEditRoleTag(editableTarget.roleTag || "");
    setEditWebsiteUrl(editableTarget.websiteUrl || "");
    setEditInstagram(editableTarget.instagramHandle || "");
    setEditYoutube(editableTarget.youtubeUrl || "");
    setEditWhatsapp(editableTarget.whatsappNumber || "");
    setEditSkills(Array.isArray(editableTarget.skills) ? editableTarget.skills : []);
    setEditProfileTheme(editableTarget.profileTheme || "classic");
    setEditLocation(editableTarget.location || "");
    setEditPinnedNote(editableTarget.pinnedNote || "");
    setEditCoverHex(editableTarget.coverHex || "#0b3ba8");
    setEditCoverImageUrl(editableTarget.coverImageUrl);
    setEditAvatarUrl(editableTarget.avatarUrl);
    setEditPrivacy(
      editableTarget.privacy || {
        isPrivate: false,
        allowMessagesFrom: "everyone",
        allowComments: true,
        showActiveStatus: true,
      },
    );
  }, [activeViewedProfile, canEditViewedProfile, myProfile, showEditProfile]);

  const canSeeProfilePosts = useMemo(() => {
    if (!activeViewedProfile) return true;
    if (!activeViewedProfile.privacy?.isPrivate) return true;
    if (account.isCreator) return true;
    if (activeActorId && activeViewedProfile.userId === activeActorId) return true;
    if (activeActorId && activeViewedProfile.followers.includes(activeActorId)) return true;
    return false;
  }, [activeViewedProfile, account.isCreator, activeActorId]);

  const profilePosts = useMemo(() => {
    if (!activeViewedProfile || !canSeeProfilePosts) return [];
    return posts.filter((p) => p.authorId === activeViewedProfile.userId);
  }, [posts, activeViewedProfile, canSeeProfilePosts]);

  const profileShorts = useMemo(() => {
    return profilePosts.filter(
      (p) => p.mediaType === "video" || Boolean(p.videoUrl) || p.category === "Vídeos",
    );
  }, [profilePosts]);

  const shortsPosts = useMemo(() => {
    return posts.filter(
      (p) => p.mediaType === "video" || Boolean(p.videoUrl) || p.category === "Vídeos",
    );
  }, [posts]);

  const clampedShortsIndex = useMemo(() => {
    if (shortsPosts.length === 0) return 0;
    return Math.min(shortsIndex, shortsPosts.length - 1);
  }, [shortsIndex, shortsPosts.length]);

  const activeShort = shortsPosts[clampedShortsIndex] || null;

  useEffect(() => {
    setShortsPaused(false);
    setShortsAudioOpen(false);
    setShortsAutoplayBlockedSound(false);
    if (section !== "shorts" || !activeShort) return;
    if (!viewedShortIdsRef.current.has(activeShort.id)) {
      viewedShortIdsRef.current.add(activeShort.id);
      void safeFetchJson<{ viewsCount: number }>(`/api/community/${activeShort.id}/view`, {
        method: "POST",
      })
        .then((r) => {
          setPosts((prev) =>
            prev.map((p) => (p.id === activeShort.id ? { ...p, viewsCount: r.viewsCount } : p)),
          );
        })
        .catch(() => undefined);
    }
    if (!activeShort.videoUrl) return;
    const vid = shortsVideoRef.current;
    if (!vid) return;
    const shouldMute = shortsMuted || Boolean(activeShort.audioTrack?.muteOriginalVideo);
    vid.muted = shouldMute;
    const playPromise = vid.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // Browser blocked unmuted autoplay: keep playing muted and show one-tap sound button
        vid.muted = true;
        setShortsAutoplayBlockedSound(true);
        void vid.play().catch(() => {});
      });
    }
  }, [clampedShortsIndex, section, activeShort?.id, activeShort?.videoUrl, activeShort?.audioTrack?.muteOriginalVideo, shortsMuted]);

  useEffect(() => {
    if (section !== "shorts") return;
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        setShortsIndex((i) => Math.min(Math.max(0, shortsPosts.length - 1), i + 1));
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        setShortsIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [section, shortsPosts.length]);

  const availablePublishProfiles = useMemo(() => {
    const list: CommunityProfile[] = [];
    const seen = new Set<string>();
    const add = (p: CommunityProfile | null | undefined) => {
      if (p && !seen.has(p.userId)) {
        seen.add(p.userId);
        list.push(p);
      }
    };
    if (account.isCreator) {
      add(personalProfile);
      add(myProfile && myProfile.userId !== OFFICIAL_COMMUNITY_USER_ID ? myProfile : null);
      add(officialProfile);
    } else {
      add(myProfile);
      add(personalProfile);
    }
    return list;
  }, [account.isCreator, myProfile, officialProfile, personalProfile]);

  useEffect(() => {
    if (!showPublish) return;
    setPubActorUserId((cur) => {
      if (cur && availablePublishProfiles.some((p) => p.userId === cur)) return cur;
      if (viewedProfileId && availablePublishProfiles.some((p) => p.userId === viewedProfileId)) {
        return viewedProfileId;
      }
      return availablePublishProfiles[0]?.userId || "";
    });
  }, [showPublish, availablePublishProfiles, viewedProfileId]);

  const toggleShortsPlayback = () => {
    const vid = shortsVideoRef.current;
    const hasYtAudio = activeShort?.audioTrack?.source === "youtube_music";
    if (!vid) {
      setShortsPaused((p) => {
        const nextPaused = !p;
        if (hasYtAudio) {
          sendYouTubeCommand(shortsAudioIframeRef.current, nextPaused ? "pauseVideo" : "playVideo");
        }
        return nextPaused;
      });
      return;
    }
    if (vid.paused) {
      void vid.play().catch(() => {});
      setShortsPaused(false);
      if (hasYtAudio) {
        sendYouTubeCommand(shortsAudioIframeRef.current, "playVideo");
      }
    } else {
      vid.pause();
      setShortsPaused(true);
      if (hasYtAudio) {
        sendYouTubeCommand(shortsAudioIframeRef.current, "pauseVideo");
      }
    }
  };

  const savedPosts = useMemo(() => {
    const idSet = new Set(savedPostIds);
    return posts.filter((p) => idSet.has(p.id));
  }, [posts, savedPostIds]);

  const chatPartners = useMemo(() => {
    const me = activeActorId;
    const q = chatSearch.trim().toLowerCase();
    const others = profiles.filter((p) => p.userId !== me);

    const enriched = others.map((prof) => {
      const msgs = allMessages
        .filter((m) => m.senderId === prof.userId || m.receiverId === prof.userId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      const unread = msgs.filter((m) => m.senderId === prof.userId && !m.read).length;
      const lastMsg = msgs[0] || null;
      return { profile: prof, lastMsg, unread };
    });

    enriched.sort((a, b) => {
      if (a.lastMsg && b.lastMsg) {
        return Date.parse(b.lastMsg.createdAt) - Date.parse(a.lastMsg.createdAt);
      }
      if (a.lastMsg) return -1;
      if (b.lastMsg) return 1;
      const aFollow = activeProfileIdentity?.following.includes(a.profile.userId) ? 1 : 0;
      const bFollow = activeProfileIdentity?.following.includes(b.profile.userId) ? 1 : 0;
      return bFollow - aFollow;
    });

    if (!q) return enriched;
    return enriched.filter(
      (item) =>
        item.profile.name.toLowerCase().includes(q) ||
        item.profile.handle.toLowerCase().includes(q),
    );
  }, [profiles, allMessages, activeActorId, chatSearch, activeProfileIdentity]);

  const activeChatPartner = useMemo(
    () => (activeChatUserId ? profileMap.get(activeChatUserId) || null : null),
    [activeChatUserId, profileMap],
  );

  useEffect(() => {
    if (section !== "digichat" || !canActInCommunity || chatPartners.length === 0) return;
    const isDesktop = typeof window !== "undefined" && window.innerWidth >= 768;
    const validPartner = activeChatUserId && chatPartners.some((p) => p.profile.userId === activeChatUserId);
    if (!validPartner && (isDesktop || chatPartners.length === 1)) {
      setActiveChatUserId(chatPartners[0].profile.userId);
    }
  }, [section, canActInCommunity, activeChatUserId, chatPartners]);

  const renderPostCard = (post: CommunityPost) => {
    const liked = Boolean(activeActorId && post.likes.includes(activeActorId));
    const reposted = Boolean(activeActorId && (post.reposts || []).includes(activeActorId));
    const myReaction = activeActorId && post.reactions ? post.reactions[activeActorId] : undefined;
    const myReactionObj = DIGILOVE_OPTIONS.find((r) => r.id === myReaction);
    const bookmarked = savedPostIds.includes(post.id);
    const canDelete = Boolean(
      account.isCreator || (activeActorId && post.authorId === activeActorId),
    );
    const authorProf = profileMap.get(post.authorId);
    const commentsOpen = Boolean(openCommentsFor[post.id]);
    const isCollabTarget = Boolean(
      post.collabUserId && activeActorId && post.collabUserId === activeActorId && post.collabStatus === "pending",
    );

    const renderDescriptionWithMentions = (txt: string) => {
      const parts = txt.split(/(@[a-zA-Z0-9._]{3,24})/g);
      return parts.map((part, i) => {
        if (part.startsWith("@")) {
          const handleClean = part.slice(1).toLowerCase();
          const matched = profiles.find((p) => p.handle.toLowerCase() === handleClean);
          if (matched) {
            return (
              <button
                key={i}
                type="button"
                onClick={() => openCreatorProfile(matched.userId)}
                className="cursor-pointer font-bold text-[#0b3ba8] hover:underline"
              >
                {part}
              </button>
            );
          }
        }
        return <span key={i}>{part}</span>;
      });
    };

    return (
      <article
        key={post.id}
        className={`ai-float-card ai-enter-soft overflow-hidden rounded-3xl border shadow-xs ${
          isDark ? "border-slate-800 bg-[#0f172a] text-slate-100" : "border-[#dbe6f5] bg-white text-[#081120]"
        }`}
      >
        {/* Banner de crédito para Repost Digital */}
        {post.repostAuthorCredit && (
          <div className="border-b border-[#dbe6f5] bg-[#eff6ff] px-4 py-2 text-[11px] text-[#081120] dark:border-slate-800 dark:bg-blue-950/35 dark:text-slate-200">
            <p className="flex items-center gap-1.5 font-bold text-[#0b3ba8] dark:text-[#93c5fd]">
              <Repeat2 className="h-3.5 w-3.5" />
              Repostado por @{post.authorHandle} · Original de{" "}
              <button
                type="button"
                onClick={() => openCreatorProfile(post.repostAuthorCredit!.userId)}
                className="cursor-pointer underline"
              >
                {post.repostAuthorCredit.name}
              </button>
            </p>
            {post.repostComment && (
              <p className="mt-1 italic text-[#334155] dark:text-slate-300">“{post.repostComment}”</p>
            )}
          </div>
        )}
        {/* Header estilo Instagram */}
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => openCreatorProfile(post.authorId)}
            className="flex min-w-0 cursor-pointer items-center gap-3 text-left"
          >
            <div className="rounded-full bg-gradient-to-tr from-[#0b3ba8] via-[#2563eb] to-[#60a5fa] p-[2px]">
              <div className={`rounded-full p-[1px] ${isDark ? "bg-[#0f172a]" : "bg-white"}`}>
                <AvatarCircle
                  name={post.authorName}
                  avatarUrl={authorProf?.avatarUrl || post.authorAvatar}
                  size="sm"
                  showOnline={authorProf?.privacy?.showActiveStatus}
                />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1">
                <span className={`truncate font-display text-sm font-extrabold hover:text-[#2563eb] ${isDark ? "text-white" : "text-[#081120]"}`}>
                  @{post.authorHandle || authorProf?.handle || "criador"}
                </span>
                {authorProf?.verified && (
                  <BadgeCheck className="h-4 w-4 shrink-0 text-[#2563eb]" />
                )}
                {post.collabUserName && post.collabStatus === "accepted" && (
                  <span className="rounded-lg bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-[#2563eb]">
                    + @{post.collabUserHandle || post.collabUserName}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748b]">
                <span>{post.authorName}</span>
                <span>·</span>
                <span>{formatRelativeTime(post.createdAt)}</span>
                {post.updatedAt && (
                  <span className="text-[10px] font-medium text-[#94a3b8]">(editado)</span>
                )}
                {post.location && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5 text-[#2563eb]">
                      <MapPin className="h-3 w-3" />
                      {post.location}
                    </span>
                  </>
                )}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5">
            {post.authorId !== activeActorId && (
              <button
                type="button"
                onClick={() => void handleToggleFollow(post.authorId)}
                disabled={busyActionId === post.authorId}
                className={`cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-60 ${
                  activeProfileIdentity?.following.includes(post.authorId)
                    ? "bg-[#dfeefd] text-[#0b3ba8]"
                    : (authorProf?.pendingFollowRequests || []).includes(activeActorId)
                    ? "bg-[#f4f8fd] text-[#475569]"
                    : "text-[#0b3ba8] hover:bg-[#f4f8fd]"
                }`}
              >
                {activeProfileIdentity?.following.includes(post.authorId)
                  ? "Seguindo"
                  : (authorProf?.pendingFollowRequests || []).includes(activeActorId)
                  ? "Solicitado"
                  : "Seguir"}
              </button>
            )}
            <span className={`hidden rounded-lg px-2.5 py-1 font-mono-tech text-[10px] font-bold sm:inline-block ${isDark ? "bg-slate-800 text-sky-400" : "bg-[#f4f8fd] text-[#0b3ba8]"}`}>
              {post.category}
            </span>
          </div>
        </div>

        {/* Convite Colab Pendente */}
        {isCollabTarget && (
          <div className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#bfd5f2] bg-[#f4f8fd] px-3.5 py-2.5 text-xs text-[#081120]">
            <span className="font-bold">@{post.authorHandle} convidou você para Colab nesta publicação!</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => void handleRespondCollab(post.id, "accept")}
                className="cursor-pointer rounded-lg bg-[#0b3ba8] px-3 py-1 text-[11px] font-bold text-white"
              >
                Aceitar
              </button>
              <button
                type="button"
                onClick={() => void handleRespondCollab(post.id, "reject")}
                className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-white px-3 py-1 text-[11px] font-bold text-[#64748b]"
              >
                Recusar
              </button>
            </div>
          </div>
        )}

        {/* Mídia (Vídeo Short ou Imagem/GIF) com duplo toque para DigiLove */}
        {(() => {
          const postEffect = getVisualEffectPreset(post.visualEffect);
          const effectStyle = getVisualEffectStyle(post.visualEffect);
          if (post.videoUrl) {
            return (
              <div
                onDoubleClick={() => void handleToggleDigiLove(post.id, true)}
                className="relative select-none overflow-hidden bg-[#081120]"
              >
                <video
                  src={post.videoUrl}
                  poster={post.previewImage}
                  controls
                  playsInline
                  muted={Boolean(post.audioTrack?.muteOriginalVideo)}
                  style={effectStyle}
                  onPlay={() => {
                    if (post.audioTrack && post.audioTrack.source !== "original") {
                      setExpandedAudioFor((prev) => ({ ...prev, [post.id]: true }));
                      setAutoplayAudioFor((prev) => ({ ...prev, [post.id]: true }));
                      if (post.audioTrack.source === "youtube_music") {
                        sendYouTubeCommand(postAudioIframeRefs.current[post.id], "playVideo");
                      }
                    }
                  }}
                  onPause={() => {
                    if (post.audioTrack?.source === "youtube_music") {
                      sendYouTubeCommand(postAudioIframeRefs.current[post.id], "pauseVideo");
                    }
                  }}
                  className="max-h-[540px] w-full object-contain"
                />
                {postEffect.overlayClass && <div className={postEffect.overlayClass} />}
                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-xl bg-[#0b3ba8]/90 px-2.5 py-1 font-mono-tech text-[10px] font-bold text-white shadow-sm">
                  <Clapperboard className="h-3 w-3" />
                  SHORT DIGITAL
                </span>
                {postEffect.id !== "normal" && (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-xl bg-black/60 px-2.5 py-1 font-mono-tech text-[10px] font-bold text-sky-200 backdrop-blur-xs">
                    <Wand2 className="h-3 w-3" />
                    {postEffect.label}
                  </span>
                )}
                {heartBurstId === post.id && (
                  <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                    <span className="absolute h-28 w-28 animate-ping rounded-full bg-rose-500/35" />
                    <Heart className="relative h-24 w-24 animate-bounce fill-rose-500 text-rose-500 drop-shadow-[0_8px_24px_rgba(244,63,94,0.75)]" />
                  </div>
                )}
              </div>
            );
          }
          if (post.previewImage) {
            return (
              <div
                onDoubleClick={() => void handleToggleDigiLove(post.id, true)}
                className="relative select-none overflow-hidden bg-[#081120]/5"
              >
                <img
                  src={post.previewImage}
                  alt={post.title}
                  style={effectStyle}
                  className="max-h-[540px] w-full cursor-pointer object-cover"
                />
                {postEffect.overlayClass && <div className={postEffect.overlayClass} />}
                {post.featured && (
                  <span className="absolute left-3 top-3 rounded-xl bg-[#0b3ba8]/90 px-2.5 py-1 font-mono-tech text-[10px] font-bold text-white shadow-sm">
                    DESTAQUE DIGITAL
                  </span>
                )}
                {postEffect.id !== "normal" && (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-xl bg-black/60 px-2.5 py-1 font-mono-tech text-[10px] font-bold text-sky-200 backdrop-blur-xs">
                    <Wand2 className="h-3 w-3" />
                    {postEffect.label}
                  </span>
                )}
                {heartBurstId === post.id && (
                  <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                    <span className="absolute h-28 w-28 animate-ping rounded-full bg-rose-500/35" />
                    <Heart className="relative h-24 w-24 animate-bounce fill-rose-500 text-rose-500 drop-shadow-[0_8px_24px_rgba(244,63,94,0.75)]" />
                  </div>
                )}
              </div>
            );
          }
          return null;
        })()}

        {/* Enquete interativa no post */}
        {post.poll && (
          <div className={`mx-4 mt-3 rounded-2xl border p-3.5 ${isDark ? "border-slate-800 bg-slate-900" : "border-[#dbe6f5] bg-[#f8fbff]"}`}>
            <p className="flex items-center gap-1.5 text-xs font-extrabold">
              <BarChart3 className="h-3.5 w-3.5 text-[#0b3ba8]" />
              {post.poll.question}
            </p>
            <div className="mt-2.5 space-y-1.5">
              {(() => {
                const totalVotes = post.poll.options.reduce((s, o) => s + o.votes.length, 0);
                return post.poll.options.map((opt) => {
                  const pct = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;
                  const voted = Boolean(activeActorId && opt.votes.includes(activeActorId));
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => void handleVotePostPoll(post.id, opt.id)}
                      className={`relative w-full cursor-pointer overflow-hidden rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors ${
                        voted
                          ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                          : isDark
                          ? "border-slate-700 bg-slate-800 text-slate-200 hover:border-sky-500"
                          : "border-[#dbe6f5] bg-white text-[#081120] hover:border-[#0b3ba8]"
                      }`}
                    >
                      <span
                        className="pointer-events-none absolute inset-y-0 left-0 bg-[#0b3ba8]/10 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                      <span className="relative flex items-center justify-between gap-2">
                        <span>{opt.text}</span>
                        <span className="font-mono-tech text-[10px]">{pct}% ({opt.votes.length})</span>
                      </span>
                    </button>
                  );
                });
              })()}
            </div>
          </div>
        )}

        {/* Barra de Áudio / Música vinculada */}
        {(post.videoUrl || (post.audioTrack && post.audioTrack.source !== "original")) && (() => {
          const track = post.audioTrack || { source: "original" as const, muteOriginalVideo: false };
          const embedUrl = getAudioEmbedUrl(track);
          const openUrl = getAudioOpenUrl(track);
          const isExternal = Boolean(embedUrl && track.source !== "original");
          const isExpanded = Boolean(expandedAudioFor[post.id]);
          const isSpotify = track.source === "spotify";
          const isYtMusic = track.source === "youtube_music";
          return (
            <div
              className={`border-b px-4 py-2.5 sm:px-5 ${
                isDark
                  ? "border-slate-800 bg-slate-900/70"
                  : isSpotify
                  ? "border-[#e4ebf5] bg-emerald-50/70"
                  : isYtMusic
                  ? "border-[#e4ebf5] bg-rose-50/70"
                  : "border-[#e4ebf5] bg-[#f8fbff]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white ${
                      isSpotify ? "bg-emerald-600" : isYtMusic ? "bg-rose-600" : "bg-[#0b3ba8]"
                    }`}
                  >
                    <Music2 className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className={`truncate text-xs font-extrabold ${isDark ? "text-white" : "text-[#081120]"}`}>
                      {track.title || getAudioSourceLabel(track.source)}
                      {track.artist ? <span className="font-semibold text-[#64748b]"> · {track.artist}</span> : null}
                    </p>
                    <p className="font-mono-tech text-[10px] font-bold uppercase tracking-wide text-[#64748b]">
                      {getAudioSourceLabel(track.source)}
                      {post.videoUrl
                        ? track.muteOriginalVideo
                          ? " · Som original silenciado"
                          : " · Som original preservado"
                        : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {isExternal && (
                    <button
                      type="button"
                      onClick={() => {
                        const willExpand = !expandedAudioFor[post.id];
                        setExpandedAudioFor((prev) => ({ ...prev, [post.id]: willExpand }));
                        setAutoplayAudioFor((prev) => ({ ...prev, [post.id]: willExpand }));
                      }}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold text-white ${
                        isSpotify ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                      }`}
                    >
                      <Play className="h-3 w-3" />
                      {isExpanded ? "Fechar Player" : "Tocar Áudio"}
                    </button>
                  )}
                  {openUrl && (
                    <a
                      href={openUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-1 text-[11px] font-bold text-[#081120] hover:border-[#0b3ba8]"
                    >
                      <ExternalLink className="h-3 w-3 text-[#0b3ba8]" />
                      Abrir
                    </a>
                  )}
                </div>
              </div>
              {isExternal && (isExpanded || (isYtMusic && Boolean(post.videoUrl))) && (() => {
                const activeEmbedUrl = getAudioEmbedUrl(track, {
                  autoplay: Boolean(autoplayAudioFor[post.id]),
                  loop: true,
                });
                if (!activeEmbedUrl) return null;
                return (
                  <div className="mt-2.5 overflow-hidden rounded-2xl border border-[#dbe6f5] bg-white shadow-xs">
                    <iframe
                      key={`${post.id}-${autoplayAudioFor[post.id] ? "play" : "idle"}`}
                      ref={(el) => {
                        postAudioIframeRefs.current[post.id] = el;
                      }}
                      src={activeEmbedUrl}
                      title={`Player ${getAudioSourceLabel(track.source)}`}
                      width="100%"
                      height={isSpotify ? 152 : 185}
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      className="block w-full border-0"
                    />
                    {isYtMusic && !autoplayAudioFor[post.id] && (
                      <div className="flex items-center justify-between bg-rose-50 px-3 py-1.5 text-[11px] text-rose-800">
                        <span className="font-semibold">Dê play no vídeo ou clique para tocar a música vinculada</span>
                        <button
                          type="button"
                          onClick={() => setAutoplayAudioFor((prev) => ({ ...prev, [post.id]: true }))}
                          className="cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-700"
                        >
                          Tocar agora
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          );
        })()}

        {/* Barra de ações: DigiLove (4 reações), Comentários, Repost, Compartilhar, Salvar */}
        <div className="px-4 pb-4 pt-3 sm:px-5">
          <div className="relative flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => void handleToggleDigiLove(post.id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setDigiLoveMenuFor((cur) => (cur === post.id ? null : post.id));
                  }}
                  title="Enviar DigiLove (ou escolha reação ao lado)"
                  className={`ai-icon-hover inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-all ${
                    liked
                      ? "bg-[#dfeefd] text-[#0b3ba8]"
                      : isDark
                      ? "text-slate-200 hover:bg-slate-800"
                      : "text-[#081120] hover:bg-[#f4f8fd] hover:text-[#0b3ba8]"
                  }`}
                >
                  {myReactionObj ? (
                    <span className="text-sm">{myReactionObj.emoji}</span>
                  ) : (
                    <Heart className={`h-4 w-4 ${liked ? "fill-[#0b3ba8] text-[#0b3ba8]" : ""}`} />
                  )}
                  <span>{myReactionObj ? myReactionObj.label : "DigiLove"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDigiLoveMenuFor((cur) => (cur === post.id ? null : post.id))}
                  title="Escolher reação DigiLove"
                  className={`ml-0.5 cursor-pointer rounded-lg p-1.5 text-[11px] ${isDark ? "text-slate-400 hover:bg-slate-800" : "text-[#64748b] hover:bg-[#f4f8fd]"}`}
                >
                  <Smile className="h-3.5 w-3.5" />
                </button>

                {digiLoveMenuFor === post.id && (
                  <div className={`ai-enter-soft absolute bottom-full left-0 z-20 mb-1.5 flex items-center gap-1 rounded-2xl border p-1.5 shadow-xl ${isDark ? "border-slate-700 bg-slate-900" : "border-[#dbe6f5] bg-white"}`}>
                    {DIGILOVE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => void handleReactDigiLove(post.id, opt.id)}
                        className="flex cursor-pointer items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-bold hover:bg-[#dfeefd] hover:text-[#0b3ba8]"
                      >
                        <span>{opt.emoji}</span>
                        <span className="hidden sm:inline">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  setOpenCommentsFor((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                }
                title="Comentar"
                className={`ai-icon-hover inline-flex cursor-pointer items-center gap-1 rounded-xl px-2 py-1.5 text-xs font-bold ${isDark ? "text-slate-200 hover:bg-slate-800" : "text-[#081120] hover:bg-[#f4f8fd] hover:text-[#0b3ba8]"}`}
              >
                <MessageCircle className="h-4 w-4" />
                <AnimatedCounter value={post.comments.length} />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (reposted) {
                    void handleRepost(post.id);
                  } else {
                    if (!canActInCommunity) {
                      promptSignIn();
                      return;
                    }
                    setRepostTargetPost(post);
                  }
                }}
                title={reposted ? "Remover repost" : "Fazer Repost Digital"}
                className={`ai-icon-hover inline-flex cursor-pointer items-center gap-1 rounded-xl px-2 py-1.5 text-xs font-bold ${
                  reposted
                    ? "bg-[#dfeefd] text-[#0b3ba8]"
                    : isDark
                    ? "text-slate-200 hover:bg-slate-800"
                    : "text-[#081120] hover:bg-[#f4f8fd]"
                }`}
              >
                <Repeat2 className="h-4 w-4" />
                <AnimatedCounter value={(post.reposts || []).length} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setRemixTargetPostId(post.id);
                  setSection("remix");
                }}
                title="Criar Digital Remix desta publicação"
                className={`ai-icon-hover inline-flex cursor-pointer items-center gap-1 rounded-xl px-2 py-1.5 text-xs font-bold ${isDark ? "text-slate-200 hover:bg-slate-800" : "text-[#081120] hover:bg-[#f4f8fd] hover:text-[#0b3ba8]"}`}
              >
                <Layers className="h-4 w-4" />
                <span className="hidden sm:inline">Remix</span>
              </button>

              <button
                type="button"
                onClick={() => void handleSharePost(post)}
                title="Compartilhar publicação"
                className={`ai-icon-hover inline-flex cursor-pointer items-center gap-1 rounded-xl px-2 py-1.5 text-xs font-bold ${isDark ? "text-slate-200 hover:bg-slate-800" : "text-[#081120] hover:bg-[#f4f8fd]"}`}
              >
                <Share2 className="h-4 w-4" />
                {(post.sharesCount || 0) > 0 && <AnimatedCounter value={post.sharesCount || 0} />}
              </button>

              {activeActorId !== post.authorId && (
                <button
                  type="button"
                  onClick={() => openDigiChatWith(post.authorId)}
                  title="Enviar mensagem no DigiChat"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl px-2 py-1.5 text-xs font-bold text-[#2563eb] hover:bg-[#f4f8fd]"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => toggleSaveBookmark(post.id)}
                title={bookmarked ? "Remover dos salvos" : "Salvar publicação"}
                className={`cursor-pointer rounded-xl p-2 ${
                  bookmarked ? "text-[#0b3ba8]" : "text-[#64748b] hover:bg-[#f4f8fd]"
                }`}
              >
                <Bookmark className={`h-4 w-4 ${bookmarked ? "fill-[#0b3ba8]" : ""}`} />
              </button>
              <button
                type="button"
                onClick={() => void handleReportPost(post.id)}
                title="Reportar conteúdo"
                className="cursor-pointer rounded-xl p-2 text-[#64748b] hover:bg-[#f4f8fd]"
              >
                <Flag className="h-4 w-4" />
              </button>
              {canDelete && (
                <>
                  <button
                    type="button"
                    onClick={() => openEditPostModal(post)}
                    title="Editar publicação"
                    className="cursor-pointer rounded-xl p-2 text-[#0b3ba8] hover:bg-[#f4f8fd]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeletePost(post)}
                    title="Excluir publicação"
                    className="cursor-pointer rounded-xl p-2 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Contagem DigiLove clicável */}
          <button
            type="button"
            onClick={() => post.likes.length > 0 && setLikersModalPost(post)}
            className={`mt-2 block text-left text-xs font-extrabold ${post.likes.length > 0 ? "cursor-pointer hover:underline" : ""} ${isDark ? "text-slate-100" : "text-[#081120]"}`}
          >
            {post.likes.length === 0 ? (
              "Seja o primeiro a enviar DigiLove"
            ) : post.likes.length === 1 ? (
              <>
                <AnimatedCounter value={1} /> DigiLove nesta publicação · Ver
              </>
            ) : (
              <>
                <AnimatedCounter value={post.likes.length} /> DigiLoves nesta publicação · Ver quem curtiu
              </>
            )}
          </button>

          {/* Legenda com @menções clicáveis */}
          <div className={`mt-1.5 text-sm leading-relaxed ${isDark ? "text-slate-300" : "text-[#334155]"}`}>
            <button
              type="button"
              onClick={() => openCreatorProfile(post.authorId)}
              className={`mr-1.5 cursor-pointer font-extrabold hover:text-[#2563eb] ${isDark ? "text-white" : "text-[#081120]"}`}
            >
              @{post.authorHandle || authorProf?.handle || "criador"}
            </button>
            <strong className={`font-bold ${isDark ? "text-white" : "text-[#081120]"}`}>{post.title}</strong>
            {" — "}
            {renderDescriptionWithMentions(post.description)}
            {post.tags && post.tags.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {post.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setSearchQuery(tag);
                      setSection("search");
                    }}
                    className="cursor-pointer text-xs font-bold text-[#2563eb] hover:underline"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
            <TranslationControl
              text={`${post.title} — ${post.description}`}
              darkMode={isDark}
              label="Traduzir"
            />
          </div>

          {/* Comentários + Respostas */}
          <div className={`mt-3 border-t pt-2.5 ${isDark ? "border-slate-800" : "border-[#f1f5f9]"}`}>
            {post.comments.length > 0 && (
              <div className="mb-2 space-y-2">
                {!commentsOpen && post.comments.length > 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      setOpenCommentsFor((prev) => ({ ...prev, [post.id]: true }))
                    }
                    className="cursor-pointer text-xs font-semibold text-[#64748b] hover:text-[#2563eb]"
                  >
                    Ver todos os {post.comments.length} comentários
                  </button>
                )}
                {(commentsOpen ? post.comments : post.comments.slice(-2)).map((c) => (
                  <div key={c.id} className="space-y-1">
                    <div className={`flex items-baseline justify-between gap-2 text-xs leading-relaxed ${isDark ? "text-slate-300" : "text-[#334155]"}`}>
                      <div>
                        <button
                          type="button"
                          onClick={() => c.authorId && openCreatorProfile(c.authorId)}
                          className={`mr-1.5 cursor-pointer font-extrabold hover:text-[#2563eb] ${isDark ? "text-white" : "text-[#081120]"}`}
                        >
                          {c.authorHandle ? `@${c.authorHandle}` : c.authorName}
                        </button>
                        <span>{c.text}</span>
                        <TranslationControl text={c.text} compact darkMode={isDark} />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingToComment({ postId: post.id, commentId: c.id });
                          setReplyInput("");
                        }}
                        className="shrink-0 cursor-pointer text-[10px] font-bold text-[#64748b] hover:text-[#2563eb]"
                      >
                        Responder
                      </button>
                    </div>
                    {(c.replies || []).length > 0 && (
                      <div className="ml-4 space-y-1 border-l-2 border-[#dbe6f5] pl-2.5">
                        {(c.replies || []).map((r) => (
                          <div key={r.id} className={`text-[11px] ${isDark ? "text-slate-400" : "text-[#475569]"}`}>
                            <strong className={isDark ? "text-slate-200" : "text-[#081120]"}>
                              @{r.authorHandle || r.authorName}
                            </strong>{" "}
                            {r.text}
                            <TranslationControl text={r.text} compact darkMode={isDark} />
                          </div>
                        ))}
                      </div>
                    )}
                    {replyingToComment?.postId === post.id && replyingToComment?.commentId === c.id && (
                      <div className="ml-4 flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={replyInput}
                          onChange={(e) => setReplyInput(e.target.value)}
                          placeholder={`Responder a @${c.authorHandle || c.authorName}...`}
                          className={`flex-1 rounded-lg border px-2.5 py-1 text-[11px] focus:outline-none ${isDark ? "border-slate-700 bg-slate-900 text-white" : "border-[#dbe6f5] bg-[#f8fafc]"}`}
                        />
                        <button
                          type="button"
                          onClick={() => void handleAddCommentReply(post.id, c.id)}
                          className="cursor-pointer rounded-lg bg-[#0b3ba8] px-2.5 py-1 text-[10px] font-bold text-white"
                        >
                          Enviar
                        </button>
                        <button
                          type="button"
                          onClick={() => setReplyingToComment(null)}
                          className="cursor-pointer text-[10px] font-bold text-[#64748b]"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={commentInputs[post.id] || ""}
                onChange={(e) =>
                  setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleAddComment(post.id);
                  }
                }}
                placeholder={
                  canActInCommunity
                    ? "Adicione um comentário..."
                    : "Entre na sua conta I.A DO DIGITAL para comentar..."
                }
                className={`flex-1 bg-transparent py-1.5 text-xs placeholder:text-[#94a3b8] focus:outline-none ${isDark ? "text-white" : "text-[#081120]"}`}
              />
              <button
                type="button"
                disabled={busyActionId === post.id || !(commentInputs[post.id] || "").trim()}
                onClick={() => void handleAddComment(post.id)}
                className="cursor-pointer text-xs font-extrabold text-[#2563eb] hover:text-[#0b3ba8] disabled:opacity-40"
              >
                Publicar
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className={`min-h-dvh transition-colors ${isDark ? "bg-[#020617] text-slate-100" : "bg-[#f8fafc] text-[#081120]"}`}>
      {/* ==================== DESKTOP SIDEBAR ==================== */}
      <aside className={`fixed inset-y-0 left-0 z-30 hidden w-[252px] flex-col justify-between overflow-y-auto border-r px-4 py-5 lg:flex ${isDark ? "border-slate-800 bg-[#0b1220]" : "border-[#dbe6f5] bg-white"}`}>
        <div>
          {/* Identidade Oficial: COMUNIDADE DIGITAL · I.A DO DIGITAL */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#dbe6f5] bg-white shadow-xs">
                <img
                  src={STUDIO_IMAGE_PATHS.mascot}
                  alt="I.A DO DIGITAL"
                  className="h-full w-full scale-[1.8] object-cover object-[50%_33%]"
                />
              </span>
              <div className="min-w-0 leading-tight">
                <p className={`truncate font-display text-sm font-extrabold tracking-tight ${isDark ? "text-white" : "text-[#081120]"}`}>
                  COMUNIDADE DIGITAL
                </p>
                <p className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#2563eb]">
                  I.A DO DIGITAL
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleCommunityTheme}
              title={isDark ? "Modo Claro" : "Modo Escuro"}
              className={`cursor-pointer rounded-xl p-1.5 ${isDark ? "bg-slate-800 text-amber-300" : "bg-[#f4f8fd] text-[#0b3ba8]"}`}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          <nav className="mt-5 space-y-1" aria-label="Menu da Comunidade Digital">
            {(
              [
                { id: "feed", label: "Início Digital", icon: Home, badge: 0 },
                { id: "shorts", label: "Reels / Shorts", icon: Clapperboard, badge: shortsPosts.length },
                { id: "groups", label: "Grupos Digitais", icon: Users, badge: 0 },
                { id: "play", label: "Digital Play", icon: Tv, badge: 0 },
                { id: "live", label: "Digital Ao Vivo", icon: Radio, badge: 0 },
                { id: "match", label: "Digital Match", icon: Sparkles, badge: 0 },
                { id: "gallery", label: "Galeria Coletiva", icon: ImageIcon, badge: 0 },
                { id: "wiki", label: "Digital Wiki", icon: BookOpen, badge: 0 },
                { id: "remix", label: "Digital Remix", icon: Layers, badge: 0 },
                { id: "translate", label: "Digital Tradução", icon: Languages, badge: 0 },
                { id: "explore", label: "Explore Digital", icon: Compass, badge: 0 },
                { id: "ranking", label: "Trends & Ranking", icon: TrendingUp, badge: 0 },
                { id: "insights", label: "Insights & Badges", icon: BarChart3, badge: 0 },
                { id: "search", label: "Pesquisa", icon: Search, badge: 0 },
                { id: "connections", label: "Conexões", icon: UserCheck, badge: 0 },
                { id: "digichat", label: "DigiChat", icon: MessageCircle, badge: unreadMessages },
                {
                  id: "notifications",
                  label: "Notificações",
                  icon: Bell,
                  badge: unreadNotifications,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2 text-xs sm:text-sm transition-colors ${
                    active
                      ? isDark
                        ? "bg-[#0b3ba8] font-extrabold text-white"
                        : "bg-[#dfeefd] font-extrabold text-[#0b3ba8]"
                      : isDark
                      ? "font-semibold text-slate-300 hover:bg-slate-800"
                      : "font-semibold text-[#334155] hover:bg-[#f4f8fd]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className={`h-4 w-4 ${active ? "stroke-[2.4]" : ""}`} />
                    <span>{item.label}</span>
                  </span>
                  {item.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono-tech text-[10px] font-extrabold ${
                        item.id === "shorts"
                          ? "bg-[#f4f8fd] text-[#0b3ba8]"
                          : "bg-rose-500 text-white"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => openPublishModal("image")}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2 text-xs sm:text-sm font-semibold ${isDark ? "text-sky-300 hover:bg-slate-800" : "text-[#334155] hover:bg-[#f4f8fd]"}`}
            >
              <PlusSquare className="h-4 w-4 text-[#2563eb]" />
              <span>Publicar</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (myProfile) openCreatorProfile(myProfile.userId, false);
                else {
                  setViewedProfileId("");
                  setSection("profile");
                }
              }}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2 text-xs sm:text-sm transition-colors ${
                section === "profile" && !showEditProfile && (!viewedProfileId || isViewingMyProfile)
                  ? isDark
                    ? "bg-[#0b3ba8] font-extrabold text-white"
                    : "bg-[#dfeefd] font-extrabold text-[#0b3ba8]"
                  : isDark
                  ? "font-semibold text-slate-300 hover:bg-slate-800"
                  : "font-semibold text-[#334155] hover:bg-[#f4f8fd]"
              }`}
            >
              <AvatarCircle
                name={myProfile?.name || "Perfil"}
                avatarUrl={myProfile?.avatarUrl}
                size="xs"
              />
              <span className="truncate">
                {myProfile ? `@${myProfile.handle}` : "Meu Perfil"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (myProfile) openCreatorProfile(myProfile.userId, true);
                else onNavigateAccount();
              }}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2 text-xs sm:text-sm transition-colors ${
                section === "profile" && showEditProfile
                  ? isDark
                    ? "bg-[#0b3ba8] font-extrabold text-white"
                    : "bg-[#dfeefd] font-extrabold text-[#0b3ba8]"
                  : isDark
                  ? "font-semibold text-slate-300 hover:bg-slate-800"
                  : "font-semibold text-[#334155] hover:bg-[#f4f8fd]"
              }`}
            >
              <Shield className="h-4 w-4" />
              <span>Privacidade</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2 text-xs sm:text-sm font-semibold ${isDark ? "text-slate-300 hover:bg-slate-800" : "text-[#334155] hover:bg-[#f4f8fd]"}`}
            >
              <BookOpen className="h-4 w-4 text-[#2563eb]" />
              <span>Regras da Comunidade</span>
            </button>
          </nav>
        </div>

        <div className={`mt-4 space-y-2 border-t pt-4 ${isDark ? "border-slate-800" : "border-[#e4ebf5]"}`}>
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="font-mono-tech text-[10px] font-bold uppercase text-[#52627a]">
              Nuvem Permanente
            </span>
            <CloudSyncButton
              compact
              onConnected={() => {
                showNotice("ok", "Nuvem Firebase conectada! Sincronizando perfis e publicações...");
                void loadBootstrap();
              }}
            />
          </div>
          <div className={`rounded-2xl border p-2.5 ${isDark ? "border-slate-800 bg-slate-900" : "border-[#dbe6f5] bg-[#f8fafc]"}`}>
            <p className="flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase text-[#2563eb]">
              <Link2 className="h-3 w-3" />
              Link Exclusivo
            </p>
            <p className="mt-0.5 truncate text-[11px] font-semibold text-[#64748b]">
              /comunidade
            </p>
            <button
              type="button"
              onClick={() => void handleCopyExclusiveLink()}
              className={`mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-bold ring-1 ${isDark ? "bg-slate-800 text-sky-300 ring-slate-700 hover:bg-slate-700" : "bg-white text-[#0b3ba8] ring-[#dbe6f5] hover:bg-[#dfeefd]"}`}
            >
              {copiedCommunityLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Link copiado!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copiar link próprio
                </>
              )}
            </button>
          </div>

          {account.isCreator && (
            <button
              type="button"
              onClick={() => openCreatorProfile(OFFICIAL_COMMUNITY_USER_ID, false)}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-[#081120] px-3 py-2.5 text-xs font-extrabold text-white hover:bg-[#0b3ba8]"
            >
              <Crown className="h-3.5 w-3.5 text-amber-300" />
              Perfil Oficial @iadodigital
            </button>
          )}
          {!canActInCommunity && (
            <button
              type="button"
              onClick={() => promptSignIn()}
              className="w-full cursor-pointer rounded-2xl bg-[#0b3ba8] px-3 py-2.5 text-xs font-extrabold text-white hover:bg-[#092f87]"
            >
              Entrar ou Cadastrar
            </button>
          )}
          {onBackToPlatform && (
            <button
              type="button"
              onClick={onBackToPlatform}
              className="flex w-full cursor-pointer items-center gap-2 rounded-2xl border border-[#dbe6f5] bg-[#f4f8fd] px-3.5 py-2.5 text-xs font-bold text-[#0b3ba8] hover:bg-[#dfeefd]"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar ao I.A DO DIGITAL
            </button>
          )}
        </div>
      </aside>

      {/* ==================== MOBILE TOP HEADER ==================== */}
      <header className={`sticky top-0 z-30 border-b backdrop-blur-md lg:hidden ${isDark ? "border-slate-800 bg-[#0b1220]/95" : "border-[#dbe6f5] bg-white/95"}`}>
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {onBackToPlatform && (
              <button
                type="button"
                onClick={onBackToPlatform}
                title="Voltar ao I.A DO DIGITAL"
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[#dbe6f5] bg-[#f4f8fd] px-2.5 py-1.5 text-[11px] font-bold text-[#0b3ba8]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar
              </button>
            )}
            <div className="min-w-0 leading-tight">
              <p className={`truncate font-display text-sm font-extrabold tracking-tight ${isDark ? "text-white" : "text-[#081120]"}`}>
                COMUNIDADE DIGITAL
              </p>
              <p className="font-mono-tech text-[9px] font-bold uppercase text-[#2563eb]">
                I.A DO DIGITAL · /comunidade
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={toggleCommunityTheme}
              aria-label="Alternar tema claro e escuro"
              className={`cursor-pointer rounded-xl p-2 ${isDark ? "text-amber-300" : "text-[#0b3ba8]"}`}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <CloudSyncButton
              compact
              onConnected={() => {
                showNotice("ok", "Nuvem Firebase conectada! Sincronizando perfis e publicações...");
                void loadBootstrap();
              }}
            />
            <button
              type="button"
              onClick={() => void handleCopyExclusiveLink()}
              aria-label="Copiar link exclusivo"
              title="Copiar link exclusivo (/comunidade)"
              className="cursor-pointer rounded-xl p-2 text-[#2563eb] hover:bg-[#f4f8fd]"
            >
              {copiedCommunityLink ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Link2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSection("search")}
              aria-label="Pesquisa"
              className={`cursor-pointer rounded-xl p-2 ${
                section === "search" ? "text-[#2563eb]" : isDark ? "text-slate-200" : "text-[#081120]"
              }`}
            >
              <Search className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => openPublishModal(section === "shorts" ? "video" : "image")}
              aria-label="Publicar"
              className="cursor-pointer rounded-xl p-2 text-[#2563eb]"
            >
              <PlusSquare className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setSection("notifications")}
              aria-label="Notificações"
              className={`relative cursor-pointer rounded-xl p-2 ${isDark ? "text-slate-200" : "text-[#081120]"}`}
            >
              <Bell className="h-5 w-5" />
              {unreadNotifications > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 font-mono-tech text-[9px] font-extrabold text-white">
                  {unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSection("digichat")}
              aria-label="DigiChat"
              className={`relative cursor-pointer rounded-xl p-2 ${isDark ? "text-slate-200" : "text-[#081120]"}`}
            >
              <MessageCircle className="h-5 w-5" />
              {unreadMessages > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0b3ba8] px-1 font-mono-tech text-[9px] font-extrabold text-white">
                  {unreadMessages}
                </span>
              )}
            </button>
          </div>
        </div>
        <div className="flex gap-1.5 overflow-x-auto px-3 pb-2 text-[11px] font-bold">
          {([
            { id: "explore", label: "Explore" },
            { id: "live", label: "Ao Vivo" },
            { id: "match", label: "Match" },
            { id: "gallery", label: "Galeria" },
            { id: "wiki", label: "Wiki" },
            { id: "remix", label: "Remix" },
            { id: "translate", label: "Tradução" },
            { id: "ranking", label: "Trends & Ranking" },
            { id: "insights", label: "Insights" },
            { id: "connections", label: "Conexões" },
          ] as const).map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => setSection(sub.id)}
              className={`shrink-0 cursor-pointer rounded-xl px-2.5 py-1 ${
                section === sub.id
                  ? "bg-[#0b3ba8] text-white"
                  : isDark
                  ? "bg-slate-800 text-slate-300"
                  : "bg-[#f4f8fd] text-[#0b3ba8]"
              }`}
            >
              {sub.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            className={`shrink-0 cursor-pointer rounded-xl px-2.5 py-1 ${
              isDark ? "bg-slate-800 text-sky-300" : "bg-[#f4f8fd] text-[#0b3ba8]"
            }`}
          >
            Regras
          </button>
        </div>
      </header>

      {/* ==================== MAIN SOCIAL APP VIEWPORT ==================== */}
      <main className="min-h-dvh pb-24 lg:pb-12 lg:pl-[252px]">
        <div className="mx-auto max-w-5xl px-3 pt-4 sm:px-6 sm:pt-6">
          {/* Aviso conta única para visitantes não autenticados */}
          {!canActInCommunity && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#bfdbfe] bg-white px-4 py-3 text-xs text-[#334155] shadow-xs">
              <p className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-[#0b3ba8]" />
                <span>
                  <strong>Conta única I.A DO DIGITAL:</strong> não precisa criar outro cadastro.
                  Entre com sua conta para curtir com <strong>DigiLove</strong>, seguir, comentar
                  e usar o <strong>DigiChat</strong>.
                </span>
              </p>
              <button
                type="button"
                onClick={() => promptSignIn()}
                className="cursor-pointer rounded-xl bg-[#0b3ba8] px-4 py-1.5 font-bold text-white hover:bg-[#092f87]"
              >
                Entrar / Cadastrar
              </button>
            </div>
          )}

          {/* Feedback Toast */}
          {feedback && (
            <div
              className={`mb-4 flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs font-bold shadow-xs ${
                feedback.type === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="cursor-pointer p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* ==================== 1. FEED PRINCIPAL ==================== */}
          {section === "feed" && (
            <div className="grid justify-center gap-8 xl:grid-cols-[minmax(0,540px)_310px]">
              <div className="mx-auto w-full max-w-[540px] space-y-5">
                {/* Stories Digitais (24h, estilo Instagram) */}
                <CommunityStories
                  profiles={profiles}
                  availablePublishProfiles={availablePublishProfiles}
                  myProfile={myProfile}
                  activeActorId={activeActorId}
                  canActInCommunity={canActInCommunity}
                  isCreator={Boolean(account.isCreator)}
                  currentUserId={account.user?.id}
                  onOpenProfile={(uid) => openCreatorProfile(uid)}
                  onOpenDigiChat={(uid) => openDigiChatWith(uid)}
                  onPromptSignIn={promptSignIn}
                  onProfileUpdated={applySavedProfile}
                  showNotice={showNotice}
                />

                {/* Alternador Para Você / Seguindo + Categorias */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className={`flex gap-1 rounded-2xl border p-1 ${isDark ? "border-slate-800 bg-slate-900" : "border-[#dbe6f5] bg-white"}`}>
                    <button
                      type="button"
                      onClick={() => setFeedMode("for_you")}
                      className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                        feedMode === "for_you"
                          ? "bg-[#0b3ba8] text-white"
                          : isDark ? "text-slate-300 hover:bg-slate-800" : "text-[#52627a] hover:bg-[#f4f8fd]"
                      }`}
                    >
                      Para Você
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedMode("following")}
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold ${
                        feedMode === "following"
                          ? "bg-[#0b3ba8] text-white"
                          : isDark ? "text-slate-300 hover:bg-slate-800" : "text-[#52627a] hover:bg-[#f4f8fd]"
                      }`}
                    >
                      Seguindo
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedMode("recent")}
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold ${
                        feedMode === "recent"
                          ? "bg-[#0b3ba8] text-white"
                          : isDark ? "text-slate-300 hover:bg-slate-800" : "text-[#52627a] hover:bg-[#f4f8fd]"
                      }`}
                    >
                      Mais recentes
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedMode("featured")}
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold ${
                        feedMode === "featured"
                          ? "bg-[#0b3ba8] text-white"
                          : isDark ? "text-slate-300 hover:bg-slate-800" : "text-[#52627a] hover:bg-[#f4f8fd]"
                      }`}
                    >
                      Em destaque
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {CATEGORIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCategory(c)}
                        className={`cursor-pointer rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                          category === c
                            ? "bg-[#dfeefd] text-[#0b3ba8] ring-1 ring-[#0b3ba8]/30"
                            : isDark ? "border border-slate-800 bg-slate-900 text-slate-300" : "border border-[#e4ebf5] bg-white text-[#52627a] hover:bg-[#f4f8fd]"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                {loading ? (
                  <div className={`rounded-3xl border p-10 text-center text-sm ${isDark ? "border-slate-800 bg-slate-900 text-slate-300" : "border-[#dbe6f5] bg-white text-[#52627a]"}`}>
                    Carregando Feed da Comunidade Digital...
                  </div>
                ) : filteredFeedPosts.length === 0 ? (
                  <div className={`rounded-3xl border border-dashed p-10 text-center ${isDark ? "border-slate-700 bg-slate-900" : "border-[#cbd5e1] bg-white"}`}>
                    <p className={`font-display text-lg font-extrabold ${isDark ? "text-white" : "text-[#081120]"}`}>
                      {feedMode === "following"
                        ? "Seu feed Seguindo ainda está vazio"
                        : "Nenhuma publicação nesta categoria"}
                    </p>
                    <p className="mt-1 text-xs text-[#64748b]">
                      Siga outros criadores em Conexões ou publique sua primeira criação!
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSection("connections")}
                        className="cursor-pointer rounded-xl border border-[#dbe6f5] bg-[#f4f8fd] px-4 py-2 text-xs font-bold text-[#0b3ba8]"
                      >
                        Descobrir Criadores
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          account.authenticated ? setShowPublish(true) : onNavigateAccount()
                        }
                        className="cursor-pointer rounded-xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white"
                      >
                        Nova Publicação
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">{filteredFeedPosts.map(renderPostCard)}</div>
                )}
              </div>

              {/* Coluna Direita Desktop estilo Instagram */}
              <aside className="hidden space-y-5 xl:block">
                {activeProfileIdentity && (
                  <div className="rounded-3xl border border-[#dbe6f5] bg-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openCreatorProfile(activeProfileIdentity.userId)}
                        className="flex min-w-0 cursor-pointer items-center gap-3 text-left"
                      >
                        <AvatarCircle
                          name={activeProfileIdentity.name}
                          avatarUrl={activeProfileIdentity.avatarUrl}
                          size="md"
                          showOnline={activeProfileIdentity.privacy.showActiveStatus}
                        />
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-extrabold text-[#081120]">
                            @{activeProfileIdentity.handle}
                          </p>
                          <p className="truncate text-xs text-[#64748b]">
                            {activeProfileIdentity.name}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => openCreatorProfile(activeProfileIdentity.userId, true)}
                        className="cursor-pointer text-xs font-bold text-[#0b3ba8] hover:underline"
                      >
                        Editar
                      </button>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[#f4f8fd] p-3 text-center">
                      <div>
                        <p className="font-display text-sm font-extrabold text-[#081120]">
                          <AnimatedCounter value={posts.filter((p) => p.authorId === activeProfileIdentity.userId).length} />
                        </p>
                        <p className="text-[10px] font-semibold text-[#64748b]">Posts</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openCreatorProfile(activeProfileIdentity.userId)}
                        className="cursor-pointer"
                      >
                        <p className="font-display text-sm font-extrabold text-[#081120]">
                          <AnimatedCounter value={activeProfileIdentity.followers.length} />
                        </p>
                        <p className="text-[10px] font-semibold text-[#64748b]">Seguidores</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => openCreatorProfile(activeProfileIdentity.userId)}
                        className="cursor-pointer"
                      >
                        <p className="font-display text-sm font-extrabold text-[#081120]">
                          <AnimatedCounter value={activeProfileIdentity.following.length} />
                        </p>
                        <p className="text-[10px] font-semibold text-[#64748b]">Seguindo</p>
                      </button>
                    </div>
                  </div>
                )}

                <div className="rounded-3xl border border-[#dbe6f5] bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-extrabold text-[#081120]">
                      Sugestões para você
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection("connections")}
                      className="cursor-pointer text-xs font-bold text-[#0b3ba8] hover:underline"
                    >
                      Ver tudo
                    </button>
                  </div>
                  <div className="mt-3.5 space-y-3">
                    {profiles
                      .filter((p) => p.userId !== activeActorId)
                      .slice(0, 6)
                      .map((prof) => {
                        const isFollowing = Boolean(
                          activeProfileIdentity?.following.includes(prof.userId),
                        );
                        const isRequested = Boolean(
                          (prof.pendingFollowRequests || []).includes(activeActorId),
                        );
                        return (
                          <div key={prof.userId} className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => openCreatorProfile(prof.userId)}
                              className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left"
                            >
                              <AvatarCircle
                                name={prof.name}
                                avatarUrl={prof.avatarUrl}
                                size="sm"
                                showOnline={prof.privacy?.showActiveStatus}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-extrabold text-[#081120]">
                                  @{prof.handle}
                                </p>
                                <p className="truncate text-[11px] text-[#64748b]">{prof.name}</p>
                              </div>
                            </button>
                            <button
                              type="button"
                              disabled={busyActionId === prof.userId}
                              onClick={() => void handleToggleFollow(prof.userId)}
                              className={`shrink-0 cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-bold disabled:opacity-60 ${
                                isFollowing
                                  ? "bg-[#dfeefd] text-[#0b3ba8]"
                                  : isRequested
                                  ? "bg-[#f4f8fd] text-[#475569]"
                                  : "text-[#0b3ba8] hover:bg-[#f4f8fd]"
                              }`}
                            >
                              {isFollowing ? "Seguindo" : isRequested ? "Solicitado" : "Seguir"}
                            </button>
                          </div>
                        );
                      })}
                    {profiles.filter((p) => p.userId !== activeActorId).length === 0 && (
                      <p className="text-xs text-[#64748b]">
                        Novos membros da I.A DO DIGITAL aparecerão aqui.
                      </p>
                    )}
                  </div>
                </div>
              </aside>
            </div>
          )}

          {/* ==================== 1A-PLUS. COMUNIDADES, DIGITAL PLAY, LIVE, RANKING, INSIGHTS ==================== */}
          {section === "groups" && (
            <GroupsHubSection
              posts={posts}
              profiles={profiles}
              activeActorId={activeActorId}
              canAct={canActInCommunity}
              isCreator={Boolean(account.isCreator)}
              darkMode={isDark}
              onPromptSignIn={() => promptSignIn()}
              onOpenPublishInGroup={(gid) => openPublishModal("image", false, gid)}
              onOpenProfile={(uid) => openCreatorProfile(uid)}
              showNotice={showNotice}
              renderPostCard={renderPostCard}
            />
          )}

          {section === "play" && (
            <DigitalPlaySection
              activeActorId={activeActorId}
              canAct={canActInCommunity}
              darkMode={isDark}
              onPromptSignIn={() => promptSignIn()}
              onOpenProfile={(uid) => openCreatorProfile(uid)}
              showNotice={showNotice}
            />
          )}

          {section === "live" && (
            <DigitalLiveSection
              activeActorId={activeActorId}
              canAct={canActInCommunity}
              isCreator={Boolean(account.isCreator)}
              darkMode={isDark}
              initialLiveId={pendingLiveTarget?.liveId}
              initialInviteCode={pendingLiveTarget?.inviteCode}
              onConsumeInitialLive={() => setPendingLiveTarget(null)}
              onPromptSignIn={() => promptSignIn()}
              showNotice={showNotice}
            />
          )}

          {section === "match" && (
            <DigitalMatchSection
              activeActorId={activeActorId}
              canAct={canActInCommunity}
              darkMode={isDark}
              myProfile={activeProfileIdentity}
              onOpenProfile={(uid) => openCreatorProfile(uid)}
              onStartChat={(uid) => openDigiChatWith(uid)}
              onPromptSignIn={() => promptSignIn()}
              showNotice={showNotice}
              onAchievement={(ach) =>
                window.dispatchEvent(new CustomEvent("ia-digital:achievement", { detail: ach }))
              }
            />
          )}

          {section === "gallery" && (
            <CollectiveGallerySection
              activeActorId={activeActorId}
              canAct={canActInCommunity}
              isCreator={Boolean(account.isCreator)}
              darkMode={isDark}
              onOpenProfile={(uid) => openCreatorProfile(uid)}
              onPromptSignIn={() => promptSignIn()}
              showNotice={showNotice}
              onAchievement={(ach) =>
                window.dispatchEvent(new CustomEvent("ia-digital:achievement", { detail: ach }))
              }
            />
          )}

          {section === "wiki" && (
            <DigitalWikiSection
              activeActorId={activeActorId}
              canAct={canActInCommunity}
              isCreator={Boolean(account.isCreator)}
              darkMode={isDark}
              onOpenProfile={(uid) => openCreatorProfile(uid)}
              onPromptSignIn={() => promptSignIn()}
              showNotice={showNotice}
            />
          )}

          {section === "remix" && (
            <DigitalRemixSection
              posts={posts}
              activeActorId={activeActorId}
              canAct={canActInCommunity}
              isCreator={Boolean(account.isCreator)}
              darkMode={isDark}
              initialOriginalPostId={remixTargetPostId}
              onOpenProfile={(uid) => openCreatorProfile(uid)}
              onPromptSignIn={() => promptSignIn()}
              onPostsRefresh={() => void loadBootstrap()}
              showNotice={showNotice}
            />
          )}

          {section === "translate" && (
            <DigitalTranslationSection
              darkMode={isDark}
              showNotice={showNotice}
            />
          )}

          {(section === "ranking" || section === "insights") && (
            <DigitalGrowthSection
              mode={section}
              posts={posts}
              activeActorId={activeActorId}
              canAct={canActInCommunity}
              darkMode={isDark}
              onSelectHashtag={(tag) => {
                setSearchQuery(tag);
                setSection("search");
              }}
              onOpenProfile={(uid) => openCreatorProfile(uid)}
              onPromptSignIn={() => promptSignIn()}
              showNotice={showNotice}
            />
          )}

          {/* ==================== 1B. SHORTS VERTICAIS ESTILO YOUTUBE SHORTS ==================== */}
          {section === "shorts" && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0b3ba8] text-white shadow-xs">
                    <Clapperboard className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className={`font-display text-xl font-extrabold ${isDark ? "text-white" : "text-[#081120]"}`}>
                      Shorts & Reels Digitais
                    </h2>
                    <p className="text-xs text-[#64748b]">
                      Vídeos curtos verticais (9:16) criados na Comunidade Digital.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {shortsPosts.length > 0 && (
                    <span className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 font-mono-tech text-xs font-bold text-[#0b3ba8]">
                      {clampedShortsIndex + 1} / {shortsPosts.length}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => openPublishModal("video")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#0b3ba8] px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#092f87]"
                  >
                    <Film className="h-4 w-4" />
                    Publicar Short
                  </button>
                </div>
              </div>

              {!activeShort ? (
                <div className="mx-auto max-w-md rounded-3xl border border-dashed border-[#cbd5e1] bg-white p-10 text-center">
                  <Clapperboard className="mx-auto h-12 w-12 text-[#0b3ba8]" />
                  <h3 className="mt-3 font-display text-lg font-extrabold text-[#081120]">
                    Nenhum Short publicado ainda
                  </h3>
                  <p className="mt-1 text-xs text-[#64748b]">
                    Envie seu primeiro vídeo vertical curto (.mp4, .webm ou .mov) ou importe um
                    vídeo da sua Biblioteca!
                  </p>
                  <button
                    type="button"
                    onClick={() => openPublishModal("video")}
                    className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#0b3ba8] px-5 py-2.5 text-xs font-extrabold text-white"
                  >
                    <PlusSquare className="h-4 w-4" />
                    Criar Primeiro Short
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-6 lg:flex-row lg:items-start">
                  {/* Player 9:16 + Controles laterais */}
                  <div className="flex items-center gap-3">
                    {(() => {
                      const shortEffect = getVisualEffectPreset(activeShort.visualEffect);
                      const shortEffectStyle = getVisualEffectStyle(activeShort.visualEffect);
                      return (
                    <div className="relative aspect-[9/16] w-[min(92vw,370px)] overflow-hidden rounded-3xl border border-[#1e293b] bg-[#081120] shadow-2xl">
                      {activeShort.videoUrl ? (
                        <video
                          key={activeShort.id}
                          ref={shortsVideoRef}
                          src={activeShort.videoUrl}
                          poster={activeShort.previewImage}
                          autoPlay
                          loop
                          playsInline
                          muted={shortsMuted || Boolean(activeShort.audioTrack?.muteOriginalVideo)}
                          style={shortEffectStyle}
                          onClick={toggleShortsPlayback}
                          onDoubleClick={() => void handleToggleDigiLove(activeShort.id, true)}
                          className="h-full w-full cursor-pointer object-cover"
                        />
                      ) : activeShort.previewImage ? (
                        <img
                          src={activeShort.previewImage}
                          alt={activeShort.title}
                          style={shortEffectStyle}
                          onDoubleClick={() => void handleToggleDigiLove(activeShort.id, true)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-[#0b3ba8] via-[#1e3a8a] to-[#081120] p-6 text-center text-white">
                          <Clapperboard className="h-12 w-12 text-white/80" />
                          <p className="mt-3 font-display text-lg font-extrabold">
                            {activeShort.title}
                          </p>
                          <p className="mt-2 text-xs text-white/80">{activeShort.description}</p>
                        </div>
                      )}
                      {shortEffect.overlayClass && <div className={shortEffect.overlayClass} />}
                      {heartBurstId === activeShort.id && (
                        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                          <span className="absolute h-28 w-28 animate-ping rounded-full bg-rose-500/35" />
                          <Heart className="relative h-24 w-24 animate-bounce fill-rose-500 text-rose-500 drop-shadow-[0_8px_24px_rgba(244,63,94,0.75)]" />
                        </div>
                      )}

                      {/* Gradiente inferior para legibilidade */}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/95 via-black/45 to-transparent" />

                      {/* Controles superiores (Play badge / Mute) */}
                      <div className="absolute inset-x-3 top-3 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 rounded-xl bg-black/55 px-2.5 py-1 font-mono-tech text-[10px] font-bold text-white backdrop-blur-xs">
                          <Clapperboard className="h-3 w-3 text-[#60a5fa]" />
                          SHORTS · {clampedShortsIndex + 1}/{shortsPosts.length}
                        </span>
                        {activeShort.videoUrl && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={toggleShortsPlayback}
                              aria-label={shortsPaused ? "Reproduzir" : "Pausar"}
                              className="cursor-pointer rounded-full bg-black/55 p-2 text-white backdrop-blur-xs hover:bg-black/75"
                            >
                              {shortsPaused ? (
                                <Play className="h-4 w-4" />
                              ) : (
                                <Pause className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const vid = shortsVideoRef.current;
                                const nextMuted = shortsAutoplayBlockedSound ? false : !shortsMuted;
                                setShortsMuted(nextMuted);
                                setShortsAutoplayBlockedSound(false);
                                if (vid) {
                                  vid.muted = nextMuted;
                                  if (!nextMuted) void vid.play().catch(() => {});
                                }
                                if (activeShort.audioTrack?.source === "youtube_music") {
                                  sendYouTubeCommand(shortsAudioIframeRef.current, nextMuted ? "mute" : "unMute");
                                  if (!nextMuted) sendYouTubeCommand(shortsAudioIframeRef.current, "playVideo");
                                }
                              }}
                              aria-label={shortsMuted || shortsAutoplayBlockedSound ? "Ativar som" : "Silenciar"}
                              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-2 text-[10px] font-extrabold text-white backdrop-blur-xs ${
                                shortsAutoplayBlockedSound
                                  ? "bg-[#0b3ba8] hover:bg-[#092f87] animate-pulse"
                                  : "bg-black/55 hover:bg-black/75"
                              }`}
                            >
                              {shortsMuted || shortsAutoplayBlockedSound ? (
                                <VolumeX className="h-4 w-4" />
                              ) : (
                                <Volume2 className="h-4 w-4" />
                              )}
                              {shortsAutoplayBlockedSound && <span>Ativar som</span>}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Indicador central de pausa */}
                      {activeShort.videoUrl && shortsPaused && (
                        <button
                          type="button"
                          onClick={toggleShortsPlayback}
                          aria-label="Continuar vídeo"
                          className="absolute inset-0 m-auto flex h-16 w-16 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-xs"
                        >
                          <Play className="ml-1 h-8 w-8 fill-white" />
                        </button>
                      )}

                      {/* Barra flutuante direita estilo YouTube Shorts */}
                      {(() => {
                        const shortLiked = Boolean(
                          activeActorId && activeShort.likes.includes(activeActorId),
                        );
                        const shortSaved = savedPostIds.includes(activeShort.id);
                        const canDeleteShort = Boolean(
                          account.isCreator ||
                            (activeActorId && activeShort.authorId === activeActorId),
                        );
                        return (
                          <div className="absolute bottom-24 right-2.5 flex flex-col items-center gap-3.5 text-white">
                            <button
                              type="button"
                              onClick={() => void handleToggleDigiLove(activeShort.id, true)}
                              className="flex cursor-pointer flex-col items-center gap-1"
                            >
                              <span
                                className={`flex h-11 w-11 items-center justify-center rounded-full backdrop-blur-xs ${
                                  shortLiked ? "bg-rose-500 text-white" : "bg-black/50 text-white"
                                }`}
                              >
                                <Heart
                                  className={`h-5 w-5 ${shortLiked ? "fill-white" : ""}`}
                                />
                              </span>
                              <span className="text-[11px] font-extrabold drop-shadow">
                                {activeShort.likes.length}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setShortsCommentsOpen((o) => !o)}
                              className="flex cursor-pointer flex-col items-center gap-1"
                            >
                              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs">
                                <MessageCircle className="h-5 w-5" />
                              </span>
                              <span className="text-[11px] font-extrabold drop-shadow">
                                {activeShort.comments.length}
                              </span>
                            </button>

                            {activeActorId !== activeShort.authorId && (
                              <button
                                type="button"
                                onClick={() => openDigiChatWith(activeShort.authorId)}
                                className="flex cursor-pointer flex-col items-center gap-1"
                              >
                                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs">
                                  <Send className="h-4 w-4" />
                                </span>
                                <span className="text-[10px] font-bold drop-shadow">DigiChat</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => toggleSaveBookmark(activeShort.id)}
                              className="flex cursor-pointer flex-col items-center gap-1"
                            >
                              <span
                                className={`flex h-11 w-11 items-center justify-center rounded-full backdrop-blur-xs ${
                                  shortSaved ? "bg-[#0b3ba8] text-white" : "bg-black/50 text-white"
                                }`}
                              >
                                <Bookmark
                                  className={`h-5 w-5 ${shortSaved ? "fill-white" : ""}`}
                                />
                              </span>
                              <span className="text-[10px] font-bold drop-shadow">
                                {shortSaved ? "Salvo" : "Salvar"}
                              </span>
                            </button>

                            {canDeleteShort && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditPostModal(activeShort)}
                                  title="Editar Short"
                                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#0b3ba8]/85 text-white backdrop-blur-xs"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeletePost(activeShort)}
                                  title="Excluir Short"
                                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-rose-600/80 text-white backdrop-blur-xs"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </>
                            )}
                          </div>
                        );
                      })()}

                      {/* Informações do criador e legenda na parte inferior */}
                      {(() => {
                        const shortAuthor = profileMap.get(activeShort.authorId);
                        const isFollowingAuthor = Boolean(
                          activeProfileIdentity?.following.includes(activeShort.authorId),
                        );
                        const isRequestedAuthor = Boolean(
                          (shortAuthor?.pendingFollowRequests || []).includes(activeActorId),
                        );
                        return (
                          <div className="absolute inset-x-3 bottom-3 pr-14 text-white">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openCreatorProfile(activeShort.authorId)}
                                className="flex min-w-0 cursor-pointer items-center gap-2 text-left"
                              >
                                <AvatarCircle
                                  name={activeShort.authorName}
                                  avatarUrl={shortAuthor?.avatarUrl || activeShort.authorAvatar}
                                  size="sm"
                                />
                                <span className="truncate font-display text-xs font-extrabold drop-shadow">
                                  @{activeShort.authorHandle || shortAuthor?.handle || "criador"}
                                </span>
                                {shortAuthor?.verified && (
                                  <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#60a5fa]" />
                                )}
                              </button>
                              {activeShort.authorId !== activeActorId && (
                                <button
                                  type="button"
                                  disabled={busyActionId === activeShort.authorId}
                                  onClick={() => void handleToggleFollow(activeShort.authorId)}
                                  className={`shrink-0 cursor-pointer rounded-full px-3 py-1 text-[10px] font-extrabold disabled:opacity-60 ${
                                    isFollowingAuthor
                                      ? "bg-white/20 text-white"
                                      : isRequestedAuthor
                                      ? "bg-white/30 text-white"
                                      : "bg-[#0b3ba8] text-white"
                                  }`}
                                >
                                  {isFollowingAuthor
                                    ? "Seguindo"
                                    : isRequestedAuthor
                                    ? "Solicitado"
                                    : "Seguir"}
                                </button>
                              )}
                            </div>
                            <p className="mt-2 line-clamp-1 font-display text-sm font-extrabold drop-shadow">
                              {activeShort.title}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-xs text-white/90 drop-shadow">
                              {activeShort.description}
                            </p>
                            {(() => {
                              const trk = activeShort.audioTrack || { source: "original" as const };
                              const hasExt = Boolean(getAudioEmbedUrl(trk));
                              const isSp = trk.source === "spotify";
                              const isYt = trk.source === "youtube_music";
                              return (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (hasExt) setShortsAudioOpen((v) => !v);
                                  }}
                                  className={`mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold backdrop-blur-xs ${
                                    isSp
                                      ? "cursor-pointer bg-emerald-600/90 text-white hover:bg-emerald-500"
                                      : isYt
                                      ? "cursor-pointer bg-rose-600/90 text-white hover:bg-rose-500"
                                      : "bg-black/55 text-white/95"
                                  }`}
                                >
                                  <Music2 className="h-3 w-3 shrink-0" />
                                  <span className="truncate">
                                    {trk.title
                                      ? `${trk.title}${trk.artist ? ` · ${trk.artist}` : ""}`
                                      : getAudioSourceLabel(trk.source)}
                                  </span>
                                </button>
                              );
                            })()}
                          </div>
                        );
                      })()}

                      {/* Gaveta de Áudio (Spotify / YouTube Music) no Short */}
                      {shortsAudioOpen && activeShort.audioTrack && (() => {
                        const trk = activeShort.audioTrack;
                        const embedUrl = getAudioEmbedUrl(trk);
                        const openUrl = getAudioOpenUrl(trk);
                        if (!embedUrl) return null;
                        return (
                          <div className="absolute inset-x-0 bottom-0 z-30 rounded-t-3xl bg-white p-4 text-[#081120] shadow-2xl">
                            <div className="mb-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">
                                  {getAudioSourceLabel(trk.source)}
                                </p>
                                <p className="truncate font-display text-sm font-extrabold">
                                  {trk.title || "Música vinculada"}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {openUrl && (
                                  <a
                                    href={openUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-2.5 py-1 text-[11px] font-bold text-[#0b3ba8]"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    Abrir
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setShortsAudioOpen(false)}
                                  className="cursor-pointer rounded-xl p-1 text-[#64748b] hover:bg-[#f4f8fd]"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                            <div className="overflow-hidden rounded-2xl border border-[#dbe6f5]">
                              <iframe
                                src={embedUrl}
                                title={`Áudio ${getAudioSourceLabel(trk.source)}`}
                                width="100%"
                                height={trk.source === "spotify" ? 152 : 190}
                                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                                loading="lazy"
                                className="block w-full border-0"
                              />
                            </div>
                          </div>
                        );
                      })()}

                      {/* Gaveta de Comentários no Short */}
                      {shortsCommentsOpen && (
                        <div className="absolute inset-x-0 bottom-0 z-20 flex max-h-[68%] flex-col rounded-t-3xl bg-white p-4 text-[#081120] shadow-2xl">
                          <div className="flex items-center justify-between border-b border-[#e4ebf5] pb-2.5">
                            <p className="font-display text-sm font-extrabold">
                              Comentários ({activeShort.comments.length})
                            </p>
                            <button
                              type="button"
                              onClick={() => setShortsCommentsOpen(false)}
                              className="cursor-pointer rounded-xl p-1 text-[#64748b] hover:bg-[#f4f8fd]"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                          <div className="flex-1 space-y-2.5 overflow-y-auto py-3">
                            {activeShort.comments.length === 0 ? (
                              <p className="py-6 text-center text-xs text-[#64748b]">
                                Nenhum comentário neste Short ainda.
                              </p>
                            ) : (
                              activeShort.comments.map((c) => (
                                <div key={c.id} className="text-xs leading-relaxed">
                                  <button
                                    type="button"
                                    onClick={() => c.authorId && openCreatorProfile(c.authorId)}
                                    className="mr-1.5 cursor-pointer font-extrabold text-[#0b3ba8]"
                                  >
                                    {c.authorHandle ? `@${c.authorHandle}` : c.authorName}
                                  </button>
                                  <span className="text-[#334155]">{c.text}</span>
                                </div>
                              ))
                            )}
                          </div>
                          <div className="flex items-center gap-2 border-t border-[#e4ebf5] pt-2.5">
                            <input
                              type="text"
                              value={commentInputs[activeShort.id] || ""}
                              onChange={(e) =>
                                setCommentInputs((prev) => ({
                                  ...prev,
                                  [activeShort.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  void handleAddComment(activeShort.id);
                                }
                              }}
                              placeholder="Comentar neste Short..."
                              className="flex-1 rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120] focus:border-[#0b3ba8] focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={
                                busyActionId === activeShort.id ||
                                !(commentInputs[activeShort.id] || "").trim()
                              }
                              onClick={() => void handleAddComment(activeShort.id)}
                              className="cursor-pointer rounded-xl bg-[#0b3ba8] px-3.5 py-2 text-xs font-extrabold text-white disabled:opacity-50"
                            >
                              Enviar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                      );
                    })()}

                    {/* Botões Anterior / Próximo estilo Shorts */}
                    {shortsPosts.length > 1 && (
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          disabled={clampedShortsIndex === 0}
                          onClick={() => {
                            setShortsCommentsOpen(false);
                            setShortsIndex((i) => Math.max(0, i - 1));
                          }}
                          title="Short anterior (Seta para cima)"
                          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#dbe6f5] bg-white text-[#081120] shadow-sm hover:bg-[#dfeefd] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <ChevronUp className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          disabled={clampedShortsIndex >= shortsPosts.length - 1}
                          onClick={() => {
                            setShortsCommentsOpen(false);
                            setShortsIndex((i) => Math.min(shortsPosts.length - 1, i + 1));
                          }}
                          title="Próximo Short (Seta para baixo)"
                          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#dbe6f5] bg-white text-[#081120] shadow-sm hover:bg-[#dfeefd] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <ChevronDown className="h-5 w-5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Player de Áudio vinculado SEMPRE ATIVO no Short (YouTube Music / Spotify) */}
                  {activeShort.audioTrack && activeShort.audioTrack.source !== "original" && (() => {
                    const trk = activeShort.audioTrack;
                    const embedUrl = getAudioEmbedUrl(trk, { autoplay: true, loop: true });
                    const openUrl = getAudioOpenUrl(trk);
                    if (!embedUrl) return null;
                    const isYt = trk.source === "youtube_music";
                    return (
                      <div className="w-full max-w-[390px] overflow-hidden rounded-3xl border border-[#dbe6f5] bg-white p-3.5 shadow-lg">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white ${
                                isYt ? "bg-rose-600" : "bg-emerald-600"
                              }`}
                            >
                              <Music2 className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="font-mono-tech text-[10px] font-bold uppercase text-[#52627a]">
                                {getAudioSourceLabel(trk.source)} · tocando com o Short
                              </p>
                              <p className="truncate text-xs font-extrabold text-[#081120]">
                                {trk.title || "Música vinculada"}
                                {trk.artist ? ` · ${trk.artist}` : ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setShortsAudioReloadKey((k) => k + 1);
                                sendYouTubeCommand(shortsAudioIframeRef.current, "unMute");
                                sendYouTubeCommand(shortsAudioIframeRef.current, "playVideo");
                              }}
                              className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white ${
                                isYt ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"
                              }`}
                            >
                              <Play className="h-3 w-3" />
                              Tocar
                            </button>
                            {openUrl && (
                              <a
                                href={openUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center rounded-xl border border-[#dbe6f5] bg-[#f8fbff] p-1.5 text-[#0b3ba8]"
                                title={`Abrir no ${getAudioSourceLabel(trk.source)}`}
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                        </div>
                        <div className="overflow-hidden rounded-2xl border border-[#e4ebf5] bg-black">
                          <iframe
                            key={`${activeShort.id}-short-audio-${shortsAudioReloadKey}`}
                            ref={shortsAudioIframeRef}
                            src={embedUrl}
                            title={`Áudio ${getAudioSourceLabel(trk.source)}`}
                            width="100%"
                            height={isYt ? 175 : 152}
                            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                            className="block w-full border-0"
                          />
                        </div>
                      </div>
                    );
                  })()}

                  {/* Fila lateral de Shorts + Descobrir Talentos */}
                  <div className="flex w-full max-w-sm flex-col gap-4">
                    {shortsPosts.length > 1 && (
                      <div className={`rounded-3xl border p-4 shadow-xs ${isDark ? "border-slate-800 bg-slate-900" : "border-[#dbe6f5] bg-white"}`}>
                        <h3 className={`font-display text-sm font-extrabold ${isDark ? "text-white" : "text-[#081120]"}`}>
                          Fila de Shorts ({shortsPosts.length})
                        </h3>
                        <div className="mt-3 max-h-[300px] space-y-2 overflow-y-auto pr-1">
                          {shortsPosts.map((sp, idx) => (
                            <button
                              key={sp.id}
                              type="button"
                              onClick={() => {
                                setShortsCommentsOpen(false);
                                setShortsIndex(idx);
                              }}
                              className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl p-2 text-left transition-colors ${
                                idx === clampedShortsIndex
                                  ? "bg-[#dfeefd] text-[#081120] ring-1 ring-[#0b3ba8]/30"
                                  : isDark ? "hover:bg-slate-800" : "hover:bg-[#f4f8fd]"
                              }`}
                            >
                              <div className="flex h-14 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#081120] text-white">
                                {sp.previewImage ? (
                                  <img
                                    src={sp.previewImage}
                                    alt={sp.title}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <Clapperboard className="h-4 w-4 text-[#60a5fa]" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-display text-xs font-extrabold">
                                  {sp.title}
                                </p>
                                <p className="truncate text-[11px] text-[#64748b]">
                                  @{sp.authorHandle || "criador"} · {sp.likes.length} DigiLoves · {sp.viewsCount || 0} views
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Área Exclusiva: Descobrir Talentos */}
                    <div className={`rounded-3xl border p-4 shadow-xs ${isDark ? "border-slate-800 bg-slate-900" : "border-[#dbe6f5] bg-white"}`}>
                      <div className="flex items-center gap-2">
                        <Flame className="h-4 w-4 text-[#2563eb]" />
                        <h3 className={`font-display text-sm font-extrabold ${isDark ? "text-white" : "text-[#081120]"}`}>
                          Descobrir Talentos
                        </h3>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#64748b]">
                        Novos criadores em destaque na Comunidade Digital.
                      </p>
                      <div className="mt-3 space-y-2.5">
                        {profiles
                          .filter((p) => p.userId !== activeActorId)
                          .slice(0, 4)
                          .map((tal) => {
                            const following = Boolean(
                              activeProfileIdentity?.following.includes(tal.userId),
                            );
                            const requested = Boolean(
                              (tal.pendingFollowRequests || []).includes(activeActorId),
                            );
                            return (
                              <div key={tal.userId} className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => openCreatorProfile(tal.userId)}
                                  className="flex min-w-0 cursor-pointer items-center gap-2 text-left"
                                >
                                  <AvatarCircle name={tal.name} avatarUrl={tal.avatarUrl} size="sm" />
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-extrabold">{tal.name}</p>
                                    <p className="truncate text-[10px] text-[#64748b]">@{tal.handle} · {tal.followers.length} seg.</p>
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  disabled={busyActionId === tal.userId}
                                  onClick={() => void handleToggleFollow(tal.userId)}
                                  className={`shrink-0 cursor-pointer rounded-xl px-2.5 py-1 text-[10px] font-bold disabled:opacity-60 ${
                                    following
                                      ? "bg-[#dfeefd] text-[#0b3ba8]"
                                      : requested
                                      ? "bg-[#f4f8fd] text-[#475569]"
                                      : "bg-[#0b3ba8] text-white"
                                  }`}
                                >
                                  {following ? "Seguindo" : requested ? "Solicitado" : "Seguir"}
                                </button>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ==================== 2. EXPLORE DIGITAL ==================== */}
          {section === "explore" && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#081120]">
                    Explore Digital
                  </h2>
                  <p className="text-xs text-[#64748b]">
                    Descubra artes, sites, capas e conteúdos criados pela comunidade.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold ${
                        category === c
                          ? "bg-[#0b3ba8] text-white"
                          : "border border-[#dbe6f5] bg-white text-[#52627a]"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              {explorePosts.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[#cbd5e1] bg-white p-10 text-center text-sm text-[#64748b]">
                  Nenhuma publicação encontrada para explorar nesta categoria.
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                  {explorePosts.map((post, idx) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => setDetailPost(post)}
                      className={`group relative cursor-pointer overflow-hidden rounded-xl border border-[#dbe6f5] bg-[#f4f8fd] text-left sm:rounded-2xl ${
                        idx % 7 === 0 ? "col-span-2 row-span-2 aspect-square" : "aspect-square"
                      }`}
                    >
                      {post.previewImage ? (
                        <img
                          src={post.previewImage}
                          alt={post.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full flex-col justify-between bg-gradient-to-br from-[#0b3ba8] to-[#1e3a8a] p-3 text-white sm:p-4">
                          <span className="font-mono-tech text-[10px] font-bold uppercase text-white/80">
                            {post.category}
                          </span>
                          <div>
                            <p className="line-clamp-2 font-display text-xs font-extrabold sm:text-sm">
                              {post.title}
                            </p>
                            <p className="mt-1 hidden line-clamp-2 text-[11px] text-white/80 sm:block">
                              {post.description}
                            </p>
                          </div>
                        </div>
                      )}
                      <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/75 via-black/15 to-transparent p-3 opacity-0 transition-opacity group-hover:opacity-100">
                        <span className="self-start rounded-lg bg-white/90 px-2 py-0.5 font-mono-tech text-[10px] font-bold text-[#0b3ba8]">
                          @{post.authorHandle || "criador"}
                        </span>
                        <div className="text-white">
                          <p className="truncate font-display text-xs font-extrabold">
                            {post.title}
                          </p>
                          <div className="mt-1 flex items-center gap-3 text-[11px] font-bold">
                            <span className="inline-flex items-center gap-1">
                              <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                              {post.likes.length}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MessageCircle className="h-3.5 w-3.5" />
                              {post.comments.length}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ==================== 3. PESQUISA ==================== */}
          {section === "search" && (
            <section className="space-y-6">
              <div className="rounded-3xl border border-[#dbe6f5] bg-white p-5 shadow-xs">
                <label className="block font-display text-sm font-extrabold text-[#081120]">
                  Pesquisar na Comunidade Digital
                </label>
                <div className="mt-2 flex items-center gap-2 rounded-2xl border border-[#dbe6f5] bg-[#f8fafc] px-4 py-3 focus-within:border-[#0b3ba8] focus-within:bg-white">
                  <Search className="h-4 w-4 text-[#64748b]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Busque contas, @usuário, publicações ou #hashtags..."
                    className="w-full bg-transparent text-sm text-[#081120] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="cursor-pointer text-xs font-bold text-[#64748b] hover:text-[#081120]"
                    >
                      Limpar
                    </button>
                  )}
                </div>
              </div>

              <div>
                <h3 className="font-display text-base font-extrabold text-[#081120]">
                  Perfis ({matchingProfilesSearch.length})
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {matchingProfilesSearch.map((prof) => {
                    const isFollowing = Boolean(
                      activeProfileIdentity?.following.includes(prof.userId),
                    );
                    const isRequested = Boolean(
                      (prof.pendingFollowRequests || []).includes(activeActorId),
                    );
                    const isSelf = activeActorId === prof.userId;
                    return (
                      <div
                        key={prof.userId}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#dbe6f5] bg-white p-4 shadow-xs"
                      >
                        <button
                          type="button"
                          onClick={() => openCreatorProfile(prof.userId)}
                          className="flex min-w-0 cursor-pointer items-center gap-3 text-left"
                        >
                          <AvatarCircle
                            name={prof.name}
                            avatarUrl={prof.avatarUrl}
                            size="md"
                            showOnline={prof.privacy?.showActiveStatus}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="truncate font-display text-sm font-extrabold text-[#081120]">
                                {prof.name}
                              </span>
                              {prof.verified && (
                                <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#0b3ba8]" />
                              )}
                            </div>
                            <p className="truncate text-xs text-[#64748b]">@{prof.handle}</p>
                            {prof.bio && (
                              <p className="mt-0.5 truncate text-[11px] text-[#52627a]">
                                {prof.bio}
                              </p>
                            )}
                          </div>
                        </button>

                        {!isSelf && (
                          <button
                            type="button"
                            disabled={busyActionId === prof.userId}
                            onClick={() => void handleToggleFollow(prof.userId)}
                            className={`shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold disabled:opacity-60 ${
                              isFollowing
                                ? "bg-[#dfeefd] text-[#0b3ba8]"
                                : isRequested
                                ? "bg-[#f4f8fd] text-[#475569]"
                                : "bg-[#0b3ba8] text-white"
                            }`}
                          >
                            {isFollowing ? "Seguindo" : isRequested ? "Solicitado" : "Seguir"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="font-display text-base font-extrabold text-[#081120]">
                  Publicações ({matchingPostsSearch.length})
                </h3>
                <div className="mt-3 grid gap-5 md:grid-cols-2">
                  {matchingPostsSearch.map(renderPostCard)}
                </div>
              </div>
            </section>
          )}

          {/* ==================== 4. CONEXÕES & SEGUIDORES ==================== */}
          {section === "connections" && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#081120]">Conexões</h2>
                  <p className="text-xs text-[#64748b]">
                    Acompanhe seus seguidores, quem você segue e novas conexões na comunidade.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#dbe6f5] bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setConnTab("discover")}
                    className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                      connTab === "discover" ? "bg-[#0b3ba8] text-white" : "text-[#52627a]"
                    }`}
                  >
                    Descobrir ({profiles.filter((p) => p.userId !== activeActorId).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setConnTab("following")}
                    className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                      connTab === "following" ? "bg-[#0b3ba8] text-white" : "text-[#52627a]"
                    }`}
                  >
                    Seguindo ({activeProfileIdentity?.following.length || 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setConnTab("followers")}
                    className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                      connTab === "followers" ? "bg-[#0b3ba8] text-white" : "text-[#52627a]"
                    }`}
                  >
                    Seguidores ({activeProfileIdentity?.followers.length || 0})
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={connFilter}
                onChange={(e) => setConnFilter(e.target.value)}
                placeholder="Filtrar conexões por nome ou @usuário..."
                className="w-full max-w-md rounded-2xl border border-[#dbe6f5] bg-white px-4 py-2.5 text-xs text-[#081120] focus:border-[#0b3ba8] focus:outline-none"
              />

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {profiles
                  .filter((p) => {
                    if (p.userId === activeActorId) return false;
                    if (
                      connTab === "following" &&
                      !activeProfileIdentity?.following.includes(p.userId)
                    )
                      return false;
                    if (
                      connTab === "followers" &&
                      !activeProfileIdentity?.followers.includes(p.userId)
                    )
                      return false;
                    const q = connFilter.trim().toLowerCase();
                    if (
                      q &&
                      !p.name.toLowerCase().includes(q) &&
                      !p.handle.toLowerCase().includes(q)
                    ) {
                      return false;
                    }
                    return true;
                  })
                  .map((prof) => {
                    const isFollowing = Boolean(
                      activeProfileIdentity?.following.includes(prof.userId),
                    );
                    const isRequested = Boolean(
                      (prof.pendingFollowRequests || []).includes(activeActorId),
                    );
                    const followsMe = Boolean(
                      activeProfileIdentity?.followers.includes(prof.userId),
                    );
                    return (
                      <div
                        key={prof.userId}
                        className="flex flex-col justify-between rounded-3xl border border-[#dbe6f5] bg-white p-5 shadow-xs"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => openCreatorProfile(prof.userId)}
                              className="flex min-w-0 cursor-pointer items-center gap-3 text-left"
                            >
                              <AvatarCircle
                                name={prof.name}
                                avatarUrl={prof.avatarUrl}
                                size="md"
                                showOnline={prof.privacy?.showActiveStatus}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1">
                                  <p className="truncate font-display text-sm font-extrabold text-[#081120]">
                                    {prof.name}
                                  </p>
                                  {prof.verified && (
                                    <BadgeCheck className="h-4 w-4 shrink-0 text-[#0b3ba8]" />
                                  )}
                                </div>
                                <p className="truncate text-xs text-[#64748b]">@{prof.handle}</p>
                              </div>
                            </button>
                            {followsMe && (
                              <span className="rounded-lg bg-[#f4f8fd] px-2 py-0.5 font-mono-tech text-[10px] font-bold text-[#0b3ba8]">
                                Segue você
                              </span>
                            )}
                          </div>

                          <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#52627a]">
                            {prof.bio || "Criador na Comunidade Digital da I.A DO DIGITAL."}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#e4ebf5] pt-3">
                          <span className="text-[11px] font-semibold text-[#64748b]">
                            {prof.followers.length} seguidores
                          </span>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openDigiChatWith(prof.userId)}
                              className="cursor-pointer rounded-xl border border-[#dbe6f5] bg-[#f4f8fd] px-3 py-1.5 text-xs font-bold text-[#0b3ba8] hover:bg-[#dfeefd]"
                            >
                              DigiChat
                            </button>
                            <button
                              type="button"
                              disabled={busyActionId === prof.userId}
                              onClick={() => void handleToggleFollow(prof.userId)}
                              className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-bold disabled:opacity-60 ${
                                isFollowing
                                  ? "bg-[#dfeefd] text-[#0b3ba8]"
                                  : isRequested
                                  ? "bg-[#f4f8fd] text-[#475569]"
                                  : "bg-[#0b3ba8] text-white hover:bg-[#092f87]"
                              }`}
                            >
                              {isFollowing ? (
                                <>
                                  <UserCheck className="h-3.5 w-3.5" />
                                  Seguindo
                                </>
                              ) : isRequested ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  Solicitado
                                </>
                              ) : (
                                <>
                                  <UserPlus className="h-3.5 w-3.5" />
                                  Seguir
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </section>
          )}

          {/* ==================== 5. DIGICHAT (MENSAGENS DIRETAS) ==================== */}
          {section === "digichat" && (
            <section>
              {!canActInCommunity ? (
                <div className="rounded-3xl border border-[#dbe6f5] bg-white p-10 text-center shadow-xs">
                  <MessageCircle className="mx-auto h-10 w-10 text-[#0b3ba8]" />
                  <h2 className="mt-3 font-display text-xl font-extrabold text-[#081120]">
                    Entre para usar o DigiChat
                  </h2>
                  <p className="mx-auto mt-1 max-w-md text-xs text-[#64748b]">
                    Use sua conta única da I.A DO DIGITAL para enviar e receber mensagens privadas em
                    tempo real com outros membros da comunidade.
                  </p>
                  <button
                    type="button"
                    onClick={() => promptSignIn()}
                    className="mt-5 cursor-pointer rounded-2xl bg-[#0b3ba8] px-6 py-3 text-xs font-extrabold text-white"
                  >
                    Entrar ou Cadastrar
                  </button>
                </div>
              ) : (
                <div className="grid min-h-[560px] overflow-hidden rounded-3xl border border-[#dbe6f5] bg-white shadow-xs md:grid-cols-[310px_1fr]">
                  <div
                    className={`border-r border-[#e4ebf5] ${
                      activeChatUserId ? "hidden md:block" : "block"
                    }`}
                  >
                    <div className="border-b border-[#e4ebf5] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h2 className="font-display text-base font-extrabold text-[#081120]">
                            DigiChat
                          </h2>
                          <p className="text-[11px] text-[#64748b]">
                            {actAsOfficial
                              ? "Respondendo como @iadodigital"
                              : "Mensagens diretas da comunidade"}
                          </p>
                        </div>
                        {account.isCreator && account.authenticated && (
                          <button
                            type="button"
                            onClick={() => {
                              setViewedProfileId(
                                isViewingOfficialProfile ? (myProfile?.userId || "") : OFFICIAL_COMMUNITY_USER_ID,
                              );
                              setActiveChatUserId("");
                              setChatThread([]);
                            }}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1.5 text-[10px] font-extrabold ${
                              actAsOfficial
                                ? "bg-[#081120] text-white"
                                : "bg-[#dfeefd] text-[#0b3ba8]"
                            }`}
                          >
                            <Crown className="h-3 w-3 text-amber-300" />
                            {actAsOfficial ? "Modo Oficial" : "Usar @iadodigital"}
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={chatSearch}
                        onChange={(e) => setChatSearch(e.target.value)}
                        placeholder="Buscar conversa ou @usuário..."
                        className="mt-3 w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120] focus:border-[#0b3ba8] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="max-h-[480px] divide-y divide-[#f1f5f9] overflow-y-auto">
                      {chatPartners.map(({ profile, lastMsg, unread }) => {
                        const selected = activeChatUserId === profile.userId;
                        return (
                          <button
                            key={profile.userId}
                            type="button"
                            onClick={() => setActiveChatUserId(profile.userId)}
                            className={`flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors ${
                              selected ? "bg-[#dfeefd]/70" : "hover:bg-[#f8fafc]"
                            }`}
                          >
                            <AvatarCircle
                              name={profile.name}
                              avatarUrl={profile.avatarUrl}
                              size="sm"
                              showOnline={profile.privacy?.showActiveStatus}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="truncate text-xs font-extrabold text-[#081120]">
                                  {profile.name}
                                </span>
                                {unread > 0 && (
                                  <span className="rounded-full bg-[#0b3ba8] px-1.5 py-0.5 font-mono-tech text-[10px] font-extrabold text-white">
                                    {unread}
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-[11px] text-[#64748b]">
                                {lastMsg ? lastMsg.text : `@${profile.handle}`}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                      {chatPartners.length === 0 && (
                        <p className="p-5 text-center text-xs text-[#64748b]">
                          {actAsOfficial
                            ? "Quando novos membros criarem conta, as conversas deles aparecerão aqui."
                            : "Nenhum outro perfil disponível no momento."}
                        </p>
                      )}
                    </div>
                  </div>

                  <div
                    className={`flex flex-col ${
                      activeChatUserId ? "flex" : "hidden md:flex"
                    }`}
                  >
                    {activeChatPartner ? (
                      <>
                        <div className="flex items-center justify-between gap-3 border-b border-[#e4ebf5] px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setActiveChatUserId("")}
                              className="cursor-pointer rounded-xl p-1.5 text-[#52627a] hover:bg-[#f4f8fd] md:hidden"
                            >
                              <ArrowLeft className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openCreatorProfile(activeChatPartner.userId)}
                              className="flex cursor-pointer items-center gap-2.5 text-left"
                            >
                              <AvatarCircle
                                name={activeChatPartner.name}
                                avatarUrl={activeChatPartner.avatarUrl}
                                size="sm"
                                showOnline={activeChatPartner.privacy?.showActiveStatus}
                              />
                              <div>
                                <p className="font-display text-sm font-extrabold text-[#081120]">
                                  {activeChatPartner.name}
                                </p>
                                <p className="text-[11px] text-[#64748b]">
                                  @{activeChatPartner.handle}
                                  {activeChatPartner.privacy?.showActiveStatus ? " · Online" : ""}
                                </p>
                              </div>
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openCreatorProfile(activeChatPartner.userId)}
                              className="cursor-pointer rounded-xl bg-[#f4f8fd] px-3 py-1.5 text-xs font-bold text-[#0b3ba8]"
                            >
                              Ver Perfil
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleBlockUser(activeChatPartner.userId)}
                              title="Bloquear / Desbloquear"
                              className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="max-h-[410px] flex-1 space-y-3 overflow-y-auto bg-[#f8fafc] p-4">
                          {chatThread.length === 0 ? (
                            <div className="py-12 text-center text-xs text-[#64748b]">
                              Envie a primeira mensagem para iniciar a conversa no DigiChat com{" "}
                              <strong>{activeChatPartner.name}</strong>.
                            </div>
                          ) : (
                            chatThread.map((msg) => {
                              const mine = msg.senderId === activeActorId;
                              const reactionsVals = Object.values(msg.reactions || {});
                              return (
                                <div
                                  key={msg.id}
                                  className={`group flex flex-col ${mine ? "items-end" : "items-start"}`}
                                >
                                  <div
                                    className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-xs ${
                                      mine
                                        ? "bg-[#0b3ba8] text-white"
                                        : "border border-[#dbe6f5] bg-white text-[#081120]"
                                    }`}
                                  >
                                    {msg.replyToText && (
                                      <p className={`mb-1.5 border-l-2 pl-2 text-[10px] italic ${mine ? "border-sky-300 text-white/80" : "border-[#0b3ba8] text-[#64748b]"}`}>
                                        {msg.replyToText}
                                      </p>
                                    )}
                                    {msg.mediaUrl && (
                                      <img
                                        src={msg.mediaUrl}
                                        alt="Anexo DigiChat"
                                        className="mb-2 max-h-52 rounded-xl object-cover"
                                      />
                                    )}
                                    <span>{msg.text}</span>
                                    <TranslationControl text={msg.text} compact darkMode={isDark} />
                                  </div>
                                  <div className="mt-1 flex items-center gap-2 text-[10px] text-[#94a3b8]">
                                    <span>{formatRelativeTime(msg.createdAt)}</span>
                                    {reactionsVals.length > 0 && (
                                      <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] shadow-xs">
                                        {reactionsVals.join("")}
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setChatReplyTo({ id: msg.id, text: msg.text })}
                                      className="cursor-pointer font-bold text-[#0b3ba8] opacity-0 group-hover:opacity-100"
                                    >
                                      Responder
                                    </button>
                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100">
                                      {["❤️", "🔥", "👏"].map((em) => (
                                        <button
                                          key={em}
                                          type="button"
                                          onClick={() => void handleReactChatMessage(msg.id, em)}
                                          className="cursor-pointer hover:scale-110"
                                        >
                                          {em}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              );
                            })
                          )}
                          <div ref={chatEndRef} />
                        </div>

                        <div className="border-t border-[#e4ebf5] bg-white px-3.5 pt-2">
                          {chatError && (
                            <div className="mb-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-bold text-red-700">
                              {chatError}
                            </div>
                          )}
                          {chatReplyTo && (
                            <div className="mb-2 flex items-center justify-between rounded-xl border border-[#dbe6f5] bg-[#f4f8fd] px-3 py-1.5 text-[11px] text-[#081120]">
                              <span className="truncate">Respondendo: “{chatReplyTo.text}”</span>
                              <button
                                type="button"
                                onClick={() => setChatReplyTo(null)}
                                className="cursor-pointer p-0.5 text-[#64748b]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                          {chatMediaPreview && (
                            <div className="relative mb-2 inline-block">
                              <img src={chatMediaPreview} alt="Prévia anexo" className="h-20 rounded-xl border border-[#dbe6f5] object-cover" />
                              <button
                                type="button"
                                onClick={() => setChatMediaPreview(undefined)}
                                className="absolute -right-1.5 -top-1.5 cursor-pointer rounded-full bg-black/75 p-1 text-white"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                          <div className="mb-2 flex flex-wrap gap-1.5">
                            {["❤️ DigiLove!", "👏 Parabéns!", "🔥 Ficou incrível!", "🚀 Bora conectar!"].map(
                              (quick) => (
                                <button
                                  key={quick}
                                  type="button"
                                  disabled={sendingMsg}
                                  onClick={() => void sendDirectMessageText(quick, false)}
                                  className="cursor-pointer rounded-xl bg-[#f4f8fd] px-2.5 py-1 text-[11px] font-semibold text-[#0b3ba8] hover:bg-[#dfeefd] disabled:opacity-50"
                                >
                                  {quick}
                                </button>
                              ),
                            )}
                          </div>
                          <form onSubmit={handleSendDigiChat} className="flex items-center gap-2 pb-3.5">
                            <input
                              ref={chatMediaInputRef}
                              type="file"
                              accept="image/*,image/gif"
                              onChange={(e) => void handleUploadChatMedia(e)}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => chatMediaInputRef.current?.click()}
                              title="Enviar imagem ou GIF"
                              className="cursor-pointer rounded-xl border border-[#dbe6f5] bg-[#f4f8fd] p-2.5 text-[#0b3ba8] hover:bg-[#dfeefd]"
                            >
                              <ImageIcon className="h-4 w-4" />
                            </button>
                            <input
                              type="text"
                              value={chatDraft}
                              onChange={(e) => {
                                setChatDraft(e.target.value);
                                if (chatError) setChatError("");
                              }}
                              placeholder={`Mensagem para @${activeChatPartner.handle}...`}
                              className="flex-1 rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-4 py-2.5 text-xs text-[#081120] focus:border-[#0b3ba8] focus:bg-white focus:outline-none"
                            />
                            <button
                              type="submit"
                              disabled={sendingMsg || (!chatDraft.trim() && !chatMediaPreview)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0b3ba8] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#092f87] disabled:opacity-60"
                            >
                              <Send className="h-3.5 w-3.5" />
                              {sendingMsg ? "Enviando..." : "Enviar"}
                            </button>
                          </form>
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                        <MessageCircle className="h-10 w-10 text-[#0b3ba8]/40" />
                        <p className="mt-3 font-display text-base font-extrabold text-[#081120]">
                          Suas mensagens no DigiChat
                        </p>
                        <p className="mt-1 max-w-xs text-xs text-[#64748b]">
                          Escolha qualquer criador na lista ao lado para conversar de forma direta
                          e privada.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ==================== 6. NOTIFICAÇÕES ==================== */}
          {section === "notifications" && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#081120]">
                    Notificações em Tempo Real
                  </h2>
                  <p className="text-xs text-[#64748b]">
                    Envio instantâneo para DigiLoves, comentários, seguidores, grupos, Lives e mensagens no DigiChat.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {canActInCommunity && (
                    <button
                      type="button"
                      disabled={testingNotif}
                      onClick={() => void handleSendTestNotification()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#bfd5f2] bg-white px-4 py-2 text-xs font-bold text-[#0b3ba8] hover:bg-[#f4f8fd] disabled:opacity-60"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      {testingNotif ? "Enviando..." : "Enviar notificação de teste"}
                    </button>
                  )}
                  {canActInCommunity && unreadNotifications > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleMarkNotificationsRead()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#dfeefd] px-4 py-2 text-xs font-bold text-[#0b3ba8]"
                    >
                      <CheckCheck className="h-4 w-4" />
                      Marcar tudo como lido
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dbe6f5] bg-[#f4f8fd] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0b3ba8] text-white">
                    <Bell className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#081120]">
                      Alertas Instantâneos no App e no Navegador
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#475569]">
                      {browserNotifPerm === "granted" && browserNotifEnabled
                        ? "Alertas push e no app ativados! Você recebe notificações ao vivo de DigiLoves, seguidores, Lives e DigiChat."
                        : browserNotifPerm === "denied"
                        ? isInsideEmbeddedFrame()
                          ? "Alertas em tempo real no app e som estão ativos. Para popups externos do sistema, abra a plataforma em nova guia e permita notificações."
                          : "Alertas no app estão ativos. Para popups do navegador, permita notificações nas configurações do site."
                        : browserNotifPerm === "unsupported"
                        ? "Alertas em tempo real no app estão ativos neste dispositivo."
                        : "Alertas ao vivo no app já estão ativos. Ative também no navegador para receber fora desta aba."}
                    </p>
                  </div>
                </div>
                {browserNotifPerm !== "unsupported" && browserNotifPerm !== "denied" && (
                  <button
                    type="button"
                    onClick={() => void handleToggleBrowserNotifications()}
                    className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                      browserNotifPerm === "granted" && browserNotifEnabled
                        ? "border border-[#bfd5f2] bg-white text-[#0b3ba8] hover:bg-[#dfeefd]"
                        : "bg-[#0b3ba8] text-white hover:bg-[#092f87]"
                    }`}
                  >
                    {browserNotifPerm === "granted" && browserNotifEnabled
                      ? "Pausar push do navegador"
                      : "Permitir no navegador"}
                  </button>
                )}
              </div>

              {!canActInCommunity ? (
                <div className="rounded-3xl border border-[#dbe6f5] bg-white p-10 text-center">
                  <p className="text-sm font-bold text-[#081120]">
                    Entre na sua conta I.A DO DIGITAL para ver suas notificações.
                  </p>
                  <button
                    type="button"
                    onClick={onNavigateAccount}
                    className="mt-4 cursor-pointer rounded-xl bg-[#0b3ba8] px-5 py-2.5 text-xs font-bold text-white"
                  >
                    Acessar conta
                  </button>
                </div>
              ) : notifications.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[#cbd5e1] bg-white p-10 text-center text-xs text-[#64748b]">
                  Você ainda não possui notificações. Compartilhe projetos, siga criadores ou clique em &ldquo;Enviar notificação de teste&rdquo; acima!
                </div>
              ) : (
                <div className="divide-y divide-[#e4ebf5] overflow-hidden rounded-3xl border border-[#dbe6f5] bg-white shadow-xs">
                  {notifications.map((n) => {
                    const actorProf = profileMap.get(n.actorId);
                    const actionLabel =
                      n.type === "digilove"
                        ? "enviou DigiLove na sua publicação"
                        : n.type === "comment"
                        ? "comentou na sua publicação"
                        : n.type === "follow"
                        ? "começou a seguir você"
                        : n.type === "follow_request"
                        ? "solicitou para seguir você"
                        : n.type === "collab"
                        ? "convidou você para uma colab"
                        : n.type === "group"
                        ? "interagiu em uma comunidade"
                        : n.type === "live"
                        ? "iniciou uma transmissão ao vivo"
                        : "enviou uma mensagem no DigiChat";

                    return (
                      <div
                        key={n.id}
                        className={`flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 ${
                          n.read ? "bg-white" : "bg-[#f4f8fd]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (!n.read) void handleMarkNotificationsRead(n.id);
                            if (n.type === "digichat") {
                              openDigiChatWith(n.actorId);
                            } else if (n.type === "live") {
                              setSection("live");
                            } else if (n.type === "group") {
                              setSection("groups");
                            } else if (n.postId) {
                              const found = posts.find((p) => p.id === n.postId);
                              if (found) setDetailPost(found);
                              else openCreatorProfile(n.actorId);
                            } else {
                              openCreatorProfile(n.actorId);
                            }
                          }}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                        >
                          <AvatarCircle
                            name={n.actorName}
                            avatarUrl={actorProf?.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-xs text-[#334155]">
                              <strong className="text-[#081120]">{n.actorName}</strong>{" "}
                              <span className="text-[#64748b]">@{n.actorHandle}</span>{" "}
                              {actionLabel}
                            </p>
                            {n.previewText && (
                              <p className="mt-0.5 truncate text-[11px] font-semibold text-[#0b3ba8]">
                                “{n.previewText}”
                              </p>
                            )}
                          </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-2">
                          {!n.read && (
                            <span
                              className="h-2 w-2 rounded-full bg-[#0b3ba8]"
                              title="Não lida"
                            />
                          )}
                          <span className="text-[10px] text-[#94a3b8]">
                            {formatRelativeTime(n.createdAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* ==================== 7. PERFIL INDIVIDUAL & PRIVACIDADE ==================== */}
          {section === "profile" && (
            <section className="space-y-5">
              {/* Barra de navegação rápida no topo dos perfis */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSection("feed")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-[#dbe6f5] bg-white px-3.5 py-2 text-xs font-bold text-[#081120] hover:bg-[#f4f8fd]"
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-[#0b3ba8]" />
                  Voltar ao Feed
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  {personalProfile && activeViewedProfile?.userId !== personalProfile.userId && (
                    <button
                      type="button"
                      onClick={() => openCreatorProfile(personalProfile.userId, false)}
                      className="cursor-pointer rounded-2xl border border-[#0b3ba8]/30 bg-[#dfeefd] px-3.5 py-2 text-xs font-extrabold text-[#0b3ba8] hover:bg-[#cbe3fc]"
                    >
                      Meu Perfil Pessoal ({personalProfile.name})
                    </button>
                  )}
                  {!personalProfile && myProfile && activeViewedProfile?.userId !== myProfile.userId && (
                    <button
                      type="button"
                      onClick={() => openCreatorProfile(myProfile.userId, false)}
                      className="cursor-pointer rounded-2xl border border-[#dbe6f5] bg-white px-3.5 py-2 text-xs font-bold text-[#0b3ba8] hover:bg-[#f4f8fd]"
                    >
                      Ir para Meu Perfil (@{myProfile.handle})
                    </button>
                  )}
                  {account.isCreator && activeViewedProfile?.userId !== OFFICIAL_COMMUNITY_USER_ID && (
                    <button
                      type="button"
                      onClick={() => openCreatorProfile(OFFICIAL_COMMUNITY_USER_ID, false)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#081120] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0b3ba8]"
                    >
                      <Crown className="h-3.5 w-3.5 text-amber-300" />
                      Gerenciar Perfil Oficial @iadodigital
                    </button>
                  )}
                </div>
              </div>

              {account.isCreator && isViewingOfficialProfile && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#bfdbfe] bg-gradient-to-r from-[#081120] to-[#0b3ba8] px-5 py-4 text-white shadow-sm">
                  <div className="space-y-0.5">
                    <p className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      <Crown className="h-3.5 w-3.5" />
                      Controle Exclusivo do Criador
                    </p>
                    <p className="font-display text-sm font-extrabold">
                      Você está gerenciando o Perfil Oficial da A I.A DO DIGITAL
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowEditProfile((v) => !v)}
                      className="cursor-pointer rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-[#081120] hover:bg-[#f4f8fd]"
                    >
                      {showEditProfile ? "Fechar Edição Oficial" : "Editar Perfil Oficial"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openPublishModal("image", true)}
                      className="cursor-pointer rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25"
                    >
                      Publicar como @iadodigital
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setViewedProfileId(OFFICIAL_COMMUNITY_USER_ID);
                        setActiveChatUserId("");
                        setSection("digichat");
                      }}
                      className="cursor-pointer rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-600"
                    >
                      Abrir DigiChat Oficial
                    </button>
                  </div>
                </div>
              )}

              {!activeViewedProfile ? (
                <div className="rounded-3xl border border-[#dbe6f5] bg-white p-10 text-center">
                  <p className="font-display text-lg font-extrabold text-[#081120]">
                    Entre na sua conta para criar e personalizar seu perfil
                  </p>
                  <p className="mt-1 text-xs text-[#64748b]">
                    Seu perfil na Comunidade Digital usa a mesma conta do I.A DO DIGITAL.
                  </p>
                  <button
                    type="button"
                    onClick={() => promptSignIn()}
                    className="mt-4 cursor-pointer rounded-2xl bg-[#0b3ba8] px-5 py-2.5 text-xs font-extrabold text-white"
                  >
                    Entrar ou Cadastrar
                  </button>
                </div>
              ) : (() => {
                const isDarkPro = activeViewedProfile.profileTheme === "dark_pro";
                return (
                <>
                  <div
                    className={`overflow-hidden rounded-3xl border shadow-xs ${
                      isDarkPro
                        ? "border-slate-800 bg-[#081120] text-white"
                        : activeViewedProfile.profileTheme === "ocean"
                        ? "border-[#cfe2fb] bg-[#f4f9ff] text-[#081120]"
                        : activeViewedProfile.profileTheme === "sunset"
                        ? "border-amber-200 bg-gradient-to-br from-white via-amber-50/40 to-rose-50/40 text-[#081120]"
                        : "border-[#dbe6f5] bg-white text-[#081120]"
                    }`}
                  >
                    {/* Capa limpa com z-0 para nunca sobrepor o avatar nem os textos */}
                    <div
                      className="relative z-0 h-32 w-full overflow-hidden sm:h-40"
                      style={{
                        background: activeViewedProfile.coverImageUrl
                          ? undefined
                          : `linear-gradient(120deg, ${activeViewedProfile.coverHex || "#0b3ba8"}, #1e3a8a)`,
                      }}
                    >
                      {activeViewedProfile.coverImageUrl && (
                        <img
                          src={activeViewedProfile.coverImageUrl}
                          alt="Capa do perfil"
                          className="h-full w-full object-cover"
                        />
                      )}
                      {canEditViewedProfile && (
                        <>
                          <input
                            ref={quickCoverRef}
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleQuickCoverUpload(e)}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => quickCoverRef.current?.click()}
                            disabled={savingProfile}
                            className="absolute right-3 top-3 z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950/70 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-xs hover:bg-slate-950/90 disabled:opacity-60"
                          >
                            <ImageIcon className="h-3.5 w-3.5" />
                            {activeViewedProfile.coverImageUrl ? "Trocar Capa" : "Foto de Capa"}
                          </button>
                        </>
                      )}
                    </div>

                    <div className="relative z-10 px-5 pb-6 sm:px-7">
                      {/* Linha 1: Apenas Avatar sobrepõe a borda inferior da capa; botões ficam abaixo da capa */}
                      <div className="flex flex-wrap items-end justify-between gap-4">
                        <div
                          className={`relative z-10 -mt-12 shrink-0 rounded-full p-1.5 shadow-md sm:-mt-14 ${
                            isDarkPro ? "bg-[#081120]" : "bg-white"
                          }`}
                        >
                          <AvatarCircle
                            name={activeViewedProfile.name}
                            avatarUrl={activeViewedProfile.avatarUrl}
                            size="xl"
                            showOnline={activeViewedProfile.privacy?.showActiveStatus}
                          />
                          {canEditViewedProfile && (
                            <>
                              <input
                                ref={quickAvatarRef}
                                type="file"
                                accept="image/*"
                                onChange={(e) => void handleQuickAvatarUpload(e)}
                                className="hidden"
                              />
                              <button
                                type="button"
                                onClick={() => quickAvatarRef.current?.click()}
                                disabled={savingProfile}
                                title="Trocar foto de perfil"
                                className="absolute bottom-1 right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#0b3ba8] text-white shadow-md hover:bg-[#092f87] disabled:opacity-60"
                              >
                                <Camera className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2 pt-2">
                          {canEditViewedProfile ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setShowEditProfile((v) => !v)}
                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-4 py-2 text-xs font-bold ${
                                  isDarkPro
                                    ? "border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800"
                                    : "border-[#dbe6f5] bg-[#f4f8fd] text-[#0b3ba8] hover:bg-[#dfeefd]"
                                }`}
                              >
                                <Camera className="h-3.5 w-3.5" />
                                {showEditProfile ? "Fechar Edição" : "Editar Foto, Bio & Perfil"}
                              </button>
                              <button
                                type="button"
                                onClick={() => openPublishModal("image", isViewingOfficialProfile)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#0b3ba8] px-4 py-2 text-xs font-bold text-white hover:bg-[#092f87]"
                              >
                                <PlusSquare className="h-3.5 w-3.5" />
                                Publicar
                              </button>
                              <CloudSyncButton
                                onConnected={() => {
                                  showNotice("ok", "Nuvem Firebase conectada! Tudo salvo permanentemente.");
                                  void loadBootstrap();
                                }}
                              />
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => openDigiChatWith(activeViewedProfile.userId)}
                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-4 py-2 text-xs font-bold ${
                                  isDarkPro
                                    ? "border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800"
                                    : "border-[#dbe6f5] bg-[#f4f8fd] text-[#0b3ba8] hover:bg-[#dfeefd]"
                                }`}
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                DigiChat
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleToggleFollow(activeViewedProfile.userId)}
                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl px-5 py-2 text-xs font-bold ${
                                  activeProfileIdentity?.following.includes(activeViewedProfile.userId)
                                    ? "bg-[#dfeefd] text-[#0b3ba8]"
                                    : "bg-[#0b3ba8] text-white"
                                }`}
                              >
                                {activeProfileIdentity?.following.includes(activeViewedProfile.userId)
                                  ? "Seguindo"
                                  : (activeViewedProfile.pendingFollowRequests || []).includes(activeActorId)
                                  ? "Solicitado"
                                  : "Seguir"}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleToggleBlockUser(activeViewedProfile.userId)}
                                title="Bloquear ou desbloquear usuário"
                                className={`inline-flex cursor-pointer items-center gap-1 rounded-2xl border px-3 py-2 text-xs font-bold ${
                                  (myProfile?.blockedUsers || []).includes(activeViewedProfile.userId)
                                    ? "border-rose-300 bg-rose-50 text-rose-700"
                                    : "border-[#dbe6f5] bg-white text-[#64748b] hover:text-rose-600"
                                }`}
                              >
                                <Ban className="h-3.5 w-3.5" />
                                {(myProfile?.blockedUsers || []).includes(activeViewedProfile.userId) ? "Desbloquear" : "Bloquear"}
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Linha 2: Nome, Selos e @Usuário sempre abaixo da capa, sem sobreposição */}
                      <div className="mt-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-xl font-extrabold sm:text-2xl">
                            {activeViewedProfile.name}
                          </h2>
                          {activeViewedProfile.verified && (
                            <BadgeCheck className={`h-5 w-5 shrink-0 ${isDarkPro ? "text-sky-400" : "text-[#0b3ba8]"}`} />
                          )}
                          {activeViewedProfile.roleTag && (
                            <span
                              className={`rounded-lg px-2.5 py-0.5 font-mono-tech text-[10px] font-bold ${
                                isDarkPro
                                  ? "bg-sky-950 text-sky-300 ring-1 ring-sky-800"
                                  : "bg-[#dfeefd] text-[#0b3ba8]"
                              }`}
                            >
                              {activeViewedProfile.roleTag}
                            </span>
                          )}
                          {activeViewedProfile.privacy?.isPrivate && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                                isDarkPro ? "bg-slate-800 text-slate-300" : "bg-[#f4f8fd] text-[#52627a]"
                              }`}
                            >
                              <Lock className="h-3 w-3" />
                              Conta Privada
                            </span>
                          )}
                        </div>
                        <p className={`mt-0.5 text-xs font-semibold ${isDarkPro ? "text-slate-300" : "text-[#64748b]"}`}>
                          @{activeViewedProfile.handle}
                        </p>
                      </div>

                      {activeViewedProfile.bio && (
                        <p className={`mt-3.5 max-w-2xl whitespace-pre-line text-sm leading-relaxed ${isDarkPro ? "text-slate-200" : "text-[#334155]"}`}>
                          {activeViewedProfile.bio}
                        </p>
                      )}

                      {activeViewedProfile.skills && activeViewedProfile.skills.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {activeViewedProfile.skills.map((sk) => (
                            <span
                              key={sk}
                              className={`rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                                isDarkPro
                                  ? "border border-slate-700 bg-slate-900 text-sky-300"
                                  : "border border-[#dbe6f5] bg-[#f4f8fd] text-[#0b3ba8]"
                              }`}
                            >
                              #{sk}
                            </span>
                          ))}
                        </div>
                      )}

                      {(activeViewedProfile.location ||
                        activeViewedProfile.websiteUrl ||
                        activeViewedProfile.instagramHandle ||
                        activeViewedProfile.youtubeUrl ||
                        activeViewedProfile.whatsappNumber) && (
                        <div className={`mt-3 flex flex-wrap items-center gap-3 text-xs font-semibold ${isDarkPro ? "text-slate-300" : "text-[#52627a]"}`}>
                          {activeViewedProfile.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className={`h-3.5 w-3.5 ${isDarkPro ? "text-sky-400" : "text-[#0b3ba8]"}`} />
                              {activeViewedProfile.location}
                            </span>
                          )}
                          {(() => {
                            const safeSite = toSafeHttpUrl(activeViewedProfile.websiteUrl);
                            if (!safeSite) return null;
                            return (
                              <a
                                href={safeSite}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`inline-flex items-center gap-1 font-bold hover:underline ${isDarkPro ? "text-sky-400" : "text-[#0b3ba8]"}`}
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                {activeViewedProfile.websiteUrl}
                              </a>
                            );
                          })()}
                          {activeViewedProfile.instagramHandle && (
                            <a
                              href={`https://instagram.com/${encodeURIComponent(activeViewedProfile.instagramHandle.replace(/^@+/, ""))}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-[#dfeefd] px-2.5 py-1 text-[11px] font-bold text-[#0b3ba8] hover:underline"
                            >
                              Instagram @{activeViewedProfile.instagramHandle.replace(/^@+/, "")}
                            </a>
                          )}
                          {(() => {
                            const safeYt = toSafeHttpUrl(activeViewedProfile.youtubeUrl);
                            if (!safeYt) return null;
                            return (
                              <a
                                href={safeYt}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 hover:underline"
                              >
                                YouTube
                              </a>
                            );
                          })()}
                          {(() => {
                            const digits = (activeViewedProfile.whatsappNumber || "").replace(/\D/g, "");
                            if (digits.length < 8) return null;
                            return (
                              <a
                                href={`https://wa.me/${digits}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:underline"
                              >
                                <MessageCircle className="h-3 w-3" /> WhatsApp
                              </a>
                            );
                          })()}
                        </div>
                      )}

                      {activeViewedProfile.pinnedNote && (
                        <div
                          className={`mt-3 inline-flex max-w-xl items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs ${
                            isDarkPro
                              ? "border-slate-700 bg-slate-900 text-slate-100"
                              : "border-[#dbe6f5] bg-[#f4f8fd] text-[#081120]"
                          }`}
                        >
                          <Sparkles className={`h-3.5 w-3.5 shrink-0 ${isDarkPro ? "text-sky-400" : "text-[#0b3ba8]"}`} />
                          <span className="font-semibold">{activeViewedProfile.pinnedNote}</span>
                        </div>
                      )}

                      <div className={`mt-4 flex flex-wrap gap-6 border-t pt-4 text-xs ${isDarkPro ? "border-slate-800" : "border-[#e4ebf5]"}`}>
                        <div>
                          <strong className={`font-display text-base ${isDarkPro ? "text-white" : "text-[#081120]"}`}>
                            <AnimatedCounter value={posts.filter((p) => p.authorId === activeViewedProfile.userId).length} />
                          </strong>{" "}
                          <span className={isDarkPro ? "text-slate-400" : "text-[#64748b]"}>publicações</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setFollowListModal("followers")}
                          className={`cursor-pointer ${isDarkPro ? "hover:text-sky-300" : "hover:text-[#0b3ba8]"}`}
                        >
                          <strong className={`font-display text-base ${isDarkPro ? "text-white" : "text-[#081120]"}`}>
                            <AnimatedCounter value={activeViewedProfile.followers.length} />
                          </strong>{" "}
                          <span className={isDarkPro ? "text-slate-400" : "text-[#64748b]"}>seguidores</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setFollowListModal("following")}
                          className={`cursor-pointer ${isDarkPro ? "hover:text-sky-300" : "hover:text-[#0b3ba8]"}`}
                        >
                          <strong className={`font-display text-base ${isDarkPro ? "text-white" : "text-[#081120]"}`}>
                            <AnimatedCounter value={activeViewedProfile.following.length} />
                          </strong>{" "}
                          <span className={isDarkPro ? "text-slate-400" : "text-[#64748b]"}>seguindo</span>
                        </button>
                      </div>
                      {/* Destaques Permanentes dos Stories no Perfil */}
                      {(activeViewedProfile.highlights || []).length > 0 && (
                        <div className={`mt-4 border-t pt-4 ${isDarkPro ? "border-slate-800" : "border-[#e4ebf5]"}`}>
                          <p className={`mb-2 font-mono-tech text-[10px] font-bold uppercase ${isDarkPro ? "text-slate-400" : "text-[#64748b]"}`}>
                            Destaques Permanentes
                          </p>
                          <div className="flex gap-3 overflow-x-auto pb-1">
                            {(activeViewedProfile.highlights || []).map((hl) => (
                              <button
                                key={hl.id}
                                type="button"
                                onClick={() => {
                                  setHighlightViewer(hl);
                                  setHighlightStoryIndex(0);
                                }}
                                className="flex w-16 shrink-0 cursor-pointer flex-col items-center gap-1 text-center"
                              >
                                <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 border-[#0b3ba8] bg-[#f4f8fd] p-0.5">
                                  {hl.coverUrl ? (
                                    <img src={hl.coverUrl} alt={hl.title} className="h-full w-full rounded-full object-cover" />
                                  ) : (
                                    <Sparkles className="h-5 w-5 text-[#0b3ba8]" />
                                  )}
                                </div>
                                <span className="w-full truncate text-[10px] font-bold">{hl.title}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Solicitações pendentes em conta privada */}
                      {canEditViewedProfile && (activeViewedProfile.pendingFollowRequests || []).length > 0 && (
                        <div className="mt-4 rounded-2xl border border-[#bfd5f2] bg-[#f4f8fd] p-3 text-[#081120]">
                          <p className="font-display text-xs font-extrabold text-[#0b3ba8]">
                            Solicitações para seguir ({activeViewedProfile.pendingFollowRequests?.length})
                          </p>
                          <div className="mt-2 space-y-2">
                            {(activeViewedProfile.pendingFollowRequests || []).map((reqUid) => {
                              const rp = profileMap.get(reqUid);
                              return (
                                <div key={reqUid} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs">
                                  <span className="font-bold">@{rp?.handle || reqUid}</span>
                                  <div className="flex gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => void handleRespondFollowRequest(reqUid, "accept")}
                                      className="cursor-pointer rounded-lg bg-[#0b3ba8] px-2.5 py-1 text-[10px] font-bold text-white"
                                    >
                                      Aceitar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleRespondFollowRequest(reqUid, "reject")}
                                      className="cursor-pointer rounded-lg border border-[#dbe6f5] px-2.5 py-1 text-[10px] font-bold text-[#64748b]"
                                    >
                                      Recusar
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Abas Publicações / Shorts / Salvos estilo Instagram */}
                    <div className={`flex border-t ${isDarkPro ? "border-slate-800" : "border-[#e4ebf5]"}`}>
                      <button
                        type="button"
                        onClick={() => setProfileGridTab("posts")}
                        className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 py-3 text-xs font-extrabold uppercase tracking-wider ${
                          profileGridTab === "posts"
                            ? isDarkPro
                              ? "border-t-2 border-sky-400 text-sky-400"
                              : "border-t-2 border-[#0b3ba8] text-[#0b3ba8]"
                            : isDarkPro
                            ? "text-slate-400"
                            : "text-[#64748b]"
                        }`}
                      >
                        <Grid3X3 className="h-4 w-4" />
                        Publicações
                      </button>
                      <button
                        type="button"
                        onClick={() => setProfileGridTab("shorts")}
                        className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 py-3 text-xs font-extrabold uppercase tracking-wider ${
                          profileGridTab === "shorts"
                            ? isDarkPro
                              ? "border-t-2 border-sky-400 text-sky-400"
                              : "border-t-2 border-[#0b3ba8] text-[#0b3ba8]"
                            : isDarkPro
                            ? "text-slate-400"
                            : "text-[#64748b]"
                        }`}
                      >
                        <Clapperboard className="h-4 w-4" />
                        Shorts ({profileShorts.length})
                      </button>
                      {canEditViewedProfile && (
                        <button
                          type="button"
                          onClick={() => setProfileGridTab("saved")}
                          className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 py-3 text-xs font-extrabold uppercase tracking-wider ${
                            profileGridTab === "saved"
                              ? isDarkPro
                                ? "border-t-2 border-sky-400 text-sky-400"
                                : "border-t-2 border-[#0b3ba8] text-[#0b3ba8]"
                              : isDarkPro
                              ? "text-slate-400"
                              : "text-[#64748b]"
                          }`}
                        >
                          <Bookmark className="h-4 w-4" />
                          Salvos ({savedPosts.length})
                        </button>
                      )}
                    </div>
                  </div>

                  {canEditViewedProfile && showEditProfile && (
                    <form
                      onSubmit={handleSaveProfile}
                      className="space-y-5 rounded-3xl border border-[#dbe6f5] bg-white p-6 shadow-xs"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-display text-lg font-extrabold text-[#081120]">
                            Personalizar Perfil, Bio & Privacidade
                          </h3>
                          <p className="text-xs text-[#64748b]">
                            Deixe seu perfil completo com foto, bio, especialidade, link e nota em
                            destaque.
                          </p>
                        </div>
                        <Shield className="h-5 w-5 text-[#0b3ba8]" />
                      </div>

                      <div className="flex flex-wrap items-center gap-4">
                        <AvatarCircle name={editName} avatarUrl={editAvatarUrl} size="lg" />
                        <div className="flex flex-wrap gap-2">
                          <input
                            ref={avatarInputRef}
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleUploadAvatar(e)}
                            className="hidden"
                          />
                          <input
                            ref={coverInputRef}
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleUploadCoverImage(e)}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => avatarInputRef.current?.click()}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#dfeefd] px-3.5 py-2 text-xs font-bold text-[#0b3ba8]"
                          >
                            <Camera className="h-3.5 w-3.5" />
                            Trocar foto do perfil
                          </button>
                          <button
                            type="button"
                            onClick={() => coverInputRef.current?.click()}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#dbe6f5] bg-[#f4f8fd] px-3.5 py-2 text-xs font-bold text-[#0b3ba8]"
                          >
                            <ImageIcon className="h-3.5 w-3.5" />
                            {editCoverImageUrl ? "Trocar foto da capa" : "Subir foto da capa"}
                          </button>
                          {editAvatarUrl && (
                            <button
                              type="button"
                              onClick={() => setEditAvatarUrl(undefined)}
                              className="cursor-pointer rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs font-bold text-red-600"
                            >
                              Remover foto
                            </button>
                          )}
                          {editCoverImageUrl && (
                            <button
                              type="button"
                              onClick={() => setEditCoverImageUrl(undefined)}
                              className="cursor-pointer rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs font-bold text-red-600"
                            >
                              Remover capa
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="text-xs font-bold text-[#334155]">Nome exibido</label>
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2.5 text-sm text-[#081120]"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-[#334155]">@Usuário único</label>
                          <input
                            type="text"
                            value={editHandle}
                            onChange={(e) => setEditHandle(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2.5 text-sm text-[#081120]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-[#334155]">
                          Categoria / Especialidade no Perfil
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={editRoleTag}
                          onChange={(e) => setEditRoleTag(e.target.value)}
                          placeholder="Ex.: Criador Digital, Designer IA, Editor de Vídeos..."
                          className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2.5 text-sm text-[#081120]"
                        />
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {ROLE_SUGGESTIONS.map((role) => (
                            <button
                              key={role}
                              type="button"
                              onClick={() => setEditRoleTag(role)}
                              className={`cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                                editRoleTag === role
                                  ? "bg-[#0b3ba8] text-white"
                                  : "bg-[#f4f8fd] text-[#0b3ba8] hover:bg-[#dfeefd]"
                              }`}
                            >
                              {role}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-[#334155]">
                            Bio / Apresentação
                          </label>
                          <span className="font-mono-tech text-[10px] font-bold text-[#64748b]">
                            {editBio.length} / 220
                          </span>
                        </div>
                        <textarea
                          rows={3}
                          maxLength={220}
                          value={editBio}
                          onChange={(e) => setEditBio(e.target.value)}
                          placeholder="Conte o que você cria na I.A DO DIGITAL..."
                          className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2.5 text-sm text-[#081120]"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-[#334155]">
                          Nota / Frase em destaque no perfil
                        </label>
                        <input
                          type="text"
                          maxLength={120}
                          value={editPinnedNote}
                          onChange={(e) => setEditPinnedNote(e.target.value)}
                          placeholder="Ex.: Novos projetos e artes disponíveis toda semana!"
                          className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2.5 text-sm text-[#081120]"
                        />
                      </div>

                      {/* Selos & Habilidades */}
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-[#334155]">
                          Selos & Habilidades ({editSkills.length}/6)
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {SKILL_SUGGESTIONS.map((s) => {
                            const active = editSkills.includes(s);
                            return (
                              <button
                                key={s}
                                type="button"
                                onClick={() => handleToggleEditSkill(s)}
                                className={`cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                                  active
                                    ? "bg-[#0b3ba8] text-white"
                                    : "bg-[#f4f8fd] text-[#0b3ba8] hover:bg-[#dfeefd]"
                                }`}
                              >
                                {active ? "✓ " : "+ "}
                                {s}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={editSkillDraft}
                            onChange={(e) => setEditSkillDraft(e.target.value)}
                            placeholder="Adicionar outra habilidade..."
                            className="flex-1 rounded-xl border border-[#dbe6f5] px-3 py-2 text-xs text-[#081120]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              handleToggleEditSkill(editSkillDraft);
                              setEditSkillDraft("");
                            }}
                            className="cursor-pointer rounded-xl bg-[#dfeefd] px-3.5 py-2 text-xs font-bold text-[#0b3ba8]"
                          >
                            Adicionar
                          </button>
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="text-xs font-bold text-[#334155]">
                            Localização (opcional)
                          </label>
                          <input
                            type="text"
                            maxLength={60}
                            value={editLocation}
                            onChange={(e) => setEditLocation(e.target.value)}
                            placeholder="Ex.: Rio de Janeiro, BR"
                            className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2.5 text-sm text-[#081120]"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-[#334155]">
                            Site ou Portfólio (opcional)
                          </label>
                          <input
                            type="text"
                            maxLength={160}
                            value={editWebsiteUrl}
                            onChange={(e) => setEditWebsiteUrl(e.target.value)}
                            placeholder="Ex.: https://seuportfolio.com"
                            className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2.5 text-sm text-[#081120]"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-[#334155]">
                            Instagram @ (opcional)
                          </label>
                          <input
                            type="text"
                            maxLength={40}
                            value={editInstagram}
                            onChange={(e) => setEditInstagram(e.target.value)}
                            placeholder="Ex.: @phdigitalartes"
                            className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2.5 text-sm text-[#081120]"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-[#334155]">
                            YouTube / WhatsApp (opcional)
                          </label>
                          <div className="mt-1 grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              maxLength={160}
                              value={editYoutube}
                              onChange={(e) => setEditYoutube(e.target.value)}
                              placeholder="Link YouTube"
                              className="w-full rounded-xl border border-[#dbe6f5] px-3 py-2.5 text-xs text-[#081120]"
                            />
                            <input
                              type="text"
                              maxLength={32}
                              value={editWhatsapp}
                              onChange={(e) => setEditWhatsapp(e.target.value)}
                              placeholder="WhatsApp +55..."
                              className="w-full rounded-xl border border-[#dbe6f5] px-3 py-2.5 text-xs text-[#081120]"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="text-xs font-bold text-[#334155]">
                            Tema Visual do Cartão de Perfil
                          </label>
                          <div className="mt-2 grid grid-cols-2 gap-1.5">
                            {[
                              { id: "classic" as const, label: "Clássico Claro" },
                              { id: "ocean" as const, label: "Azul Digital" },
                              { id: "dark_pro" as const, label: "Dark Pro" },
                              { id: "sunset" as const, label: "Gradiente Quente" },
                            ].map((th) => (
                              <button
                                key={th.id}
                                type="button"
                                onClick={() => setEditProfileTheme(th.id)}
                                className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold ${
                                  editProfileTheme === th.id
                                    ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                                    : "border-[#dbe6f5] bg-white text-[#475569]"
                                }`}
                              >
                                {th.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-bold text-[#334155]">
                            Cor da capa do perfil
                          </label>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {COVER_SWATCHES.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() => setEditCoverHex(hex)}
                                style={{ backgroundColor: hex }}
                                className={`h-8 w-8 cursor-pointer rounded-full border-2 ${
                                  editCoverHex === hex
                                    ? "scale-110 border-[#081120]"
                                    : "border-white"
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3 rounded-2xl border border-[#dbe6f5] bg-[#f4f8fd] p-4">
                        <h4 className="font-display text-sm font-extrabold text-[#081120]">
                          Configurações de Privacidade
                        </h4>

                        <label className="flex cursor-pointer items-center justify-between gap-3 text-xs">
                          <span>
                            <strong className="block text-[#081120]">Conta Privada</strong>
                            <span className="text-[#52627a]">
                              Apenas seguidores veem suas publicações no Feed, Explore e Perfil.
                            </span>
                          </span>
                          <input
                            type="checkbox"
                            checked={editPrivacy.isPrivate}
                            onChange={(e) =>
                              setEditPrivacy((p) => ({ ...p, isPrivate: e.target.checked }))
                            }
                            className="h-4 w-4 accent-[#0b3ba8]"
                          />
                        </label>

                        <label className="flex cursor-pointer items-center justify-between gap-3 text-xs">
                          <span>
                            <strong className="block text-[#081120]">
                              Permitir comentários nas publicações
                            </strong>
                            <span className="text-[#52627a]">
                              Desative se quiser receber apenas DigiLoves sem comentários.
                            </span>
                          </span>
                          <input
                            type="checkbox"
                            checked={editPrivacy.allowComments}
                            onChange={(e) =>
                              setEditPrivacy((p) => ({ ...p, allowComments: e.target.checked }))
                            }
                            className="h-4 w-4 accent-[#0b3ba8]"
                          />
                        </label>

                        <label className="flex cursor-pointer items-center justify-between gap-3 text-xs">
                          <span>
                            <strong className="block text-[#081120]">
                              Mostrar status ativo no DigiChat
                            </strong>
                            <span className="text-[#52627a]">
                              Exibe indicador verde discreto para suas conexões.
                            </span>
                          </span>
                          <input
                            type="checkbox"
                            checked={editPrivacy.showActiveStatus}
                            onChange={(e) =>
                              setEditPrivacy((p) => ({
                                ...p,
                                showActiveStatus: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 accent-[#0b3ba8]"
                          />
                        </label>

                        <div className="pt-1">
                          <label className="block text-xs font-bold text-[#081120]">
                            Quem pode enviar mensagens no DigiChat
                          </label>
                          <select
                            value={editPrivacy.allowMessagesFrom}
                            onChange={(e) =>
                              setEditPrivacy((p) => ({
                                ...p,
                                allowMessagesFrom: e.target.value as
                                  | "everyone"
                                  | "followers"
                                  | "nobody",
                              }))
                            }
                            className="mt-1.5 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs font-semibold text-[#081120]"
                          >
                            <option value="everyone">Qualquer membro da Comunidade Digital</option>
                            <option value="followers">Apenas seguidores e conexões</option>
                            <option value="nobody">Ninguém (DigiChat desativado)</option>
                          </select>
                        </div>
                      </div>

                      {profileSaveFeedback && (
                        <div
                          className={`rounded-2xl border px-4 py-2.5 text-xs font-bold ${
                            profileSaveFeedback.type === "ok"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-red-200 bg-red-50 text-red-700"
                          }`}
                        >
                          {profileSaveFeedback.text}
                        </div>
                      )}

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowEditProfile(false)}
                          className="cursor-pointer rounded-xl border border-[#dbe6f5] px-4 py-2 text-xs font-bold text-[#52627a]"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={savingProfile}
                          className="cursor-pointer rounded-xl bg-[#0b3ba8] px-5 py-2 text-xs font-extrabold text-white disabled:opacity-60"
                        >
                          {savingProfile ? "Salvando..." : "Salvar Perfil e Privacidade"}
                        </button>
                      </div>
                    </form>
                  )}

                  {profileGridTab === "saved" && canEditViewedProfile ? (
                    savedPosts.length === 0 ? (
                      <div className="rounded-3xl border border-dashed border-[#cbd5e1] bg-white p-10 text-center text-xs text-[#64748b]">
                        Você ainda não salvou publicações. Toque no ícone de marcador nos posts para
                        salvá-los aqui.
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                        {savedPosts.map((post) => (
                          <button
                            key={post.id}
                            type="button"
                            onClick={() => setDetailPost(post)}
                            className="group relative aspect-square cursor-pointer overflow-hidden rounded-xl border border-[#dbe6f5] bg-[#f4f8fd] text-left sm:rounded-2xl"
                          >
                            {post.videoUrl ? (
                              <video
                                src={post.videoUrl}
                                muted
                                className="h-full w-full object-cover"
                              />
                            ) : post.previewImage ? (
                              <img
                                src={post.previewImage}
                                alt={post.title}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full flex-col justify-between bg-gradient-to-br from-[#0b3ba8] to-[#1e3a8a] p-4 text-white">
                                <span className="font-mono-tech text-[10px] font-bold uppercase">
                                  {post.category}
                                </span>
                                <p className="line-clamp-3 font-display text-xs font-extrabold">
                                  {post.title}
                                </p>
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    )
                  ) : !canSeeProfilePosts ? (
                    <div className="rounded-3xl border border-[#dbe6f5] bg-white p-10 text-center">
                      <Lock className="mx-auto h-9 w-9 text-[#0b3ba8]" />
                      <h3 className="mt-3 font-display text-lg font-extrabold text-[#081120]">
                        Esta conta é privada
                      </h3>
                      <p className="mt-1 text-xs text-[#64748b]">
                        Siga @{activeViewedProfile.handle} para visualizar suas publicações e
                        projetos.
                      </p>
                    </div>
                  ) : profileGridTab === "shorts" ? (
                    profileShorts.length === 0 ? (
                      <div className="rounded-3xl border border-dashed border-[#cbd5e1] bg-white p-10 text-center text-xs text-[#64748b]">
                        Nenhum Short publicado neste perfil ainda.
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                        {profileShorts.map((post) => (
                          <button
                            key={post.id}
                            type="button"
                            onClick={() => {
                              const idx = shortsPosts.findIndex((s) => s.id === post.id);
                              if (idx >= 0) {
                                setShortsIndex(idx);
                                setSection("shorts");
                              } else {
                                setDetailPost(post);
                              }
                            }}
                            className="group relative aspect-[9/16] cursor-pointer overflow-hidden rounded-xl border border-[#dbe6f5] bg-[#081120] text-left sm:rounded-2xl"
                          >
                            {post.videoUrl ? (
                              <video
                                src={post.videoUrl}
                                poster={post.previewImage}
                                muted
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            ) : post.previewImage ? (
                              <img
                                src={post.previewImage}
                                alt={post.title}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full flex-col justify-between bg-gradient-to-br from-[#0b3ba8] to-[#1e3a8a] p-3 text-white">
                                <Clapperboard className="h-4 w-4 text-[#60a5fa]" />
                                <p className="line-clamp-3 font-display text-xs font-extrabold">
                                  {post.title}
                                </p>
                              </div>
                            )}
                            <span className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white">
                              <Play className="h-3 w-3 fill-white" />
                            </span>
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2.5 text-white">
                              <p className="truncate font-display text-[11px] font-bold">
                                {post.title}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )
                  ) : profilePosts.length === 0 ? (
                    <div className="rounded-3xl border border-dashed border-[#cbd5e1] bg-white p-10 text-center text-xs text-[#64748b]">
                      Nenhuma publicação neste perfil ainda.
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                      {profilePosts.map((post) => (
                        <button
                          key={post.id}
                          type="button"
                          onClick={() => setDetailPost(post)}
                          className="group relative aspect-square cursor-pointer overflow-hidden rounded-xl border border-[#dbe6f5] bg-[#f4f8fd] text-left sm:rounded-2xl"
                        >
                          {post.videoUrl ? (
                            <video
                              src={post.videoUrl}
                              poster={post.previewImage}
                              muted
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : post.previewImage ? (
                            <img
                              src={post.previewImage}
                              alt={post.title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-full flex-col justify-between bg-gradient-to-br from-[#0b3ba8] to-[#1e3a8a] p-3 text-white sm:p-4">
                              <span className="font-mono-tech text-[10px] font-bold uppercase">
                                {post.category}
                              </span>
                              <p className="line-clamp-3 font-display text-xs font-extrabold">
                                {post.title}
                              </p>
                            </div>
                          )}
                          {(post.videoUrl || post.mediaType === "video") && (
                            <span className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white">
                              <Clapperboard className="h-3.5 w-3.5" />
                            </span>
                          )}
                          <div className="absolute inset-0 flex items-end bg-black/45 p-3 opacity-0 transition-opacity group-hover:opacity-100">
                            <div className="flex items-center gap-3 text-xs font-bold text-white">
                              <span className="inline-flex items-center gap-1">
                                <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                                {post.likes.length}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MessageCircle className="h-3.5 w-3.5" />
                                {post.comments.length}
                              </span>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
                );
              })()}
            </section>
          )}
        </div>
      </main>

      {/* ==================== MOBILE BOTTOM TAB BAR ==================== */}
      <nav
        aria-label="Navegação inferior Comunidade Digital"
        className={`fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t px-1 py-2 backdrop-blur-md lg:hidden ${isDark ? "border-slate-800 bg-[#0b1220]/95" : "border-[#dbe6f5] bg-white/95"}`}
      >
        <button
          type="button"
          onClick={() => setSection("feed")}
          className={`flex cursor-pointer flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-bold ${
            section === "feed" ? "text-[#2563eb]" : "text-[#64748b]"
          }`}
        >
          <Home className="h-5 w-5" />
          <span>Início</span>
        </button>

        <button
          type="button"
          onClick={() => setSection("shorts")}
          className={`flex cursor-pointer flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-bold ${
            section === "shorts" ? "text-[#2563eb]" : "text-[#64748b]"
          }`}
        >
          <Clapperboard className="h-5 w-5" />
          <span>Shorts</span>
        </button>

        <button
          type="button"
          onClick={() => setSection("groups")}
          className={`flex cursor-pointer flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-bold ${
            section === "groups" ? "text-[#2563eb]" : "text-[#64748b]"
          }`}
        >
          <Users className="h-5 w-5" />
          <span>Grupos</span>
        </button>

        <button
          type="button"
          onClick={() => setSection("play")}
          className={`flex cursor-pointer flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-bold ${
            section === "play" ? "text-[#2563eb]" : "text-[#64748b]"
          }`}
        >
          <Tv className="h-5 w-5" />
          <span>Play</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (myProfile) openCreatorProfile(myProfile.userId, false);
            else {
              setViewedProfileId("");
              setSection("profile");
            }
          }}
          className={`flex cursor-pointer flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-bold ${
            section === "profile" ? "text-[#2563eb]" : "text-[#64748b]"
          }`}
        >
          <AvatarCircle
            name={myProfile?.name || "Perfil"}
            avatarUrl={myProfile?.avatarUrl}
            size="xs"
          />
          <span>Perfil</span>
        </button>
      </nav>

      {/* ==================== MODAL: SEGUIDORES / SEGUINDO ==================== */}
      {followListModal && activeViewedProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="max-h-[80vh] w-full max-w-md overflow-hidden rounded-3xl border border-[#dbe6f5] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e4ebf5] px-5 py-4">
              <h3 className="font-display text-base font-extrabold text-[#081120]">
                {followListModal === "followers" ? "Seguidores" : "Seguindo"} · @
                {activeViewedProfile.handle}
              </h3>
              <button
                type="button"
                onClick={() => setFollowListModal(null)}
                className="cursor-pointer rounded-xl p-1.5 text-[#64748b] hover:bg-[#f4f8fd]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[60vh] divide-y divide-[#f1f5f9] overflow-y-auto p-3">
              {(followListModal === "followers"
                ? activeViewedProfile.followers
                : activeViewedProfile.following
              )
                .map((uid) => profileMap.get(uid))
                .filter((p): p is CommunityProfile => Boolean(p))
                .map((prof) => {
                  const isFollowing = Boolean(
                    activeProfileIdentity?.following.includes(prof.userId),
                  );
                  const isRequested = Boolean(
                    (prof.pendingFollowRequests || []).includes(activeActorId),
                  );
                  const isSelf = activeActorId === prof.userId;
                  return (
                    <div
                      key={prof.userId}
                      className="flex items-center justify-between gap-2 rounded-2xl p-2 hover:bg-[#f8fafc]"
                    >
                      <button
                        type="button"
                        onClick={() => openCreatorProfile(prof.userId)}
                        className="flex min-w-0 cursor-pointer items-center gap-3 text-left"
                      >
                        <AvatarCircle
                          name={prof.name}
                          avatarUrl={prof.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-[#081120]">
                            @{prof.handle}
                          </p>
                          <p className="truncate text-[11px] text-[#64748b]">{prof.name}</p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5">
                        {canEditViewedProfile && followListModal === "followers" && !isSelf && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveFollower(prof.userId)}
                            title="Remover seguidor"
                            className="cursor-pointer rounded-xl border border-rose-200 px-2.5 py-1 text-[10px] font-bold text-rose-600 hover:bg-rose-50"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {!isSelf && (
                          <button
                            type="button"
                            disabled={busyActionId === prof.userId}
                            onClick={() => void handleToggleFollow(prof.userId)}
                            className={`cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-bold disabled:opacity-60 ${
                              isFollowing
                                ? "bg-[#dfeefd] text-[#0b3ba8]"
                                : isRequested
                                ? "bg-[#f4f8fd] text-[#475569]"
                                : "bg-[#0b3ba8] text-white"
                            }`}
                          >
                            {isFollowing ? "Seguindo" : isRequested ? "Solicitado" : "Seguir"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              {(followListModal === "followers"
                ? activeViewedProfile.followers
                : activeViewedProfile.following
              ).length === 0 && (
                <p className="p-6 text-center text-xs text-[#64748b]">
                  Nenhum perfil nesta lista ainda.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: PUBLICAR ==================== */}
      {showPublish && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={handlePublish}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl border border-[#dbe6f5] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-[#081120]">
                Publicar na Comunidade Digital
              </h3>
              <button
                type="button"
                onClick={() => setShowPublish(false)}
                className="cursor-pointer rounded-xl p-1.5 text-[#52627a] hover:bg-[#f4f8fd]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Seletor explícito de perfil para publicar (nunca confundir Pessoal vs Oficial) */}
            {availablePublishProfiles.length > 0 && (
              <div className="rounded-2xl border border-[#dbe6f5] bg-[#f4f8fd] p-3">
                <p className="mb-2 font-mono-tech text-[10px] font-bold uppercase tracking-wide text-[#0b3ba8]">
                  Publicar como:
                </p>
                <div className={`grid gap-2 ${availablePublishProfiles.length > 1 ? "sm:grid-cols-2" : ""}`}>
                  {availablePublishProfiles.map((prof) => {
                    const isOfficialChoice = prof.userId === OFFICIAL_COMMUNITY_USER_ID;
                    const selected = (pubActorUserId || availablePublishProfiles[0]?.userId) === prof.userId;
                    return (
                      <button
                        key={prof.userId}
                        type="button"
                        onClick={() => setPubActorUserId(prof.userId)}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all ${
                          selected
                            ? "border-[#0b3ba8] bg-white ring-2 ring-[#0b3ba8]/20 shadow-xs"
                            : "border-[#dbe6f5] bg-white/70 hover:bg-white"
                        }`}
                      >
                        <AvatarCircle name={prof.name} avatarUrl={prof.avatarUrl} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <span className="truncate text-xs font-extrabold text-[#081120]">
                              {prof.name}
                            </span>
                            {prof.verified && (
                              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#0b3ba8]" />
                            )}
                          </div>
                          <p className="truncate text-[10px] font-semibold text-[#52627a]">
                            @{prof.handle} · {isOfficialChoice ? "Perfil Oficial" : "Perfil Pessoal"}
                          </p>
                        </div>
                        {selected && (
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0b3ba8] text-white">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Alternador Foto/Post vs Vídeo Short */}
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#dbe6f5] bg-[#f8fafc] p-1">
              <button
                type="button"
                onClick={() => {
                  setPubMediaType("image");
                  if (pubCat === "Vídeos") setPubCat("Imagens");
                }}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition-colors ${
                  pubMediaType === "image"
                    ? "bg-[#0b3ba8] text-white shadow-xs"
                    : "text-[#52627a] hover:bg-white"
                }`}
              >
                <ImageIcon className="h-4 w-4" />
                Foto / Arte / Post
              </button>
              <button
                type="button"
                onClick={() => {
                  setPubMediaType("video");
                  setPubCat("Vídeos");
                }}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition-colors ${
                  pubMediaType === "video"
                    ? "bg-[#0b3ba8] text-white shadow-xs"
                    : "text-[#52627a] hover:bg-white"
                }`}
              >
                <Clapperboard className="h-4 w-4" />
                Vídeo Curto (Short)
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold text-[#334155]">Importar da Biblioteca</label>
                <select
                  value={selectedLibraryId}
                  onChange={(e) => handleSelectFromLibrary(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs text-[#081120]"
                >
                  <option value="">Selecionar criação salva...</option>
                  {library.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title} ({item.kind})
                    </option>
                  ))}
                </select>
              </div>
              {pubMediaType === "video" ? (
                <div>
                  <label className="text-xs font-bold text-[#334155]">
                    Enviar vídeo (até 100 MB)
                  </label>
                  <input
                    ref={publishVideoRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/*"
                    onChange={(e) => void handleUploadPostVideo(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => publishVideoRef.current?.click()}
                    className="mt-1 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#dbe6f5] bg-[#f4f8fd] px-3 py-2 text-xs font-bold text-[#0b3ba8]"
                  >
                    <Film className="h-3.5 w-3.5" />
                    Escolher Vídeo Short
                  </button>
                </div>
              ) : (
                <div>
                  <label className="text-xs font-bold text-[#334155]">Ou enviar foto / GIF / arte</label>
                  <input
                    ref={publishImgRef}
                    type="file"
                    accept="image/*,image/gif"
                    onChange={(e) => void handleUploadPostImage(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => publishImgRef.current?.click()}
                    className="mt-1 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#dbe6f5] bg-[#f4f8fd] px-3 py-2 text-xs font-bold text-[#0b3ba8]"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Escolher Imagem / GIF
                  </button>
                </div>
              )}
            </div>

            {pubMediaType === "video" && pubVideoUrl && (() => {
              const pvEff = getVisualEffectPreset(pubVisualEffect);
              return (
              <div className="relative overflow-hidden rounded-2xl border border-[#dbe6f5] bg-[#081120]">
                <video
                  src={pubVideoUrl}
                  controls
                  style={getVisualEffectStyle(pubVisualEffect)}
                  className="max-h-56 w-full object-contain"
                />
                {pvEff.overlayClass && <div className={pvEff.overlayClass} />}
                <button
                  type="button"
                  onClick={() => setPubVideoUrl(undefined)}
                  className="absolute right-2 top-2 z-10 cursor-pointer rounded-full bg-black/70 p-1.5 text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              );
            })()}

            {pubPreviewImg && (() => {
              const pvEff = getVisualEffectPreset(pubVisualEffect);
              return (
              <div className="relative overflow-hidden rounded-2xl border border-[#dbe6f5]">
                <img
                  src={pubPreviewImg}
                  alt="Prévia"
                  style={getVisualEffectStyle(pubVisualEffect)}
                  className="max-h-48 w-full object-cover"
                />
                {pvEff.overlayClass && <div className={pvEff.overlayClass} />}
                <button
                  type="button"
                  onClick={() => setPubPreviewImg(undefined)}
                  className="absolute right-2 top-2 z-10 cursor-pointer rounded-full bg-black/70 p-1.5 text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              );
            })()}

            {/* Efeitos & Filtros Visuais */}
            <div className="space-y-2 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#081120]">
                  <Wand2 className="h-3.5 w-3.5 text-[#0b3ba8]" />
                  Efeito Visual / Filtro
                </span>
                <span className="font-mono-tech text-[10px] font-bold text-[#2563eb]">
                  {getVisualEffectPreset(pubVisualEffect).label}
                </span>
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {COMMUNITY_VISUAL_EFFECTS.map((eff) => (
                  <button
                    key={eff.id}
                    type="button"
                    onClick={() => setPubVisualEffect(eff.id)}
                    className={`shrink-0 cursor-pointer rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                      pubVisualEffect === eff.id
                        ? "border-[#0b3ba8] bg-[#0b3ba8] text-white"
                        : "border-[#dbe6f5] bg-white text-[#334155] hover:border-[#0b3ba8]"
                    }`}
                  >
                    {eff.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-[#334155]">Título</label>
              <input
                type="text"
                value={pubTitle}
                onChange={(e) => setPubTitle(e.target.value)}
                placeholder="Ex.: Nova arte ou projeto feito na I.A DO DIGITAL"
                className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2.5 text-sm text-[#081120]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[#334155]">Legenda / Descrição</label>
              <textarea
                rows={3}
                value={pubDesc}
                onChange={(e) => setPubDesc(e.target.value)}
                placeholder="Escreva uma legenda para sua publicação..."
                className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2.5 text-sm text-[#081120]"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold text-[#334155]">Categoria</label>
                <select
                  value={pubCat}
                  onChange={(e) => setPubCat(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3 py-2.5 text-xs text-[#081120]"
                >
                  {CATEGORIES.filter((c) => c !== "Todas").map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-[#334155]">Localização (opcional)</label>
                <input
                  type="text"
                  value={pubLocation}
                  onChange={(e) => setPubLocation(e.target.value)}
                  placeholder="Ex.: Rio de Janeiro, BR"
                  className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3 py-2.5 text-xs text-[#081120]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-[#334155]">Hashtags (opcional)</label>
              <input
                type="text"
                value={pubTagsText}
                onChange={(e) => setPubTagsText(e.target.value)}
                placeholder="Ex.: design marketing branding"
                className="mt-1 w-full rounded-xl border border-[#dbe6f5] px-3.5 py-2 text-xs text-[#081120]"
              />
            </div>

            {/* Seletor de Áudio & Música (Original, Spotify, YouTube Music) */}
            <div className="space-y-3 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#081120]">
                  <Music2 className="h-4 w-4 text-[#0b3ba8]" />
                  Áudio & Música da Publicação
                </span>
                <span className="rounded-lg bg-emerald-100 px-2 py-0.5 font-mono-tech text-[9px] font-bold uppercase text-emerald-700">
                  Som preservado
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: "original" as const, label: "Áudio Original", activeCls: "bg-[#0b3ba8] text-white border-[#0b3ba8]" },
                  { id: "spotify" as const, label: "Spotify", activeCls: "bg-emerald-600 text-white border-emerald-600" },
                  { id: "youtube_music" as const, label: "YouTube Music", activeCls: "bg-rose-600 text-white border-rose-600" },
                ]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPubAudioSource(opt.id)}
                    className={`cursor-pointer rounded-xl border px-2 py-2 text-[11px] font-extrabold transition-colors ${
                      pubAudioSource === opt.id
                        ? opt.activeCls
                        : "border-[#dbe6f5] bg-white text-[#334155] hover:border-[#0b3ba8]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {pubAudioSource === "original" ? (
                <div className="space-y-2">
                  <p className="text-[11px] text-[#52627a]">
                    O áudio original do vídeo é mantido intacto e reproduzido com som — a plataforma nunca remove o som do seu arquivo.
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={pubAudioTitle}
                      onChange={(e) => setPubAudioTitle(e.target.value)}
                      placeholder="Nome do áudio (opcional)"
                      className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                    />
                    <input
                      type="text"
                      value={pubAudioArtist}
                      onChange={(e) => setPubAudioArtist(e.target.value)}
                      placeholder="Crédito / Artista (opcional)"
                      className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                    />
                  </div>
                </div>
              ) : (() => {
                const parsedPreview = pubAudioUrl.trim() ? parseAudioTrackLink(pubAudioUrl, pubAudioSource) : null;
                const previewEmbedUrl = parsedPreview
                  ? getAudioEmbedUrl({
                      source: parsedPreview.source,
                      embedId: parsedPreview.embedId,
                      embedKind: parsedPreview.embedKind,
                    })
                  : null;
                return (
                  <div className="space-y-2.5">
                    <div>
                      <label className="text-[11px] font-bold text-[#334155]">
                        {pubAudioSource === "spotify"
                          ? "Link da música, álbum ou playlist do Spotify"
                          : "Link da música do YouTube Music ou YouTube"}
                      </label>
                      <input
                        type="url"
                        value={pubAudioUrl}
                        onChange={(e) => setPubAudioUrl(e.target.value)}
                        placeholder={
                          pubAudioSource === "spotify"
                            ? "https://open.spotify.com/track/..."
                            : "https://music.youtube.com/watch?v=..."
                        }
                        className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                      />
                      {pubAudioUrl.trim() && !parsedPreview && (
                        <p className="mt-1 text-[11px] font-semibold text-rose-600">
                          Link não reconhecido. Cole um link válido do{" "}
                          {pubAudioSource === "spotify" ? "Spotify (open.spotify.com/...)" : "YouTube Music / YouTube"}.
                        </p>
                      )}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={pubAudioTitle}
                        onChange={(e) => setPubAudioTitle(e.target.value)}
                        placeholder="Nome da música (opcional)"
                        className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                      />
                      <input
                        type="text"
                        value={pubAudioArtist}
                        onChange={(e) => setPubAudioArtist(e.target.value)}
                        placeholder="Artista / Banda (opcional)"
                        className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                      />
                    </div>

                    {pubMediaType === "video" && (
                      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-[11px] font-semibold text-[#334155]">
                        <input
                          type="checkbox"
                          checked={pubKeepOriginalSound}
                          onChange={(e) => setPubKeepOriginalSound(e.target.checked)}
                          className="h-3.5 w-3.5 accent-[#0b3ba8]"
                        />
                        <span>Manter também o áudio original do vídeo ativado</span>
                      </label>
                    )}

                    {previewEmbedUrl && parsedPreview && (
                      <div className="overflow-hidden rounded-2xl border border-[#dbe6f5] bg-white">
                        <iframe
                          src={previewEmbedUrl}
                          title="Prévia do áudio"
                          width="100%"
                          height={parsedPreview.source === "spotify" ? 152 : 180}
                          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                          loading="lazy"
                          className="block w-full border-0"
                        />
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Recursos Avançados: Enquete, Colab, Agendamento & Rascunho */}
            <div className="space-y-3 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3.5">
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-bold text-[#334155]">Status / Agendamento</label>
                  <select
                    value={pubStatusMode}
                    onChange={(e) => setPubStatusMode(e.target.value as "published" | "scheduled" | "draft")}
                    className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                  >
                    <option value="published">Publicar agora</option>
                    <option value="scheduled">Agendar publicação</option>
                    <option value="draft">Salvar como rascunho</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#334155]">Convidar Colab (opcional)</label>
                  <select
                    value={pubCollabUserId}
                    onChange={(e) => setPubCollabUserId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                  >
                    <option value="">Sem colab</option>
                    {profiles
                      .filter((p) => p.userId !== activeActorId)
                      .map((p) => (
                        <option key={p.userId} value={p.userId}>
                          @{p.handle} ({p.name})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {pubStatusMode === "scheduled" && (
                <div>
                  <label className="flex items-center gap-1 text-[11px] font-bold text-[#334155]">
                    <Calendar className="h-3.5 w-3.5 text-[#0b3ba8]" /> Data e hora da publicação
                  </label>
                  <input
                    type="datetime-local"
                    value={pubScheduledAt}
                    onChange={(e) => setPubScheduledAt(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                  />
                </div>
              )}

              <div>
                <button
                  type="button"
                  onClick={() => setPubPollEnabled((v) => !v)}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-extrabold text-[#0b3ba8]"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  {pubPollEnabled ? "Remover Enquete da Publicação" : "+ Adicionar Enquete na Publicação"}
                </button>
                {pubPollEnabled && (
                  <div className="mt-2 space-y-2">
                    <input
                      type="text"
                      value={pubPollQuestion}
                      onChange={(e) => setPubPollQuestion(e.target.value)}
                      placeholder="Pergunta da enquete..."
                      className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs text-[#081120]"
                    />
                    {pubPollOptions.map((opt, idx) => (
                      <input
                        key={idx}
                        type="text"
                        value={opt}
                        onChange={(e) =>
                          setPubPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                        }
                        placeholder={`Opção ${idx + 1}`}
                        className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-xs text-[#081120]"
                      />
                    ))}
                    {pubPollOptions.length < 4 && (
                      <button
                        type="button"
                        onClick={() => setPubPollOptions((prev) => [...prev, ""])}
                        className="cursor-pointer text-[11px] font-bold text-[#0b3ba8]"
                      >
                        + Adicionar opção
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRulesModal(true)}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-[#0b3ba8] hover:underline"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Ver Regras da Comunidade
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowPublish(false)}
                  className="cursor-pointer rounded-xl border border-[#dbe6f5] px-4 py-2 text-xs font-bold text-[#52627a]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="cursor-pointer rounded-xl bg-[#0b3ba8] px-5 py-2 text-xs font-extrabold text-white disabled:opacity-60"
                >
                  {publishing
                    ? "Salvando..."
                    : pubStatusMode === "draft"
                    ? "Salvar Rascunho"
                    : pubStatusMode === "scheduled"
                    ? "Agendar Publicação"
                    : "Compartilhar Agora"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: DETALHE DA PUBLICAÇÃO ==================== */}
      {detailPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className={`max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl p-4 shadow-2xl sm:p-5 ${isDark ? "bg-[#0f172a] text-white" : "bg-white"}`}>
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono-tech text-[11px] font-bold uppercase text-[#2563eb]">
                COMUNIDADE DIGITAL · PUBLICAÇÃO
              </span>
              <button
                type="button"
                onClick={() => setDetailPost(null)}
                className="cursor-pointer rounded-xl bg-[#f4f8fd] p-2 text-[#334155] hover:bg-[#dfeefd]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderPostCard(detailPost)}
          </div>
        </div>
      )}

      {/* ==================== MODAL: QUEM CURTIU (DIGILOVE) ==================== */}
      {likersModalPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="max-h-[80vh] w-full max-w-sm overflow-hidden rounded-3xl border border-[#dbe6f5] bg-white text-[#081120] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e4ebf5] px-5 py-4">
              <h3 className="font-display text-sm font-extrabold">
                DigiLove ({likersModalPost.likes.length})
              </h3>
              <button
                type="button"
                onClick={() => setLikersModalPost(null)}
                className="cursor-pointer rounded-xl p-1 text-[#64748b] hover:bg-[#f4f8fd]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[55vh] divide-y divide-[#f1f5f9] overflow-y-auto p-3">
              {likersModalPost.likes.map((uid) => {
                const prof = profileMap.get(uid);
                const rType = likersModalPost.reactions?.[uid];
                const rMeta = DIGILOVE_OPTIONS.find((o) => o.id === rType) || DIGILOVE_OPTIONS[0];
                return (
                  <button
                    key={uid}
                    type="button"
                    onClick={() => {
                      setLikersModalPost(null);
                      openCreatorProfile(uid);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl p-2 text-left hover:bg-[#f8fafc]"
                  >
                    <div className="flex items-center gap-2.5">
                      <AvatarCircle name={prof?.name || "Membro"} avatarUrl={prof?.avatarUrl} size="sm" />
                      <div>
                        <p className="text-xs font-extrabold">{prof?.name || "Membro"}</p>
                        <p className="text-[11px] text-[#64748b]">@{prof?.handle || uid}</p>
                      </div>
                    </div>
                    <span className="rounded-lg bg-[#f4f8fd] px-2 py-1 text-xs font-bold text-[#0b3ba8]">
                      {rMeta.emoji} {rMeta.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: VISUALIZADOR DE DESTAQUES DO PERFIL ==================== */}
      {highlightViewer && (() => {
        const items = highlightViewer.storiesSnapshot || [];
        const current = items[Math.min(highlightStoryIndex, Math.max(0, items.length - 1))];
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs">
            <div className="relative flex h-[min(86vh,640px)] w-full max-w-sm flex-col overflow-hidden rounded-3xl bg-[#081120] text-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <div>
                  <p className="font-mono-tech text-[10px] font-bold uppercase text-sky-300">Destaque Permanente</p>
                  <p className="font-display text-sm font-extrabold">{highlightViewer.title}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  {canEditViewedProfile && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteHighlight(highlightViewer.id)}
                      title="Remover Destaque"
                      className="cursor-pointer rounded-xl bg-rose-600/80 p-1.5 text-white hover:bg-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setHighlightViewer(null)}
                    className="cursor-pointer rounded-xl bg-white/10 p-1.5 text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-gradient-to-br from-[#081b4b] via-[#0b3ba8] to-[#2563eb] p-6 text-center">
                {!current ? (
                  <p className="text-xs text-white/80">Destaque sem itens salvos.</p>
                ) : current.mediaType === "video" && current.mediaUrl ? (
                  <video src={current.mediaUrl} controls autoPlay playsInline className="max-h-full max-w-full rounded-2xl" />
                ) : current.mediaUrl ? (
                  <img src={current.mediaUrl} alt={highlightViewer.title} className="max-h-full max-w-full rounded-2xl object-contain" />
                ) : (
                  <p className="font-display text-xl font-extrabold">{current.textOverlay || highlightViewer.title}</p>
                )}
              </div>
              {items.length > 1 && (
                <div className="flex items-center justify-between border-t border-white/10 px-4 py-2.5 text-xs">
                  <button
                    type="button"
                    disabled={highlightStoryIndex === 0}
                    onClick={() => setHighlightStoryIndex((i) => Math.max(0, i - 1))}
                    className="cursor-pointer rounded-xl bg-white/10 px-3 py-1 font-bold disabled:opacity-40"
                  >
                    Anterior
                  </button>
                  <span>{highlightStoryIndex + 1} / {items.length}</span>
                  <button
                    type="button"
                    disabled={highlightStoryIndex >= items.length - 1}
                    onClick={() => setHighlightStoryIndex((i) => Math.min(items.length - 1, i + 1))}
                    className="cursor-pointer rounded-xl bg-white/10 px-3 py-1 font-bold disabled:opacity-40"
                  >
                    Próximo
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ==================== MODAL: EDITAR PUBLICAÇÃO / SHORT ==================== */}
      {editingPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSavePostEdit}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#e4ebf5] pb-3">
              <div>
                <span className="font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">
                  {editingPost.mediaType === "video" ? "EDITAR SHORT" : "EDITAR PUBLICAÇÃO"}
                </span>
                <h3 className="font-display text-lg font-extrabold text-[#081120]">
                  Atualizar detalhes
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="cursor-pointer rounded-xl bg-[#f4f8fd] p-2 text-[#334155] hover:bg-[#dfeefd]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#081120]">Título</label>
              <input
                type="text"
                value={editPostTitle}
                onChange={(e) => setEditPostTitle(e.target.value)}
                maxLength={300}
                required
                className="w-full rounded-xl border border-[#d6e2f2] px-3.5 py-2.5 text-sm outline-none focus:border-[#0b3ba8]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#081120]">Legenda</label>
              <textarea
                value={editPostDesc}
                onChange={(e) => setEditPostDesc(e.target.value)}
                rows={4}
                maxLength={5000}
                required
                className="w-full rounded-xl border border-[#d6e2f2] px-3.5 py-2.5 text-sm outline-none focus:border-[#0b3ba8]"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {editingPost.mediaType !== "video" && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#081120]">Categoria</label>
                  <select
                    value={editPostCat}
                    onChange={(e) => setEditPostCat(e.target.value)}
                    className="w-full rounded-xl border border-[#d6e2f2] bg-white px-3 py-2.5 text-xs font-semibold outline-none focus:border-[#0b3ba8]"
                  >
                    {["Imagens", "Capas", "Sites", "Textos", "Vídeos"].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-bold text-[#081120]">Localização</label>
                <input
                  type="text"
                  value={editPostLocation}
                  onChange={(e) => setEditPostLocation(e.target.value)}
                  maxLength={120}
                  placeholder="Ex.: Rio de Janeiro"
                  className="w-full rounded-xl border border-[#d6e2f2] px-3 py-2.5 text-xs outline-none focus:border-[#0b3ba8]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#081120]">Hashtags</label>
              <input
                type="text"
                value={editPostTags}
                onChange={(e) => setEditPostTags(e.target.value)}
                placeholder="design ia marketing"
                className="w-full rounded-xl border border-[#d6e2f2] px-3 py-2.5 text-xs outline-none focus:border-[#0b3ba8]"
              />
            </div>

            <div className="space-y-2 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#081120]">
                  <Wand2 className="h-3.5 w-3.5 text-[#0b3ba8]" />
                  Efeito Visual / Filtro
                </span>
                <span className="font-mono-tech text-[10px] font-bold text-[#2563eb]">
                  {getVisualEffectPreset(editPostVisualEffect).label}
                </span>
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {COMMUNITY_VISUAL_EFFECTS.map((eff) => (
                  <button
                    key={eff.id}
                    type="button"
                    onClick={() => setEditPostVisualEffect(eff.id)}
                    className={`shrink-0 cursor-pointer rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                      editPostVisualEffect === eff.id
                        ? "border-[#0b3ba8] bg-[#0b3ba8] text-white"
                        : "border-[#dbe6f5] bg-white text-[#334155] hover:border-[#0b3ba8]"
                    }`}
                  >
                    {eff.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-[#dbe6f5] bg-[#f8fbff] p-3.5">
              <div className="flex items-center gap-2">
                <Music2 className="h-4 w-4 text-[#0b3ba8]" />
                <span className="text-xs font-extrabold text-[#081120]">Áudio da publicação</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(["original", "spotify", "youtube_music"] as CommunityAudioSource[]).map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setEditPostAudioSource(src)}
                    className={`cursor-pointer rounded-lg border px-2 py-2 text-[11px] font-bold transition-colors ${
                      editPostAudioSource === src
                        ? "border-[#0b3ba8] bg-[#0b3ba8] text-white"
                        : "border-[#d6e2f2] bg-white text-[#334155] hover:bg-[#eef4fc]"
                    }`}
                  >
                    {getAudioSourceLabel(src)}
                  </button>
                ))}
              </div>
              {(editPostAudioSource === "spotify" || editPostAudioSource === "youtube_music") && (
                <div className="space-y-2">
                  <input
                    type="url"
                    value={editPostAudioUrl}
                    onChange={(e) => setEditPostAudioUrl(e.target.value)}
                    placeholder={
                      editPostAudioSource === "spotify"
                        ? "https://open.spotify.com/track/..."
                        : "https://music.youtube.com/watch?v=..."
                    }
                    className="w-full rounded-xl border border-[#d6e2f2] bg-white px-3 py-2 text-xs outline-none focus:border-[#0b3ba8]"
                  />
                  {(() => {
                    const parsed = parseAudioTrackLink(editPostAudioUrl, editPostAudioSource);
                    const embed = parsed ? getAudioEmbedUrl(parsed) : null;
                    if (!embed) return null;
                    return (
                      <iframe
                        src={embed}
                        title="Prévia de áudio"
                        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                        loading="lazy"
                        className={`w-full rounded-xl border-0 ${
                          editPostAudioSource === "spotify" ? "h-20" : "h-36"
                        }`}
                      />
                    );
                  })()}
                  {editingPost.mediaType === "video" && (
                    <label className="flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-[#334155]">
                      <input
                        type="checkbox"
                        checked={editPostKeepOriginalSound}
                        onChange={(e) => setEditPostKeepOriginalSound(e.target.checked)}
                        className="h-4 w-4 accent-[#0b3ba8]"
                      />
                      Manter o som original do vídeo ativado
                    </label>
                  )}
                </div>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={editPostAudioTitle}
                  onChange={(e) => setEditPostAudioTitle(e.target.value)}
                  maxLength={80}
                  placeholder="Nome da música / áudio (opcional)"
                  className="w-full rounded-xl border border-[#d6e2f2] bg-white px-3 py-2 text-xs outline-none focus:border-[#0b3ba8]"
                />
                <input
                  type="text"
                  value={editPostAudioArtist}
                  onChange={(e) => setEditPostAudioArtist(e.target.value)}
                  maxLength={60}
                  placeholder="Artista (opcional)"
                  className="w-full rounded-xl border border-[#d6e2f2] bg-white px-3 py-2 text-xs outline-none focus:border-[#0b3ba8]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="cursor-pointer rounded-xl border border-[#d6e2f2] px-4 py-2 text-xs font-bold text-[#334155] hover:bg-[#f4f8fd]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingPostEdit}
                className="cursor-pointer rounded-xl bg-[#0b3ba8] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#092f87] disabled:opacity-60"
              >
                {savingPostEdit ? "Salvando..." : "Salvar alterações"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: CONFIRMAR EXCLUSÃO ==================== */}
      {confirmDeletePost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-base font-extrabold text-[#081120]">
              Apagar publicação?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              Você está prestes a apagar <strong className="text-[#081120]">{confirmDeletePost.title}</strong>.
              Essa ação remove a publicação permanentemente da Comunidade Digital.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deletingPost}
                onClick={() => setConfirmDeletePost(null)}
                className="cursor-pointer rounded-xl border border-[#d6e2f2] px-4 py-2 text-xs font-bold text-[#334155] hover:bg-[#f4f8fd]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingPost}
                onClick={() => void handleDeletePost(confirmDeletePost.id)}
                className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deletingPost ? "Apagando..." : "Sim, apagar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: REGRAS OFICIAIS DA COMUNIDADE ==================== */}
      {showRulesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className={`max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-3xl border p-6 shadow-2xl ${isDark ? "border-slate-700 bg-[#0f172a] text-white" : "border-[#dbe6f5] bg-white text-[#081120]"}`}>
            <div className="flex items-center justify-between gap-2 border-b pb-3 border-[#e4ebf5]">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0b3ba8] text-white">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-mono-tech text-[10px] font-bold uppercase text-[#2563eb]">
                    Comunidade Digital · I.A DO DIGITAL
                  </p>
                  <h3 className="font-display text-base font-extrabold">
                    Regras da Comunidade
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="cursor-pointer rounded-xl p-1.5 text-[#64748b] hover:bg-[#f4f8fd]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {COMMUNITY_OFFICIAL_RULES.map((rule) => (
                <div
                  key={rule.title}
                  className={`rounded-2xl border p-3.5 ${isDark ? "border-slate-800 bg-slate-900" : "border-[#dbe6f5] bg-[#f8fbff]"}`}
                >
                  <p className="font-display text-xs font-extrabold text-[#0b3ba8]">{rule.title}</p>
                  <p className={`mt-1 text-xs leading-relaxed ${isDark ? "text-slate-300" : "text-[#475569]"}`}>
                    {rule.description}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="cursor-pointer rounded-xl bg-[#0b3ba8] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#092f87]"
              >
                Entendi e concordo
              </button>
            </div>
          </div>
        </div>
      )}

      <RepostModal
        post={repostTargetPost}
        submitting={repostSubmitting}
        onClose={() => setRepostTargetPost(null)}
        onConfirm={(comment) => {
          if (repostTargetPost) void handleRepost(repostTargetPost.id, comment);
        }}
      />
    </div>
  );
}
