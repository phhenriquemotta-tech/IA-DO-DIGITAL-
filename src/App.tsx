/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Bell, MessageCircle, Sparkles, UserPlus, X } from "lucide-react";
import type {
  AiCentralResult,
  AppRoute,
  BrandKitData,
  ChatMessage,
  CommunityNotification,
  EbookData,
  EstudoProjectRecord,
  HandoffMediaPayload,
  ImageArtData,
  LibraryItem,
  MusicTrackData,
  ProjectCategoryId,
  StudioToolId,
  UnifiedProjectRecord,
  UserAccountState,
  UserAchievementUnlock,
  VideoProjectData,
  WebsiteProjectData,
} from "./types/studio";
import {
  addLibraryItem,
  deleteUnifiedProjectRecord,
  loadChatHistory,
  loadLibrary,
  loadThemePreference,
  loadUnifiedProjects,
  removeLibraryItem,
  saveChatHistory,
  saveThemePreference,
  saveUnifiedProjectsList,
  updateLibraryItem,
  upsertUnifiedProject,
} from "./lib/storage";
import { listBrandKits, resolveOwnerScope } from "./lib/projectStorage";
import { getCachedAccount, safeFetchJson, setCachedAccount } from "./lib/api";
import { testConnection } from "./lib/firebase";
import {
  dismissNotifBanner,
  formatCommunityNotificationText,
  getBrowserNotificationPermission,
  getSeenNotificationIds,
  isNotifBannerDismissed,
  loadNotificationsEnabledPref,
  markNotificationIdsSeen,
  playNotificationChime,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
  type BrowserNotificationPermission,
} from "./lib/notifications";
import { formatTimecode } from "./lib/media";
import { BRAND_CONTACT } from "./data/brands";
import { Header, type MenuActionId } from "./components/Header";
import { HomeView } from "./components/HomeView";
import { GameView } from "./components/game/GameView";
import { BrandsView } from "./components/BrandsView";
import { StudioView } from "./components/StudioView";
import { ChatView } from "./components/ChatView";
import { AiCentralView } from "./components/AiCentralView";
import { WebsiteBuilderView } from "./components/WebsiteBuilderView";
import { ProjectsView } from "./components/ProjectsView";
import { LibraryView } from "./components/LibraryView";
import { EstudoDigitalView } from "./components/EstudoDigitalView";
import { ExtraToolsView } from "./components/ExtraToolsView";
import { CommunityView, type CommunitySection } from "./components/CommunityView";
import { AccountAndPlansView } from "./components/AccountAndPlansView";
import { CreatorAreaView } from "./components/CreatorAreaView";
import { NewsView, SupportView, TrackingView } from "./components/InfoPagesView";
import { PdfViewerModal } from "./components/PdfViewerModal";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { StandaloneModuleGate } from "./components/StandaloneModuleGate";
import { DigitalUniverseView } from "./components/DigitalUniverseView";
import { AchievementToast } from "./components/fx/AchievementToast";

interface PdfModalState {
  blob: Blob | null;
  filename: string;
  title: string;
}

const DEFAULT_ACCOUNT: UserAccountState = {
  authenticated: false,
  user: null,
  isCreator: false,
  creatorConfigured: false,
  plan: "gratuito",
  estudoDigitalActive: false,
  estudoDigitalExpired: false,
  estudioCriacaoActive: false,
  estudioCriacaoExpired: false,
  centralFerramentasActive: false,
  centralFerramentasExpired: false,
  criacaoSitesActive: false,
  criacaoSitesExpired: false,
};

function mapToolKindToProjectCategory(kind: string): ProjectCategoryId {
  if (kind === "image" || kind === "thumbnail") return "imagens";
  if (kind === "video") return "videos";
  if (kind === "ebook") return "capas";
  if (kind === "website" || kind === "landing") return "sites";
  if (kind === "photo_edit" || kind === "video_edit") return "edicao";
  if (
    kind === "ai_central" ||
    kind === "copy" ||
    kind === "prompt" ||
    kind === "article" ||
    kind === "social" ||
    kind === "newsletter"
  ) {
    return "textos";
  }
  if (
    kind === "proposal" ||
    kind === "deck" ||
    kind === "course" ||
    kind === "research" ||
    kind === "brand" ||
    kind === "calendar" ||
    kind === "quiz" ||
    kind === "checklist" ||
    kind === "business"
  ) {
    return "documentos";
  }
  return "outros";
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>("home");
  const [brandTab, setBrandTab] = useState<"artes" | "prompt">("artes");
  const [activeTool, setActiveTool] = useState<StudioToolId>("ebook");
  const [theme, setTheme] = useState<"light" | "dark">(() => loadThemePreference());
  const [pendingChatPrompt, setPendingChatPrompt] = useState("");

  const [account, setAccount] = useState<UserAccountState>(() => {
    const cached = getCachedAccount<UserAccountState>();
    if (cached && (cached.authenticated || cached.isCreator)) {
      return { ...DEFAULT_ACCOUNT, ...cached };
    }
    return DEFAULT_ACCOUNT;
  });
  const [accountLoaded, setAccountLoaded] = useState(false);
  const [notifPermission, setNotifPermission] = useState<BrowserNotificationPermission>(() =>
    getBrowserNotificationPermission(),
  );
  const [notifBannerOpen, setNotifBannerOpen] = useState<boolean>(
    () => getBrowserNotificationPermission() === "default" && !isNotifBannerDismissed(),
  );
  const [unreadCommunityNotifs, setUnreadCommunityNotifs] = useState(0);
  const [liveToastNotifs, setLiveToastNotifs] = useState<CommunityNotification[]>([]);
  const [unlockedToasts, setUnlockedToasts] = useState<UserAchievementUnlock[]>([]);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onbMode, setOnbMode] = useState<"register" | "login" | "creator">("register");
  const [onbName, setOnbName] = useState("");
  const [onbEmail, setOnbEmail] = useState("");
  const [onbPassword, setOnbPassword] = useState("");
  const [onbCreatorKey, setOnbCreatorKey] = useState("");
  const [onbError, setOnbError] = useState("");
  const [onbLoading, setOnbLoading] = useState(false);
  const [pendingAfterAuth, setPendingAfterAuth] = useState<(() => void) | null>(null);

  const [communityTarget, setCommunityTarget] = useState<{
    initialProfileId?: string;
    initialSection?: CommunitySection;
    initialLiveId?: string;
    initialLiveInviteCode?: string;
  } | null>(null);

  const ownerId = resolveOwnerScope(account.user?.id);

  const [library, setLibrary] = useState<LibraryItem[]>(() => loadLibrary());
  const [unifiedProjects, setUnifiedProjects] = useState<UnifiedProjectRecord[]>(() =>
    loadUnifiedProjects(),
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => loadChatHistory());
  const [brandKits, setBrandKits] = useState<BrandKitData[]>([]);

  const [initialEbook, setInitialEbook] = useState<EbookData | null>(null);
  const [initialVideo, setInitialVideo] = useState<VideoProjectData | null>(null);
  const [initialArt, setInitialArt] = useState<ImageArtData | null>(null);
  const [initialMusic, setInitialMusic] = useState<MusicTrackData | null>(null);
  const [initialSite, setInitialSite] = useState<WebsiteProjectData | null>(null);
  const [initialToolData, setInitialToolData] = useState<unknown>(null);

  const [pendingHandoff, setPendingHandoff] = useState<HandoffMediaPayload | null>(null);

  const [pdfModal, setPdfModal] = useState<PdfModalState>({
    blob: null,
    filename: "",
    title: "",
  });

  const refreshAccount = useCallback(async () => {
    try {
      const data = await safeFetchJson<UserAccountState>("/api/account/me");
      setAccount(data);
      if (data.authenticated || data.isCreator) {
        setCachedAccount(data);
      } else {
        setCachedAccount(null);
      }
    } catch {
      // keep current cached state if server unavailable briefly
    } finally {
      setAccountLoaded(true);
    }
  }, []);

  const updateAccountState = useCallback((next: UserAccountState | ((prev: UserAccountState) => UserAccountState)) => {
    setAccount((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      if (resolved.authenticated || resolved.isCreator) {
        setCachedAccount(resolved);
      } else {
        setCachedAccount(null);
      }
      return resolved;
    });
  }, []);

  const refreshBrandKits = useCallback(async () => {
    const kits = await listBrandKits(ownerId);
    setBrandKits(kits);
  }, [ownerId]);

  useEffect(() => {
    void refreshAccount();
    void testConnection();
  }, [refreshAccount]);

  const processIncomingNotifications = useCallback(
    (incomingList: CommunityNotification[], explicitUnread?: number) => {
      const unread = incomingList.filter((n) => !n.read);
      setUnreadCommunityNotifs(
        typeof explicitUnread === "number" ? explicitUnread : unread.length,
      );
      const seen = getSeenNotificationIds();
      const unseen = unread.filter((n) => !seen.has(n.id));
      if (unseen.length > 0) {
        const newest = unseen[0];
        const { body } = formatCommunityNotificationText(newest);
        setLiveToastNotifs((prev) => {
          const existingIds = new Set(prev.map((item) => item.id));
          const additions = unseen.filter((u) => !existingIds.has(u.id));
          return [...additions, ...prev].slice(0, 3);
        });
        for (const item of unseen) {
          window.setTimeout(() => {
            setLiveToastNotifs((prev) => prev.filter((t) => t.id !== item.id));
          }, 7000);
        }
        playNotificationChime();
        if (notifPermission === "granted" && loadNotificationsEnabledPref()) {
          sendBrowserNotification({
            title: "A I.A DO DIGITAL",
            body,
            tag: `ia-digital-${newest.id}`,
          });
        }
        markNotificationIdsSeen(unseen.map((n) => n.id));
        window.dispatchEvent(
          new CustomEvent("ia-digital:new-notification", {
            detail: { notifications: unseen },
          }),
        );
      }
    },
    [notifPermission],
  );

  useEffect(() => {
    const onSyncUnread = (ev: Event) => {
      const custom = ev as CustomEvent<{ unreadCount?: number }>;
      if (typeof custom.detail?.unreadCount === "number") {
        setUnreadCommunityNotifs(custom.detail.unreadCount);
      }
    };
    window.addEventListener("ia-digital:notifications-sync", onSyncUnread);
    const onAchievement = (ev: Event) => {
      const custom = ev as CustomEvent<UserAchievementUnlock>;
      if (!custom.detail?.id) return;
      setUnlockedToasts((prev) =>
        prev.some((a) => a.id === custom.detail.id) ? prev : [custom.detail, ...prev].slice(0, 3),
      );
      window.setTimeout(() => {
        setUnlockedToasts((prev) => prev.filter((a) => a.id !== custom.detail.id));
      }, 6500);
    };
    window.addEventListener("ia-digital:achievement", onAchievement);
    return () => {
      window.removeEventListener("ia-digital:notifications-sync", onSyncUnread);
      window.removeEventListener("ia-digital:achievement", onAchievement);
    };
  }, []);

  useEffect(() => {
    if (!(account.authenticated || account.isCreator)) {
      setUnreadCommunityNotifs(0);
      return undefined;
    }
    let cancelled = false;
    const actParam = account.isCreator && !account.user?.id ? "?actAsUserId=official-ia-digital" : "";

    const poll = async () => {
      try {
        const res = await safeFetchJson<{
          notifications: CommunityNotification[];
          unreadCount?: number;
        }>(`/api/community/notifications${actParam}`);
        if (cancelled) return;
        processIncomingNotifications(res.notifications || [], res.unreadCount);
      } catch {
        // ignore transient polling errors
      }
    };

    void poll();
    const timer = window.setInterval(() => void poll(), 12000);

    let es: EventSource | null = null;
    try {
      es = new EventSource(`/api/community/notifications/stream${actParam}`);
      es.addEventListener("init", (ev) => {
        if (cancelled) return;
        try {
          const data = JSON.parse((ev as MessageEvent).data) as {
            notifications?: CommunityNotification[];
            unreadCount?: number;
          };
          processIncomingNotifications(data.notifications || [], data.unreadCount);
        } catch {
          // ignore
        }
      });
      es.addEventListener("notification", (ev) => {
        if (cancelled) return;
        try {
          const data = JSON.parse((ev as MessageEvent).data) as {
            notification?: CommunityNotification;
          };
          if (data.notification) {
            setUnreadCommunityNotifs((c) => c + 1);
            processIncomingNotifications([data.notification]);
          }
        } catch {
          // ignore
        }
      });
    } catch {
      // fallback polling handles it
    }

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      es?.close();
    };
  }, [account.authenticated, account.isCreator, account.user?.id, processIncomingNotifications]);

  const handleEnableBrowserNotifications = async () => {
    const perm = await requestBrowserNotificationPermission();
    setNotifPermission(perm);
    if (perm === "granted") {
      setNotifBannerOpen(false);
      sendBrowserNotification({
        title: "Notificações ativadas!",
        body: "Você receberá avisos de mensagens no DigiChat, DigiLoves, comentários e novos seguidores.",
        tag: "ia-digital-welcome-notif",
      });
    } else if (perm === "denied" || perm === "unsupported") {
      dismissNotifBanner();
      setNotifBannerOpen(false);
    }
  };

  useEffect(() => {
    if (!accountLoaded) return;
    if (account.authenticated || account.isCreator) {
      try {
        window.localStorage.setItem("ia_digital_onboarding_v2_seen", "1");
      } catch {
        // ignore storage errors
      }
      setShowOnboarding(false);
      return;
    }
    try {
      const seen = window.localStorage.getItem("ia_digital_onboarding_v2_seen");
      if (!seen) {
        setShowOnboarding(true);
      }
    } catch {
      // ignore
    }
  }, [accountLoaded, account.authenticated, account.isCreator]);

  const dismissOnboarding = () => {
    try {
      window.localStorage.setItem("ia_digital_onboarding_v2_seen", "1");
    } catch {
      // ignore
    }
    setPendingAfterAuth(null);
    setShowOnboarding(false);
  };

  const openAuthModal = useCallback((afterAuth?: () => void) => {
    setOnbError("");
    setPendingAfterAuth(() => afterAuth || null);
    setShowOnboarding(true);
  }, []);

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOnbLoading(true);
    setOnbError("");
    try {
      const next =
        onbMode === "creator"
          ? await safeFetchJson<UserAccountState>("/api/creator/unlock", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ passkey: onbCreatorKey }),
            })
          : await safeFetchJson<UserAccountState>(
              onbMode === "register" ? "/api/account/register" : "/api/account/login",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(
                  onbMode === "register"
                    ? { name: onbName.trim(), email: onbEmail.trim(), password: onbPassword }
                    : { email: onbEmail.trim(), password: onbPassword },
                ),
              },
            );
      updateAccountState(next);
      setOnbPassword("");
      setOnbCreatorKey("");
      try {
        window.localStorage.setItem("ia_digital_onboarding_v2_seen", "1");
      } catch {
        // ignore
      }
      setShowOnboarding(false);
      const callback = pendingAfterAuth;
      setPendingAfterAuth(null);
      if (callback) {
        window.setTimeout(() => callback(), 80);
      }
    } catch (err) {
      setOnbError(err instanceof Error ? err.message : "Não foi possível entrar agora.");
    } finally {
      setOnbLoading(false);
    }
  };

  useEffect(() => {
    const uid = account.user?.id || null;
    setLibrary(loadLibrary(uid));
    setUnifiedProjects(loadUnifiedProjects(uid));
    setChatMessages(loadChatHistory(uid));
    void refreshBrandKits();
  }, [account.user?.id, refreshBrandKits]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    const syncFromLocation = () => {
      const path = window.location.pathname.replace(/\/+$/, "").toLowerCase();
      if (path === "/grupos-digitais" || path === "/comunidade" || path === "/comunidade-digital") {
        const params = new URLSearchParams(window.location.search);
        const liveParam = params.get("live")?.trim() || undefined;
        const inviteParam = params.get("invite")?.trim().toUpperCase() || undefined;
        if (liveParam) {
          setCommunityTarget({
            initialSection: "live",
            initialLiveId: liveParam,
            initialLiveInviteCode: inviteParam,
          });
        }
        setRoute("community");
        return;
      }
      if (path === "/ia-do-criador" || path === "/criador") {
        setRoute("creator");
        return;
      }

      const h = window.location.hash.replace(/^#\/?/, "").toLowerCase();
      if (h === "criacao-digital") {
        setRoute("studio");
      } else if (h === "estudo-digital") {
        setRoute("estudo");
      } else if (h === "criacao-de-sites") {
        setRoute("sites");
      } else if (h === "central-de-ia") {
        setRoute("ai_central");
      } else if (h === "chat" || h === "atendimento") {
        setRoute("chat");
      } else if (h === "central-de-ferramentas" || h === "ferramentas-extras") {
        setRoute("tools_central");
      } else if (h === "meus-projetos") {
        setRoute("projects");
      } else if (h === "biblioteca") {
        setRoute("library");
      } else if (h === "grupos-digitais" || h === "comunidade") {
        setRoute("community");
      } else if (h === "ia-do-criador" || h === "criador") {
        setRoute("creator");
      } else if (h === "meu-plano" || h === "planos-conta") {
        setRoute("account");
      } else if (h === "acompanhamento") {
        setRoute("tracking");
      } else if (h === "novidades") {
        setRoute("news");
      } else if (h === "suporte") {
        setRoute("support");
      } else if (h === "ph-digital-artes") {
        setBrandTab("artes");
        setRoute("brands");
      } else if (h === "universo-digital" || h === "universo") {
        setRoute("universe");
      } else if (h === "game" || h === "ultimo-registro" || h === "o-ultimo-registro") {
        setRoute("game");
      } else if (h === "ph-prompt") {
        setBrandTab("prompt");
        setRoute("brands");
      } else {
        setRoute("home");
      }
    };
    syncFromLocation();
    window.addEventListener("hashchange", syncFromLocation);
    window.addEventListener("popstate", syncFromLocation);
    return () => {
      window.removeEventListener("hashchange", syncFromLocation);
      window.removeEventListener("popstate", syncFromLocation);
    };
  }, []);

  useEffect(() => {
    if (route === "community") {
      const expected = `/comunidade${window.location.search || ""}`;
      if (window.location.pathname + window.location.search !== expected || window.location.hash) {
        window.history.replaceState(null, "", expected);
      }
      return;
    }
    if (route === "creator") {
      if (window.location.pathname !== "/ia-do-criador" || window.location.hash) {
        window.history.replaceState(null, "", "/ia-do-criador");
      }
      return;
    }

    const target =
      route === "brands"
        ? brandTab === "prompt"
          ? "#/ph-prompt"
          : "#/ph-digital-artes"
        : route === "studio" || route === "tools"
        ? "#/criacao-digital"
        : route === "estudo"
        ? "#/estudo-digital"
        : route === "sites"
        ? "#/criacao-de-sites"
        : route === "ai_central"
        ? "#/central-de-ia"
        : route === "chat"
        ? "#/chat"
        : route === "tools_central" || route === "extras"
        ? "#/central-de-ferramentas"
        : route === "projects"
        ? "#/meus-projetos"
        : route === "library"
        ? "#/biblioteca"
        : route === "account"
        ? "#/meu-plano"
        : route === "tracking"
        ? "#/acompanhamento"
        : route === "news"
        ? "#/novidades"
        : route === "support"
        ? "#/suporte"
        : route === "universe"
        ? "#/universo-digital"
        : route === "game"
        ? "#/game"
        : "#/inicio";

    if (window.location.pathname !== "/" || window.location.hash !== target) {
      window.history.replaceState(null, "", `/${target}`);
    }
  }, [route, brandTab]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const handleOpenTool = (tool: StudioToolId) => {
    setActiveTool(tool);
    setRoute("studio");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectTool = (tool: StudioToolId) => {
    if (tool !== activeTool) {
      setInitialToolData(null);
      setActiveTool(tool);
    }
  };

  const handleOpenChat = () => {
    setRoute("ai_central");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenChatWithPrompt = (prompt: string) => {
    setPendingChatPrompt(prompt);
    setRoute("ai_central");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenBrandTab = (tab: "artes" | "prompt") => {
    setBrandTab(tab);
    setRoute("brands");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleMenuNavigate = (action: MenuActionId) => {
    if (action === "home") {
      setRoute("home");
    } else if (action === "studio") {
      handleOpenTool(activeTool || "ebook");
      return;
    } else if (action === "estudo") {
      setRoute("estudo");
    } else if (action === "sites") {
      setRoute("sites");
    } else if (action === "ai_central") {
      setRoute("ai_central");
    } else if (action === "tools_central") {
      setRoute("tools_central");
    } else if (action === "projects") {
      setRoute("projects");
    } else if (action === "library") {
      setRoute("library");
    } else if (action === "community") {
      setRoute("community");
    } else if (action === "account") {
      setRoute("account");
    } else if (action === "creator") {
      setRoute("creator");
    } else if (action === "support") {
      setRoute("support");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleHandoffMedia = (payload: HandoffMediaPayload) => {
    setPendingHandoff(payload);
    if (payload.target === "photo_studio" || payload.target === "video_editor") {
      setRoute("estudo");
    } else {
      setRoute("tools_central");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenPdf = useCallback((blob: Blob, filename: string, title: string) => {
    setPdfModal({ blob, filename, title });
  }, []);

  const handleClosePdf = useCallback(() => {
    setPdfModal({ blob: null, filename: "", title: "" });
  }, []);

  const uid = account.user?.id || null;

  const saveUnified = useCallback(
    (
      id: string,
      category: ProjectCategoryId,
      name: string,
      subtitle: string,
      sourceRoute: AppRoute,
      payload: unknown,
      sourceTool?: StudioToolId,
      previewImage?: string,
    ) => {
      const nowIso = new Date().toISOString();
      const record: UnifiedProjectRecord = {
        id,
        ownerId,
        category,
        name,
        subtitle,
        sourceRoute,
        sourceTool,
        previewImage,
        payload,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setUnifiedProjects(upsertUnifiedProject(record, uid));
    },
    [ownerId, uid],
  );

  const handleSaveItemToLibrary = (item: LibraryItem) => {
    setLibrary(addLibraryItem(item, uid));
    const payloadObj = item.payload as Record<string, unknown> | null;
    const preview =
      payloadObj && typeof payloadObj.dataUrl === "string" ? payloadObj.dataUrl : undefined;
    saveUnified(
      `proj-${item.id}`,
      mapToolKindToProjectCategory(item.kind),
      item.title,
      item.subtitle,
      item.kind === "photo_edit" || item.kind === "video_edit"
        ? "estudo"
        : item.kind === "thumbnail" || item.kind === "audio" || item.kind === "subtitle"
        ? "tools_central"
        : "studio",
      item,
      undefined,
      preview,
    );
  };

  const handleSaveEbook = (ebook: EbookData) => {
    const itemId = ebook.id || `ebook-${Date.now()}`;
    setLibrary(
      addLibraryItem(
        {
          id: itemId,
          kind: "ebook",
          title: ebook.title,
          subtitle: `${ebook.chapters.length} capítulos · PDF real`,
          folder: "Ebooks & Textos",
          createdAt: ebook.createdAt,
          payload: ebook,
        },
        uid,
      ),
    );
    saveUnified(
      itemId,
      "capas",
      ebook.title,
      `${ebook.chapters.length} capítulos · Capa & Ebook`,
      "studio",
      ebook,
      "ebook",
      ebook.coverImageDataUrl,
    );
    void refreshAccount();
  };

  const handleSaveVideo = (video: VideoProjectData) => {
    const itemId = video.id || `video-${Date.now()}`;
    setLibrary(
      addLibraryItem(
        {
          id: itemId,
          kind: "video",
          title: video.title,
          subtitle: `${formatTimecode(video.totalDurationSeconds)} · ${video.scenes.length} cenas`,
          folder: "Vídeos",
          createdAt: video.createdAt,
          payload: video,
        },
        uid,
      ),
    );
    saveUnified(
      itemId,
      "videos",
      video.title,
      `${formatTimecode(video.totalDurationSeconds)} · ${video.scenes.length} cenas`,
      "studio",
      video,
      "video",
    );
    void refreshAccount();
  };

  const handleSaveArt = (art: ImageArtData) => {
    const itemId = art.id || `art-${Date.now()}`;
    setLibrary(
      addLibraryItem(
        {
          id: itemId,
          kind: "image",
          title: art.title,
          subtitle: `${art.style} · ${art.format}`,
          folder: "Redes Sociais",
          createdAt: art.createdAt,
          payload: art,
        },
        uid,
      ),
    );
    saveUnified(
      itemId,
      "imagens",
      art.title,
      `${art.style} · ${art.format}`,
      "studio",
      art,
      "image",
    );
    void refreshAccount();
  };

  const handleSaveMusic = (track: MusicTrackData) => {
    const itemId = track.id || `music-${Date.now()}`;
    setLibrary(
      addLibraryItem(
        {
          id: itemId,
          kind: "music",
          title: track.title,
          subtitle: `${track.genre} · ${track.bpm} BPM`,
          folder: "Geral",
          createdAt: track.createdAt,
          payload: track,
        },
        uid,
      ),
    );
    saveUnified(
      itemId,
      "outros",
      track.title,
      `${track.genre} · ${track.bpm} BPM`,
      "studio",
      track,
      "music",
    );
  };

  const handleSaveTool = (
    kind: Exclude<StudioToolId, "ebook" | "video" | "image" | "music"> | "business",
    title: string,
    subtitle: string,
    payload: unknown,
  ) => {
    const itemId = `${kind}-${Date.now()}`;
    setLibrary(
      addLibraryItem(
        {
          id: itemId,
          kind,
          title,
          subtitle,
          folder: kind === "business" ? "Empresas" : "Geral",
          createdAt: new Date().toISOString(),
          payload,
        },
        uid,
      ),
    );
    saveUnified(
      itemId,
      mapToolKindToProjectCategory(kind),
      title,
      subtitle,
      "studio",
      payload,
      kind === "business" ? "proposal" : kind,
    );
  };

  const handleSaveWebsite = (site: WebsiteProjectData) => {
    const itemId = site.id || `site-${Date.now()}`;
    setLibrary(
      addLibraryItem(
        {
          id: itemId,
          kind: "website",
          title: site.title || site.brandName,
          subtitle: `${site.siteType} · HTML pronto`,
          folder: "Empresas",
          createdAt: site.createdAt,
          payload: site,
        },
        uid,
      ),
    );
    saveUnified(
      itemId,
      "sites",
      site.title || site.brandName,
      `${site.siteType} · HTML5 responsivo`,
      "sites",
      site,
    );
  };

  const handleSaveAiCentralResult = (result: AiCentralResult) => {
    const itemId = `ai-${result.toolId}-${Date.now()}`;
    setLibrary(
      addLibraryItem(
        {
          id: itemId,
          kind: "ai_central",
          title: result.title,
          subtitle: `Central de IA · ${result.toolId}`,
          folder: "Ebooks & Textos",
          createdAt: result.createdAt,
          payload: result,
        },
        uid,
      ),
    );
    saveUnified(
      itemId,
      "textos",
      result.title,
      `Central de IA · ${result.toolId}`,
      "ai_central",
      result,
    );
  };

  const handleMoveLibraryFolder = (id: string, folder: string) => {
    setLibrary(updateLibraryItem(id, { folder }, uid));
  };

  const handleDeleteLibraryItem = (id: string) => {
    setLibrary(removeLibraryItem(id, uid));
  };

  const handleOpenLibraryItem = (item: LibraryItem) => {
    if (item.kind === "ebook") {
      setInitialEbook(item.payload as EbookData);
      handleOpenTool("ebook");
      return;
    }
    if (item.kind === "video") {
      setInitialVideo(item.payload as VideoProjectData);
      handleOpenTool("video");
      return;
    }
    if (item.kind === "image") {
      setInitialArt(item.payload as ImageArtData);
      handleOpenTool("image");
      return;
    }
    if (item.kind === "music") {
      setInitialMusic(item.payload as MusicTrackData);
      handleOpenTool("music");
      return;
    }
    if (item.kind === "website") {
      setInitialSite(item.payload as WebsiteProjectData);
      setRoute("sites");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (item.kind === "ai_central") {
      const res = item.payload as AiCentralResult | null;
      if (res?.content) {
        setPendingChatPrompt(
          `Continue ou aprimore este material "${res.title}":\n\n${res.content.slice(0, 600)}`,
        );
      }
      setRoute("ai_central");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (item.kind === "photo_edit" || item.kind === "thumbnail") {
      const p = item.payload as Record<string, unknown> | null;
      if (p && typeof p.dataUrl === "string") {
        handleHandoffMedia({
          id: `lib-${item.id}`,
          title: item.title,
          mediaType: "image",
          dataUrl: p.dataUrl,
          target: "photo_studio",
        });
      }
      return;
    }
    if (item.kind === "video_edit") {
      setRoute("estudo");
      return;
    }
    if (item.kind === "audio" || item.kind === "subtitle") {
      setRoute("tools_central");
      return;
    }
    if (item.kind === "business") {
      setInitialToolData(item.payload);
      handleOpenTool("proposal");
      return;
    }
    setInitialToolData(item.payload);
    handleOpenTool(item.kind);
  };

  const handleRenameProject = (id: string, nextName: string) => {
    const nextList = unifiedProjects.map((p) =>
      p.id === id ? { ...p, name: nextName, updatedAt: new Date().toISOString() } : p,
    );
    setUnifiedProjects(nextList);
    saveUnifiedProjectsList(nextList, uid);
  };

  const handleDuplicateProject = (record: UnifiedProjectRecord) => {
    const nowIso = new Date().toISOString();
    const copy: UnifiedProjectRecord = {
      ...record,
      id: `${record.id}-copy-${Date.now().toString(36)}`,
      name: `${record.name} (Cópia)`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setUnifiedProjects(upsertUnifiedProject(copy, uid));
  };

  const handleDeleteProject = (id: string) => {
    setUnifiedProjects(deleteUnifiedProjectRecord(id, uid));
  };

  const handleOpenUnifiedProject = (record: UnifiedProjectRecord) => {
    if (record.sourceRoute === "sites" && record.payload) {
      setInitialSite(record.payload as WebsiteProjectData);
      setRoute("sites");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (record.sourceTool === "ebook" && record.payload) {
      setInitialEbook(record.payload as EbookData);
      handleOpenTool("ebook");
      return;
    }
    if (record.sourceTool === "video" && record.payload) {
      setInitialVideo(record.payload as VideoProjectData);
      handleOpenTool("video");
      return;
    }
    if (record.sourceTool === "image" && record.payload) {
      setInitialArt(record.payload as ImageArtData);
      handleOpenTool("image");
      return;
    }
    if (record.sourceTool === "music" && record.payload) {
      setInitialMusic(record.payload as MusicTrackData);
      handleOpenTool("music");
      return;
    }
    if (record.payload && typeof (record.payload as LibraryItem).kind === "string") {
      handleOpenLibraryItem(record.payload as LibraryItem);
      return;
    }
    if (record.sourceTool) {
      setInitialToolData(record.payload);
      handleOpenTool(record.sourceTool);
      return;
    }
    setRoute(record.sourceRoute || "home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenEstudoProject = (_record: EstudoProjectRecord) => {
    setRoute("estudo");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleChatChange = (next: ChatMessage[]) => {
    setChatMessages(next);
    saveChatHistory(next, uid);
  };

  if (route === "game") {
    return (
      <ErrorBoundary onReset={() => setRoute("home")}>
        <GameView onBack={() => setRoute("home")} />
      </ErrorBoundary>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--background)] text-[var(--foreground)]">
      {route !== "community" && (
        <Header
          route={route}
          account={account}
          unreadNotifications={unreadCommunityNotifs}
          onOpenNotifications={() => {
            setCommunityTarget({ initialSection: "notifications" });
            setRoute("community");
          }}
          onNavigate={handleMenuNavigate}
        />
      )}

      <main className="flex-1">
        <div key={route} className="ai-page-transition">
        <ErrorBoundary onReset={() => setRoute("home")}>
          {route === "home" && (
            <HomeView
              account={account}
              library={library}
              recentProjects={unifiedProjects}
              onNavigate={setRoute}
              onOpenBrandTab={handleOpenBrandTab}
              onOpenTool={handleOpenTool}
              onOpenChatWithPrompt={handleOpenChatWithPrompt}
              onOpenLibraryItem={handleOpenLibraryItem}
            />
          )}
          {route === "universe" && (
            <DigitalUniverseView
              onBack={() => setRoute("home")}
              onNavigateRoute={(targetRoute, communitySection) => {
                if (targetRoute === "community" && communitySection) {
                  setCommunityTarget({ initialSection: communitySection });
                }
                setRoute(targetRoute);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}
          {route === "brands" && (
            <BrandsView initialTab={brandTab} onOpenChat={handleOpenChat} />
          )}
          {route === "chat" && (
            <ChatView
              messages={chatMessages}
              onMessagesChange={handleChatChange}
              initialPrompt={pendingChatPrompt}
              onConsumeInitialPrompt={() => setPendingChatPrompt("")}
            />
          )}
          {route === "ai_central" && (
            <AiCentralView
              messages={chatMessages}
              onMessagesChange={handleChatChange}
              initialPrompt={pendingChatPrompt}
              onConsumeInitialPrompt={() => setPendingChatPrompt("")}
              onSaveResult={handleSaveAiCentralResult}
            />
          )}
          {route === "sites" && (
            <StandaloneModuleGate
              moduleKey="criacao_sites"
              moduleTitle="Construtor de Sites & Landing Pages"
              priceLabel="R$ 34,90"
              complexityLabel="Complexidade Alta — Construtor Visual, IA e Exportação de Código"
              description="Crie sites institucionais, landing pages de alta conversão e lojas virtuais com editor visual interativo, paletas de cores profissionais e exportação em HTML/CSS/JS puro."
              features={[
                "Editor visual em tempo real com pré-visualização responsiva",
                "Geração automática de conteúdo e seções por IA",
                "Exportação de código limpo HTML, CSS e JavaScript",
                "Domínios e slugs personalizados com persistência segura",
              ]}
              whatsappMessage="Olá! Quero contratar o módulo avulso CONSTRUTOR DE SITES & LANDING PAGES (R$ 34,90) da A I.A DO DIGITAL."
              account={account}
              onAccountUpdated={setAccount}
            >
              <WebsiteBuilderView
                initialSite={initialSite}
                onSaveSite={handleSaveWebsite}
              />
            </StandaloneModuleGate>
          )}
          {(route === "studio" || route === "tools") && (
            <StandaloneModuleGate
              moduleKey="estudio_criacao"
              moduleTitle="Criação Digital (Estúdios de IA)"
              priceLabel="R$ 27,90"
              complexityLabel="Complexidade Alta — 21 Estúdios Neurais de Geração Multicanal"
              description="Suíte completa com 21 ferramentas neurais para geração ilimitada de ebooks paginados em PDF real, vídeos de até 60 minutos, trilhas sonoras com 12 vozes neurais, artes em PNG/SVG e prompts multi-IA."
              features={[
                "21 Estúdios especializados (Ebooks PDF, Vídeos, Músicas IA, Vozes)",
                "Gerador de imagens em SVG/PNG e Prompts multi-plataforma",
                "Biblioteca protegida e salvamento automático em Meus Projetos",
                "Exportação pronta para publicação imediata sem limite diário",
              ]}
              whatsappMessage="Olá! Quero contratar o módulo avulso CRIAÇÃO DIGITAL - ESTÚDIOS DE IA (R$ 27,90) da A I.A DO DIGITAL."
              account={account}
              onAccountUpdated={setAccount}
            >
              <StudioView
                activeTool={activeTool}
                theme={theme}
                initialEbook={initialEbook}
                initialVideo={initialVideo}
                initialArt={initialArt}
                initialMusic={initialMusic}
                initialToolData={initialToolData}
                onSelectTool={handleSelectTool}
                onToggleTheme={handleToggleTheme}
                onSaveEbook={handleSaveEbook}
                onSaveVideo={handleSaveVideo}
                onSaveArt={handleSaveArt}
                onSaveMusic={handleSaveMusic}
                onSaveTool={handleSaveTool}
                onOpenPdf={handleOpenPdf}
                onSendToPhotoStudio={handleHandoffMedia}
                onSendToVideoEditor={handleHandoffMedia}
                onSendToAudioStudio={handleHandoffMedia}
              />
            </StandaloneModuleGate>
          )}
          {route === "estudo" && (
            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
              <EstudoDigitalView
                account={account}
                ownerId={ownerId}
                library={library}
                brandKits={brandKits}
                pendingPhotoHandoff={pendingHandoff?.target === "photo_studio" ? pendingHandoff : null}
                pendingVideoEditorHandoff={pendingHandoff?.target === "video_editor" ? pendingHandoff : null}
                onConsumePhotoHandoff={() => setPendingHandoff(null)}
                onConsumeVideoEditorHandoff={() => setPendingHandoff(null)}
                onSaveToLibrary={handleSaveItemToLibrary}
                onRefreshAccount={refreshAccount}
                onNavigateAccount={() => setRoute("account")}
              />
            </div>
          )}
          {(route === "tools_central" || route === "extras") && (
            <StandaloneModuleGate
              moduleKey="central_ferramentas"
              moduleTitle="Central de Ferramentas Pro"
              priceLabel="R$ 19,90"
              complexityLabel="Complexidade Média/Alta — 20+ Utilitários Avançados de Produtividade"
              description="Central definitiva com legendas automáticas SRT, estúdio de áudio tratado, removedor de fundo profissional, kit de marca ilimitado, OCR de imagens, QR codes, calculadoras de dimensões e organizador de arquivos."
              features={[
                "Central de Legendas automáticas (SRT & WebM)",
                "Estúdio de Áudio com cancelamento de ruído e ganho vocal",
                "Removedor de fundo por IA com tolerância e recorte de alta precisão",
                "Kit de Marca corporativo e ferramentas utilitárias integradas",
              ]}
              whatsappMessage="Olá! Quero contratar o módulo avulso CENTRAL DE FERRAMENTAS PRO (R$ 19,90) da A I.A DO DIGITAL."
              account={account}
              onAccountUpdated={setAccount}
            >
              <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
                <ExtraToolsView
                  ownerId={ownerId}
                  brandKits={brandKits}
                  libraryItems={library}
                  pendingHandoff={
                    pendingHandoff &&
                    (pendingHandoff.target === "bg_remover" ||
                      pendingHandoff.target === "audio_studio" ||
                      pendingHandoff.target === "thumbnail")
                      ? pendingHandoff
                      : null
                  }
                  onConsumeHandoff={() => setPendingHandoff(null)}
                  onRefreshBrandKits={refreshBrandKits}
                  onSaveToLibrary={handleSaveItemToLibrary}
                  onMoveFolder={handleMoveLibraryFolder}
                  onHandoffMedia={handleHandoffMedia}
                />
              </div>
            </StandaloneModuleGate>
          )}
          {route === "projects" && (
            <ProjectsView
              ownerId={ownerId}
              projects={unifiedProjects}
              onRenameProject={handleRenameProject}
              onDuplicateProject={handleDuplicateProject}
              onDeleteProject={handleDeleteProject}
              onOpenProject={handleOpenUnifiedProject}
              onOpenEstudoProject={handleOpenEstudoProject}
              onQuickCreate={(target) => {
                if (target === "studio") handleOpenTool("ebook");
                else setRoute(target);
              }}
            />
          )}
          {route === "library" && (
            <LibraryView
              items={library}
              onDelete={handleDeleteLibraryItem}
              onOpenItem={handleOpenLibraryItem}
              onMoveFolder={handleMoveLibraryFolder}
              onGoStudio={() => handleOpenTool("ebook")}
              onOpenPdf={handleOpenPdf}
              onHandoffMedia={handleHandoffMedia}
            />
          )}
          {route === "community" && (
            <CommunityView
              account={account}
              library={library}
              initialProfileId={communityTarget?.initialProfileId}
              initialSection={communityTarget?.initialSection}
              initialLiveId={communityTarget?.initialLiveId}
              initialLiveInviteCode={communityTarget?.initialLiveInviteCode}
              onConsumeInitialView={() => setCommunityTarget(null)}
              onNavigateAccount={() => setRoute("account")}
              onOpenAuthModal={openAuthModal}
              onBackToPlatform={() => setRoute("home")}
              onProfileUpdated={(nextProfile) =>
                updateAccountState((prev) => {
                  const isOfficial = nextProfile.userId === "official-ia-digital";
                  return {
                    ...prev,
                    user: prev.user && nextProfile.userId === prev.user.id
                      ? { ...prev.user, name: nextProfile.name }
                      : prev.user,
                    profile: prev.profile?.userId === nextProfile.userId ? nextProfile : prev.profile,
                    personalProfile: isOfficial ? prev.personalProfile : nextProfile,
                    officialProfile: isOfficial ? nextProfile : prev.officialProfile,
                  };
                })
              }
            />
          )}
          {route === "account" && (
            <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
              <AccountAndPlansView
                account={account}
                onAccountUpdated={updateAccountState}
                onOpenEstudoDigital={() => setRoute("estudo")}
                onOpenCreatorArea={() => setRoute("creator")}
                onOpenCommunity={() => setRoute("community")}
              />
            </div>
          )}
          {route === "creator" && (
            <CreatorAreaView
              account={account}
              onAccountUpdated={updateAccountState}
              onNavigate={setRoute}
              onOpenTool={handleOpenTool}
              onOpenChatWithPrompt={handleOpenChatWithPrompt}
              onOpenOfficialProfile={(mode) => {
                setCommunityTarget({
                  initialProfileId: mode === "digichat" ? undefined : "official-ia-digital",
                  initialSection: mode === "digichat" ? "digichat" : "profile",
                });
                setRoute("community");
              }}
            />
          )}
          {route === "tracking" && <TrackingView />}
          {route === "news" && <NewsView />}
          {route === "support" && (
            <SupportView
              onOpenChat={handleOpenChat}
              onOpenNews={() => setRoute("news")}
              onOpenBrandTab={handleOpenBrandTab}
            />
          )}
        </ErrorBoundary>
        </div>
      </main>

      {liveToastNotifs.length > 0 && (
        <div className="pointer-events-none fixed right-4 top-20 z-50 flex w-[min(92vw,360px)] flex-col gap-2">
          {liveToastNotifs.map((n) => {
            const { headline } = formatCommunityNotificationText(n);
            return (
              <div
                key={n.id}
                className="ai-toast-blue pointer-events-auto flex items-start gap-2.5 rounded-2xl border border-[#bfd5f2] bg-white/95 p-3 backdrop-blur-md"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0b3ba8] text-white">
                  <Bell className="h-4 w-4" />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLiveToastNotifs((prev) => prev.filter((item) => item.id !== n.id));
                    const targetSection: CommunitySection =
                      n.type === "digichat"
                        ? "digichat"
                        : n.type === "live"
                        ? "live"
                        : n.type === "group"
                        ? "groups"
                        : "notifications";
                    setCommunityTarget({
                      initialSection: targetSection,
                      initialProfileId:
                        n.type === "follow" || n.type === "follow_request" ? n.actorId : undefined,
                    });
                    setRoute("community");
                  }}
                  className="min-w-0 flex-1 cursor-pointer text-left"
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#0b3ba8]">
                    Nova notificação · Agora
                  </p>
                  <p className="mt-0.5 text-xs font-bold leading-snug text-[#081120]">{headline}</p>
                  {n.previewText && (
                    <p className="mt-0.5 truncate text-[11px] text-[#475569]">“{n.previewText}”</p>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLiveToastNotifs((prev) => prev.filter((item) => item.id !== n.id))
                  }
                  aria-label="Dispensar notificação"
                  className="cursor-pointer rounded-lg p-1 text-[#64748b] hover:bg-[#f4f8fd]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {notifBannerOpen && notifPermission === "default" && (
        <div className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-md rounded-2xl border border-[#bfd5f2] bg-white/95 p-3.5 shadow-xl backdrop-blur-xs sm:left-auto sm:right-5 sm:mx-0">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0b3ba8] text-white">
              <Bell className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-[#081120]">
                Receber notificações do site?
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-[#475569]">
                Ative para ser avisado sobre mensagens no DigiChat, DigiLoves, comentários e novos seguidores.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleEnableBrowserNotifications()}
                  className="cursor-pointer rounded-lg bg-[#0b3ba8] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#092f87]"
                >
                  Permitir notificações
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dismissNotifBanner();
                    setNotifBannerOpen(false);
                  }}
                  className="cursor-pointer rounded-lg border border-[#d6e2f2] px-3 py-1.5 text-[11px] font-semibold text-[#475569] hover:bg-[#f4f8fd]"
                >
                  Agora não
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                dismissNotifBanner();
                setNotifBannerOpen(false);
              }}
              aria-label="Fechar aviso de notificações"
              className="cursor-pointer rounded-lg p-1 text-[#64748b] hover:bg-[#f4f8fd]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Footer — Exact preserved brand & WhatsApp footer */}
      {route !== "community" && (
        <footer className="border-t border-[var(--border)] bg-[#f4f8fd] dark:bg-[var(--card)]">
          <div className="mx-auto max-w-5xl px-5 py-10">
            <p className="font-display text-sm font-extrabold uppercase tracking-tight text-[var(--foreground)]">
              A I.A DO DIGITAL: DUAS MARCAS. UMA INTELIGÊNCIA. INFINITAS POSSIBILIDADES.
            </p>
            <a
              href={`https://${BRAND_CONTACT.website.toLowerCase()}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-[#0b3ba8] hover:underline dark:text-[#60a5fa]"
            >
              PH DIGITAL ARTES, O MELHOR DO DIGITAL É AQUI!
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <p className="mt-3 max-w-2xl text-xs leading-relaxed text-[var(--muted-foreground)]">
              A IA pode cometer erros. Valores, prazos e condições são confirmados pela equipe.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                href={`https://wa.me/${BRAND_CONTACT.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0b3ba8] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#092f87]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {BRAND_CONTACT.whatsappDisplay}
              </a>
              <button
                type="button"
                onClick={() => setRoute("library")}
                className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-2.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                Biblioteca
              </button>
              <button
                type="button"
                onClick={() => setRoute("account")}
                className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-2.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                Minha Conta
              </button>
              <button
                type="button"
                onClick={() => setRoute("creator")}
                className="cursor-pointer rounded-xl border border-[#0b3ba8]/30 bg-[#dfeefd] px-4 py-2.5 text-xs font-bold text-[#0b3ba8] hover:bg-[#cfe5fc]"
              >
                I.A DO CRIADOR
              </button>
            </div>
          </div>
        </footer>
      )}

      <PdfViewerModal
        blob={pdfModal.blob}
        filename={pdfModal.filename}
        title={pdfModal.title}
        onClose={handleClosePdf}
      />

      <AchievementToast
        achievements={unlockedToasts}
        onDismiss={(id) => setUnlockedToasts((prev) => prev.filter((a) => a.id !== id))}
      />

      {/* Modal único na 1ª visita (e sob demanda ao clicar em Seguir) para manter conta sempre salva */}
      {showOnboarding && !account.authenticated && !account.isCreator && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-3xl border border-[#dbe6f5] bg-white p-6 text-[#081120] shadow-2xl">
            <button
              type="button"
              onClick={dismissOnboarding}
              aria-label="Fechar"
              className="absolute right-4 top-4 cursor-pointer rounded-xl p-1.5 text-[#64748b] hover:bg-[#f4f8fd]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#dfeefd] text-[#0b3ba8]">
                <UserPlus className="h-5 w-5" />
              </span>
              <div>
                <p className="inline-flex items-center gap-1 font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#0b3ba8]">
                  <Sparkles className="h-3 w-3" /> Acesso Único · Sempre Salvo
                </p>
                <h2 className="font-display text-lg font-extrabold text-[#081120]">
                  Entre uma vez e fique salvo
                </h2>
              </div>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-[#52627a]">
              {pendingAfterAuth
                ? "Entre ou crie sua conta gratuita em segundos para continuar seguindo perfis, curtindo e salvando tudo automaticamente."
                : "Cadastre-se ou entre uma única vez: seu perfil, projetos e conexões ficam salvos automaticamente no navegador."}
            </p>

            <div className="mt-4 flex flex-wrap gap-1 rounded-xl bg-[#f4f8fd] p-1">
              <button
                type="button"
                onClick={() => {
                  setOnbMode("register");
                  setOnbError("");
                }}
                className={`flex-1 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold ${
                  onbMode === "register" ? "bg-[#0b3ba8] text-white" : "text-[#475569]"
                }`}
              >
                Cadastrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setOnbMode("login");
                  setOnbError("");
                }}
                className={`flex-1 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold ${
                  onbMode === "login" ? "bg-[#0b3ba8] text-white" : "text-[#475569]"
                }`}
              >
                Já Tenho Conta
              </button>
              <button
                type="button"
                onClick={() => {
                  setOnbMode("creator");
                  setOnbError("");
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold ${
                  onbMode === "creator" ? "bg-[#081120] text-white" : "text-[#475569]"
                }`}
              >
                Criador
              </button>
            </div>

            <form onSubmit={handleOnboardingSubmit} className="mt-4 space-y-3">
              {onbMode === "creator" ? (
                <input
                  type="password"
                  required
                  value={onbCreatorKey}
                  onChange={(e) => setOnbCreatorKey(e.target.value)}
                  placeholder="Chave secreta da I.A DO CRIADOR"
                  className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3.5 py-2.5 text-sm text-[#081120] placeholder:text-[#7c8da6]"
                />
              ) : (
                <>
                  {onbMode === "register" && (
                    <input
                      type="text"
                      required
                      value={onbName}
                      onChange={(e) => setOnbName(e.target.value)}
                      placeholder="Seu nome completo"
                      className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3.5 py-2.5 text-sm text-[#081120] placeholder:text-[#7c8da6]"
                    />
                  )}
                  <input
                    type="email"
                    required
                    value={onbEmail}
                    onChange={(e) => setOnbEmail(e.target.value)}
                    placeholder="Seu e-mail"
                    className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3.5 py-2.5 text-sm text-[#081120] placeholder:text-[#7c8da6]"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={onbPassword}
                    onChange={(e) => setOnbPassword(e.target.value)}
                    placeholder="Senha (mín. 6 caracteres)"
                    className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3.5 py-2.5 text-sm text-[#081120] placeholder:text-[#7c8da6]"
                  />
                </>
              )}

              {onbError && <p className="text-xs font-bold text-rose-600">{onbError}</p>}

              <button
                type="submit"
                disabled={onbLoading}
                className="w-full cursor-pointer rounded-2xl bg-[#0b3ba8] py-3 text-xs font-extrabold uppercase tracking-wide text-white hover:bg-[#092f87] disabled:opacity-60"
              >
                {onbLoading
                  ? "Salvando acesso..."
                  : onbMode === "creator"
                  ? "Desbloquear Acesso do Criador"
                  : onbMode === "register"
                  ? "Cadastrar e Salvar Conta"
                  : "Entrar e Manter Salvo"}
              </button>
            </form>

            <div className="mt-3 flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={dismissOnboarding}
                className="cursor-pointer font-semibold text-[#64748b] hover:text-[#081120]"
              >
                Continuar sem conta agora
              </button>
              <span className="font-semibold text-emerald-700">Sessão salva automaticamente</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
