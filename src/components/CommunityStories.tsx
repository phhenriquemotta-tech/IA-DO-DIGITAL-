import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BadgeCheck,
  BarChart3,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Type,
  Video,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  CommunityAudioSource,
  CommunityProfile,
  CommunityStory,
  StoryHighlight,
} from "../types/studio";
import { safeFetchJson } from "../lib/api";
import {
  getAudioEmbedUrl,
  getAudioSourceLabel,
  parseAudioTrackLink,
} from "../lib/audioLink";
import {
  deletePersistedStory,
  loadDeletedStoryIds,
  loadPersistedStories,
  mergeStories,
  savePersistedStories,
  savePersistedStory,
} from "../lib/persistentDb";
import {
  deleteStoryFromCloud,
  fetchCloudStories,
  syncHighlightToCloud,
  syncStoryToCloud,
  voteCloudStoryPoll,
} from "../lib/cloudSync";
import { auth, isFirebaseAdminUser } from "../lib/firebase";
import {
  COMMUNITY_VISUAL_EFFECTS,
  getVisualEffectPreset,
  getVisualEffectStyle,
} from "../lib/communityEffects";

const STORY_GRADIENTS: Array<{ id: string; label: string; className: string }> = [
  { id: "cobalt", label: "Azul Digital", className: "bg-gradient-to-br from-[#081b4b] via-[#0b3ba8] to-[#2563eb]" },
  { id: "ocean", label: "Oceano", className: "bg-gradient-to-br from-[#0f172a] via-[#0284c7] to-[#06b6d4]" },
  { id: "violet", label: "Neon", className: "bg-gradient-to-br from-[#312e81] via-[#6d28d9] to-[#ec4899]" },
  { id: "sunset", label: "Sunset", className: "bg-gradient-to-br from-[#9f1239] via-[#e11d48] to-[#f59e0b]" },
  { id: "emerald", label: "Emerald", className: "bg-gradient-to-br from-[#064e3b] via-[#059669] to-[#14b8a6]" },
  { id: "obsidian", label: "Dark Pro", className: "bg-gradient-to-br from-[#020617] via-[#0f172a] to-[#334155]" },
];

const QUICK_STICKERS = ["", "🔥", "✨", "💙", "🚀", "👏", "🎯"];
const QUICK_REACTIONS = ["🔥", "😍", "👏", "🚀"];

function getGradientClass(id?: string): string {
  return STORY_GRADIENTS.find((g) => g.id === id)?.className || STORY_GRADIENTS[0].className;
}

function formatStoryTime(iso: string): string {
  const diffMs = Math.max(0, Date.now() - Date.parse(iso));
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "agora";
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h`;
}

function formatRemaining24h(expiresAt: string): string {
  const remMs = Date.parse(expiresAt) - Date.now();
  if (Number.isNaN(remMs) || remMs <= 0) return "Expirado";
  const totalMins = Math.max(1, Math.floor(remMs / 60000));
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs > 0) return `Restam ${hrs}h ${mins}m`;
  return `Restam ${mins}m`;
}

function formatCountdownTarget(targetIso: string): string {
  const diffMs = Date.parse(targetIso) - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) return "Contagem encerrada";
  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hrs = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `Faltam ${days}d ${hrs}h`;
  return `Faltam ${hrs}h ${mins}m`;
}

function resizeStoryImage(file: File, maxSize = 1080, quality = 0.84): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Falha ao ler a imagem."));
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
        ctx.fillStyle = "#081120";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function StoryAvatar({
  name,
  avatarUrl,
  size = "md",
}: {
  name: string;
  avatarUrl?: string;
  size?: "sm" | "md";
}) {
  const cls = size === "sm" ? "h-9 w-9 text-xs" : "h-12 w-12 text-sm";
  const initial = (name || "U").trim().charAt(0).toUpperCase();
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={`${cls} rounded-full border border-[#dbe6f5] object-cover`}
      />
    );
  }
  return (
    <div
      className={`${cls} flex items-center justify-center rounded-full bg-gradient-to-br from-[#0b3ba8] to-[#2563eb] font-display font-extrabold text-white`}
    >
      {initial}
    </div>
  );
}

interface StoryGroup {
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  authorVerified?: boolean;
  stories: CommunityStory[];
  hasUnviewed: boolean;
}

interface CommunityStoriesProps {
  profiles: CommunityProfile[];
  availablePublishProfiles: CommunityProfile[];
  myProfile: CommunityProfile | null;
  activeActorId: string;
  canActInCommunity: boolean;
  isCreator: boolean;
  currentUserId?: string | null;
  onOpenProfile: (userId: string) => void;
  onOpenDigiChat: (userId: string) => void;
  onPromptSignIn: (afterAuth?: () => void) => void;
  onProfileUpdated?: (profile: CommunityProfile) => void;
  showNotice: (type: "ok" | "error", text: string) => void;
}

export function CommunityStories({
  profiles,
  availablePublishProfiles,
  myProfile,
  activeActorId,
  canActInCommunity,
  isCreator,
  currentUserId,
  onOpenProfile,
  onOpenDigiChat,
  onPromptSignIn,
  onProfileUpdated,
  showNotice,
}: CommunityStoriesProps) {
  const [stories, setStories] = useState<CommunityStory[]>([]);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [activeGroupIdx, setActiveGroupIdx] = useState(0);
  const [activeStoryIdx, setActiveStoryIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [viewersListOpen, setViewersListOpen] = useState(false);
  const [highlightModalStory, setHighlightModalStory] = useState<CommunityStory | null>(null);
  const [highlightTitleInput, setHighlightTitleInput] = useState("");
  const [savingHighlight, setSavingHighlight] = useState(false);
  const [questionReplyInput, setQuestionReplyInput] = useState("");
  const [sendingQuestionReply, setSendingQuestionReply] = useState(false);
  const [audioReloadKey, setAudioReloadKey] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Creator modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [createActorId, setCreateActorId] = useState("");
  const [createMode, setCreateMode] = useState<"image" | "video" | "text">("image");
  const [createMediaUrl, setCreateMediaUrl] = useState<string | undefined>(undefined);
  const [createText, setCreateText] = useState("");
  const [createGradient, setCreateGradient] = useState("cobalt");
  const [createVisualEffect, setCreateVisualEffect] = useState("normal");
  const [createStickerEmoji, setCreateStickerEmoji] = useState("");
  const [createStickerType, setCreateStickerType] = useState<"none" | "poll" | "question" | "countdown">("none");
  const [createPollQuestion, setCreatePollQuestion] = useState("");
  const [createPollOptA, setCreatePollOptA] = useState("Sim");
  const [createPollOptB, setCreatePollOptB] = useState("Não");
  const [createQuestionPrompt, setCreateQuestionPrompt] = useState("");
  const [createCountdownTitle, setCreateCountdownTitle] = useState("");
  const [createCountdownTarget, setCreateCountdownTarget] = useState("");
  const [createAudioSource, setCreateAudioSource] = useState<CommunityAudioSource>("original");
  const [createAudioUrl, setCreateAudioUrl] = useState("");
  const [createAudioTitle, setCreateAudioTitle] = useState("");
  const [createKeepOriginalSound, setCreateKeepOriginalSound] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const vidInputRef = useRef<HTMLInputElement | null>(null);

  const loadStories = useCallback(async () => {
    try {
      const [serverRes, localStories, deletedIds, cloudStories] = await Promise.all([
        safeFetchJson<{ stories: CommunityStory[] }>("/api/community/stories").catch(() => null),
        loadPersistedStories(),
        loadDeletedStoryIds(),
        auth.currentUser ? fetchCloudStories().catch(() => []) : Promise.resolve([]),
      ]);

      const localAndCloud = mergeStories(cloudStories, localStories, deletedIds).merged;
      const { merged, missingOnServer } = mergeStories(
        serverRes?.stories || [],
        localAndCloud,
        deletedIds,
      );
      setStories(merged);
      void savePersistedStories(merged);

      if (canActInCommunity) {
        for (const st of missingOnServer.slice(0, 6)) {
          const canRestore = isCreator || (currentUserId && st.authorId === currentUserId);
          if (!canRestore) continue;
          void safeFetchJson<{ story: CommunityStory }>("/api/community/stories", {
            method: "POST",
            body: JSON.stringify({
              id: st.id,
              createdAt: st.createdAt,
              mediaType: st.mediaType,
              mediaUrl: st.mediaUrl,
              textOverlay: st.textOverlay,
              bgGradient: st.bgGradient,
              stickerEmoji: st.stickerEmoji,
              poll: st.poll,
              questionBox: st.questionBox,
              countdown: st.countdown,
              audioTrack: st.audioTrack,
              actAsUserId: st.authorId,
            }),
          }).catch(() => undefined);
        }

        if (auth.currentUser?.emailVerified) {
          const cloudAdmin = isFirebaseAdminUser(auth.currentUser);
          for (const st of merged.slice(0, 10)) {
            const canPush = cloudAdmin || (currentUserId && st.authorId === currentUserId);
            if (canPush && !cloudStories.some((cs) => cs.id === st.id)) {
              void syncStoryToCloud(st).catch(() => undefined);
            }
          }
        }
      }
    } catch {
      // keep existing stories on transient error
    }
  }, [canActInCommunity, isCreator, currentUserId]);

  useEffect(() => {
    void (async () => {
      const local = await loadPersistedStories();
      if (local.length > 0) setStories(local);
    })();
    void loadStories();
    const pruneInterval = window.setInterval(() => {
      const nowMs = Date.now();
      setStories((prev) => prev.filter((s) => Date.parse(s.expiresAt) > nowMs));
    }, 30_000);
    return () => window.clearInterval(pruneInterval);
  }, [loadStories]);

  const groups = useMemo<StoryGroup[]>(() => {
    const nowMs = Date.now();
    const map = new Map<string, StoryGroup>();
    for (const s of stories) {
      if (Date.parse(s.expiresAt) <= nowMs) continue;
      const existing = map.get(s.authorId);
      const viewedByMe = activeActorId ? (s.viewers || []).includes(activeActorId) : false;
      if (existing) {
        existing.stories.push(s);
        if (!viewedByMe) existing.hasUnviewed = true;
      } else {
        map.set(s.authorId, {
          authorId: s.authorId,
          authorName: s.authorName,
          authorHandle: s.authorHandle,
          authorAvatar: s.authorAvatar,
          authorVerified: s.authorVerified,
          stories: [s],
          hasUnviewed: !viewedByMe,
        });
      }
    }
    const list = Array.from(map.values());
    return list.sort((a, b) => {
      if (a.authorId === activeActorId && b.authorId !== activeActorId) return -1;
      if (b.authorId === activeActorId && a.authorId !== activeActorId) return 1;
      if (a.hasUnviewed !== b.hasUnviewed) return a.hasUnviewed ? -1 : 1;
      const aLast = Date.parse(a.stories[a.stories.length - 1]?.createdAt || "");
      const bLast = Date.parse(b.stories[b.stories.length - 1]?.createdAt || "");
      return bLast - aLast;
    });
  }, [stories, activeActorId]);

  const myGroup = useMemo(
    () => groups.find((g) => g.authorId === activeActorId) || null,
    [groups, activeActorId],
  );
  const otherGroups = useMemo(
    () => groups.filter((g) => g.authorId !== activeActorId),
    [groups, activeActorId],
  );

  const suggestedProfiles = useMemo(() => {
    const withStory = new Set(groups.map((g) => g.authorId));
    return profiles.filter((p) => !withStory.has(p.userId)).slice(0, 8);
  }, [profiles, groups]);

  const activeGroup = groups[activeGroupIdx] || null;
  const activeStory = activeGroup?.stories[activeStoryIdx] || null;

  const openCreateModal = useCallback(() => {
    if (!canActInCommunity) {
      onPromptSignIn(() => openCreateModal());
      return;
    }
    setCreateActorId(
      activeActorId || availablePublishProfiles[0]?.userId || myProfile?.userId || "",
    );
    setCreateMode("image");
    setCreateMediaUrl(undefined);
    setCreateText("");
    setCreateGradient("cobalt");
    setCreateVisualEffect("normal");
    setCreateStickerEmoji("");
    setCreateStickerType("none");
    setCreatePollQuestion("");
    setCreatePollOptA("Sim");
    setCreatePollOptB("Não");
    setCreateQuestionPrompt("");
    setCreateCountdownTitle("");
    setCreateCountdownTarget("");
    setCreateAudioSource("original");
    setCreateAudioUrl("");
    setCreateAudioTitle("");
    setCreateKeepOriginalSound(true);
    setCreateOpen(true);
  }, [canActInCommunity, onPromptSignIn, activeActorId, availablePublishProfiles, myProfile]);

  const openGroupViewer = (authorId: string) => {
    const idx = groups.findIndex((g) => g.authorId === authorId);
    if (idx < 0) return;
    const targetGroup = groups[idx];
    const firstUnviewed = activeActorId
      ? targetGroup.stories.findIndex((s) => !(s.viewers || []).includes(activeActorId))
      : 0;
    setActiveGroupIdx(idx);
    setActiveStoryIdx(firstUnviewed >= 0 ? firstUnviewed : 0);
    setProgress(0);
    setPaused(false);
    setConfirmDeleteId(null);
    setViewersListOpen(false);
    setHighlightModalStory(null);
    setQuestionReplyInput("");
    setViewerOpen(true);
  };

  const goNextStory = useCallback(() => {
    if (!activeGroup) {
      setViewerOpen(false);
      return;
    }
    if (activeStoryIdx < activeGroup.stories.length - 1) {
      setActiveStoryIdx((i) => i + 1);
      setProgress(0);
      return;
    }
    if (activeGroupIdx < groups.length - 1) {
      setActiveGroupIdx((g) => g + 1);
      setActiveStoryIdx(0);
      setProgress(0);
      return;
    }
    setViewerOpen(false);
  }, [activeGroup, activeStoryIdx, activeGroupIdx, groups.length]);

  const goPrevStory = useCallback(() => {
    if (activeStoryIdx > 0) {
      setActiveStoryIdx((i) => i - 1);
      setProgress(0);
      return;
    }
    if (activeGroupIdx > 0) {
      const prevGroup = groups[activeGroupIdx - 1];
      setActiveGroupIdx((g) => g - 1);
      setActiveStoryIdx(Math.max(0, (prevGroup?.stories.length || 1) - 1));
      setProgress(0);
    }
  }, [activeStoryIdx, activeGroupIdx, groups]);

  useEffect(() => {
    if (!viewerOpen || !activeStory || !canActInCommunity || !activeActorId) return;
    if ((activeStory.viewers || []).includes(activeActorId)) return;
    setStories((prev) =>
      prev.map((s) =>
        s.id === activeStory.id && !(s.viewers || []).includes(activeActorId)
          ? { ...s, viewers: [...(s.viewers || []), activeActorId] }
          : s,
      ),
    );
    void safeFetchJson<{ story: CommunityStory }>(`/api/community/stories/${activeStory.id}/view`, {
      method: "POST",
      body: JSON.stringify({ actAsUserId: activeActorId }),
    }).catch(() => undefined);
  }, [viewerOpen, activeStory, canActInCommunity, activeActorId]);

  const modalOverlayBlocking = Boolean(
    confirmDeleteId || viewersListOpen || highlightModalStory,
  );

  useEffect(() => {
    if (!viewerOpen || !activeStory || paused || modalOverlayBlocking) return;
    if (activeStory.mediaType === "video") return;
    const durationMs = (activeStory.durationSec || 5) * 1000;
    const tickMs = 60;
    const step = (tickMs / durationMs) * 100;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          goNextStory();
          return 0;
        }
        return prev + step;
      });
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [viewerOpen, activeStory, paused, modalOverlayBlocking, goNextStory]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !viewerOpen || !activeStory || activeStory.mediaType !== "video") return;
    vid.muted = muted || Boolean(activeStory.audioTrack?.muteOriginalVideo);
    if (paused || modalOverlayBlocking) {
      vid.pause();
    } else {
      void vid.play().catch(() => undefined);
    }
  }, [viewerOpen, activeStory, paused, muted, modalOverlayBlocking]);

  const updateStoryLocal = (updated: CommunityStory) => {
    setStories((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    void savePersistedStory(updated);
  };

  const handleToggleStoryLike = async (storyId: string) => {
    if (!canActInCommunity) {
      setViewerOpen(false);
      onPromptSignIn();
      return;
    }
    try {
      const res = await safeFetchJson<{ story: CommunityStory }>(
        `/api/community/stories/${storyId}/like`,
        {
          method: "POST",
          body: JSON.stringify({ actAsUserId: activeActorId || undefined }),
        },
      );
      updateStoryLocal(res.story);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao curtir Story.");
    }
  };

  const handleReactStory = async (storyId: string, emoji: string) => {
    if (!canActInCommunity) {
      setViewerOpen(false);
      onPromptSignIn();
      return;
    }
    try {
      const res = await safeFetchJson<{ story: CommunityStory }>(
        `/api/community/stories/${storyId}/react`,
        {
          method: "POST",
          body: JSON.stringify({ emoji, actAsUserId: activeActorId || undefined }),
        },
      );
      updateStoryLocal(res.story);
      showNotice("ok", `Reação ${emoji} enviada!`);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao reagir.");
    }
  };

  const handleVoteStoryPoll = async (storyId: string, optionId: string, idx: number) => {
    if (!canActInCommunity) {
      setViewerOpen(false);
      onPromptSignIn();
      return;
    }
    try {
      const res = await safeFetchJson<{ story: CommunityStory }>(
        `/api/community/stories/${storyId}/poll-vote`,
        {
          method: "POST",
          body: JSON.stringify({ optionId, actAsUserId: activeActorId || undefined }),
        },
      );
      updateStoryLocal(res.story);
      if (idx === 0 || idx === 1) {
        void voteCloudStoryPoll(storyId, idx).catch(() => undefined);
      }
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao votar na enquete.");
    }
  };

  const handleSendQuestionAnswer = async (storyId: string) => {
    if (!canActInCommunity) {
      setViewerOpen(false);
      onPromptSignIn();
      return;
    }
    const text = questionReplyInput.trim();
    if (!text) return;
    setSendingQuestionReply(true);
    try {
      const res = await safeFetchJson<{ story: CommunityStory }>(
        `/api/community/stories/${storyId}/question-answer`,
        {
          method: "POST",
          body: JSON.stringify({ text, actAsUserId: activeActorId || undefined }),
        },
      );
      updateStoryLocal(res.story);
      setQuestionReplyInput("");
      showNotice("ok", "Resposta enviada na caixinha do Story!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao enviar resposta.");
    } finally {
      setSendingQuestionReply(false);
    }
  };

  const handleSaveToHighlight = async (e: React.FormEvent, existingHighlightId?: string) => {
    e.preventDefault();
    if (!highlightModalStory) return;
    const title = highlightTitleInput.trim() || "Destaques";
    setSavingHighlight(true);
    try {
      const res = await safeFetchJson<{ highlight: StoryHighlight; profile: CommunityProfile }>(
        "/api/community/highlights",
        {
          method: "POST",
          body: JSON.stringify({
            storyId: highlightModalStory.id,
            title,
            highlightId: existingHighlightId,
            actAsUserId: activeActorId || undefined,
          }),
        },
      );
      if (res.highlight && res.profile) {
        void syncHighlightToCloud(res.profile.userId, res.highlight).catch(() => undefined);
        onProfileUpdated?.(res.profile);
      }
      setHighlightModalStory(null);
      setHighlightTitleInput("");
      showNotice("ok", `Story salvo nos Destaques (${title}) do seu perfil!`);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao salvar nos Destaques.");
    } finally {
      setSavingHighlight(false);
    }
  };

  const handleDeleteStory = async (storyId: string) => {
    try {
      await safeFetchJson(`/api/community/stories/${storyId}`, { method: "DELETE" });
      void deletePersistedStory(storyId);
      void deleteStoryFromCloud(storyId).catch(() => undefined);
      setStories((prev) => prev.filter((s) => s.id !== storyId));
      setConfirmDeleteId(null);
      if (activeGroup && activeGroup.stories.length <= 1) {
        setViewerOpen(false);
      } else {
        setActiveStoryIdx(0);
        setProgress(0);
      }
      showNotice("ok", "Story apagado.");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Não foi possível apagar o Story.");
    }
  };

  const handlePickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await resizeStoryImage(file, 1080, 0.84);
      setCreateMediaUrl(url);
    } catch {
      showNotice("error", "Não foi possível carregar a foto.");
    }
    e.target.value = "";
  };

  const handlePickVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 18 * 1024 * 1024) {
      showNotice("error", "Escolha um vídeo curto de até 18 MB para o Story Digital.");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setCreateMediaUrl(String(reader.result || ""));
    reader.onerror = () => showNotice("error", "Não foi possível ler o vídeo.");
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handlePublishStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createMode === "image" && !createMediaUrl) {
      showNotice("error", "Escolha uma foto para publicar seu Story.");
      return;
    }
    if (createMode === "video" && !createMediaUrl) {
      showNotice("error", "Escolha um vídeo curto (.mp4 / .webm) para publicar seu Story.");
      return;
    }
    if (createMode === "text" && !createText.trim()) {
      showNotice("error", "Escreva uma frase para publicar seu Story de texto.");
      return;
    }

    let audioTrackPayload: CommunityStory["audioTrack"] | undefined;
    if (createAudioSource === "spotify" || createAudioSource === "youtube_music") {
      if (!createAudioUrl.trim()) {
        showNotice("error", `Cole o link do ${getAudioSourceLabel(createAudioSource)} ou escolha Sem link.`);
        return;
      }
      const parsed = parseAudioTrackLink(createAudioUrl, createAudioSource);
      if (!parsed) {
        showNotice("error", `Link inválido do ${getAudioSourceLabel(createAudioSource)}.`);
        return;
      }
      audioTrackPayload = {
        source: parsed.source,
        url: parsed.canonicalUrl,
        embedId: parsed.embedId,
        embedKind: parsed.embedKind,
        title: createAudioTitle.trim() || undefined,
        muteOriginalVideo: createMode === "video" ? !createKeepOriginalSound : false,
      };
    }

    const pollPayload =
      createStickerType === "poll" && createPollQuestion.trim()
        ? {
            question: createPollQuestion.trim(),
            options: [createPollOptA.trim() || "Sim", createPollOptB.trim() || "Não"],
          }
        : undefined;

    const questionPayload =
      createStickerType === "question" && createQuestionPrompt.trim()
        ? { prompt: createQuestionPrompt.trim() }
        : undefined;

    const countdownPayload =
      createStickerType === "countdown" && createCountdownTitle.trim() && createCountdownTarget
        ? {
            title: createCountdownTitle.trim(),
            targetIso: new Date(createCountdownTarget).toISOString(),
          }
        : undefined;

    setPublishing(true);
    try {
      const targetActor = createActorId || activeActorId || undefined;
      const res = await safeFetchJson<{ story: CommunityStory }>("/api/community/stories", {
        method: "POST",
        body: JSON.stringify({
          mediaType: createMode,
          mediaUrl: createMode === "text" ? undefined : createMediaUrl,
          textOverlay: createText.trim() || undefined,
          bgGradient: createMode === "text" ? createGradient : undefined,
          visualEffect: createVisualEffect !== "normal" ? createVisualEffect : undefined,
          stickerEmoji: createStickerEmoji || undefined,
          poll: pollPayload,
          questionBox: questionPayload,
          countdown: countdownPayload,
          audioTrack: audioTrackPayload,
          actAsUserId: targetActor,
        }),
      });
      const savedLocal: CommunityStory = {
        ...res.story,
        mediaUrl: createMode === "video" && createMediaUrl ? createMediaUrl : res.story.mediaUrl,
      };
      void savePersistedStory(savedLocal);
      void syncStoryToCloud(res.story).catch(() => undefined);
      setStories((prev) => [...prev.filter((s) => s.id !== res.story.id), res.story]);
      setCreateOpen(false);
      showNotice("ok", "Story Digital publicado com duração exata de 24 horas!");
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "Erro ao publicar Story.");
    } finally {
      setPublishing(false);
    }
  };

  const canManageActiveStory = Boolean(
    activeStory && (isCreator || (currentUserId && activeStory.authorId === currentUserId)),
  );
  const activeAudioEmbed = activeStory?.audioTrack
    ? getAudioEmbedUrl(activeStory.audioTrack, { autoplay: !paused && !muted, loop: true })
    : null;
  const profilesById = useMemo(
    () => new Map(profiles.map((p) => [p.userId, p])),
    [profiles],
  );

  return (
    <>
      {/* ==================== FAIXA DE STORIES DIGITAIS (24 HORAS) ==================== */}
      <div className="flex gap-3.5 overflow-x-auto rounded-3xl border border-[#dbe6f5] bg-white px-4 py-3.5 shadow-xs">
        <div className="flex w-[68px] shrink-0 flex-col items-center gap-1.5 text-center">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                if (myGroup) openGroupViewer(myGroup.authorId);
                else openCreateModal();
              }}
              aria-label={myGroup ? "Ver seu Story Digital" : "Criar Story Digital"}
              className={`cursor-pointer rounded-full p-[2.5px] transition-transform hover:scale-[1.03] ${
                myGroup
                  ? myGroup.hasUnviewed
                    ? "bg-gradient-to-tr from-[#0b3ba8] via-[#2563eb] to-[#06b6d4]"
                    : "bg-[#cbd5e1]"
                  : "bg-[#e2e8f0]"
              }`}
            >
              <div className="rounded-full bg-white p-[2px]">
                <StoryAvatar
                  name={myProfile?.name || "Você"}
                  avatarUrl={myProfile?.avatarUrl}
                />
              </div>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              title="Adicionar Story Digital (24h)"
              aria-label="Adicionar novo Story Digital"
              className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#0b3ba8] text-white shadow-xs hover:bg-[#092f87]"
            >
              <Plus className="h-3 w-3 stroke-[3]" />
            </button>
          </div>
          <span className="w-full truncate text-[11px] font-bold text-[#081120]">
            {myGroup ? "Seu Story" : "Criar Story"}
          </span>
        </div>

        {otherGroups.map((group) => (
          <button
            key={group.authorId}
            type="button"
            onClick={() => openGroupViewer(group.authorId)}
            className="flex w-[68px] shrink-0 cursor-pointer flex-col items-center gap-1.5 text-center"
          >
            <div
              className={`rounded-full p-[2.5px] transition-transform hover:scale-[1.03] ${
                group.hasUnviewed
                  ? "bg-gradient-to-tr from-[#0b3ba8] via-[#3b82f6] to-[#06b6d4]"
                  : "bg-[#cbd5e1]"
              }`}
            >
              <div className="rounded-full bg-white p-[2px]">
                <StoryAvatar name={group.authorName} avatarUrl={group.authorAvatar} />
              </div>
            </div>
            <span className="flex w-full items-center justify-center gap-0.5 truncate text-[11px] font-semibold text-[#334155]">
              <span className="truncate">{group.authorHandle}</span>
              {group.authorVerified && (
                <BadgeCheck className="h-3 w-3 shrink-0 text-[#0b3ba8]" />
              )}
            </span>
          </button>
        ))}

        {suggestedProfiles.map((prof) => (
          <button
            key={prof.userId}
            type="button"
            onClick={() => onOpenProfile(prof.userId)}
            className="flex w-[68px] shrink-0 cursor-pointer flex-col items-center gap-1.5 text-center opacity-80 hover:opacity-100"
          >
            <div className="rounded-full border border-dashed border-[#cbd5e1] p-[2.5px]">
              <div className="rounded-full bg-white p-[2px]">
                <StoryAvatar name={prof.name} avatarUrl={prof.avatarUrl} />
              </div>
            </div>
            <span className="w-full truncate text-[11px] font-medium text-[#64748b]">
              {prof.handle}
            </span>
          </button>
        ))}
      </div>

      {/* ==================== VISUALIZADOR FULLSCREEN 24H ==================== */}
      {viewerOpen && activeGroup && activeStory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Visualizador de Story Digital"
        >
          <button
            type="button"
            onClick={goPrevStory}
            disabled={activeGroupIdx === 0 && activeStoryIdx === 0}
            aria-label="Story anterior"
            className="hidden h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 disabled:opacity-25 sm:mr-4 sm:flex"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#081120] sm:h-[min(88dvh,780px)] sm:w-[420px] sm:rounded-3xl sm:border sm:border-white/15">
            {/* Barras de progresso */}
            <div className="absolute left-3 right-3 top-3 z-30 flex gap-1">
              {activeGroup.stories.map((st, idx) => {
                const widthPct =
                  idx < activeStoryIdx ? 100 : idx === activeStoryIdx ? progress : 0;
                return (
                  <div key={st.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
                    <div
                      className="h-full rounded-full bg-white transition-[width] duration-75"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Cabeçalho */}
            <div className="absolute left-3 right-3 top-6 z-30 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setViewerOpen(false);
                  onOpenProfile(activeGroup.authorId);
                }}
                className="flex min-w-0 cursor-pointer items-center gap-2 text-left"
              >
                <StoryAvatar
                  name={activeGroup.authorName}
                  avatarUrl={activeGroup.authorAvatar}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="flex items-center gap-1 truncate text-xs font-extrabold text-white drop-shadow-xs">
                    <span className="truncate">{activeGroup.authorHandle}</span>
                    {activeGroup.authorVerified && (
                      <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                    )}
                    <span className="font-medium text-white/75">
                      · {formatStoryTime(activeStory.createdAt)}
                    </span>
                  </p>
                  <p className="flex items-center gap-1 truncate text-[10px] font-semibold text-sky-200/90">
                    <Clock className="h-2.5 w-2.5 shrink-0" />
                    <span>{formatRemaining24h(activeStory.expiresAt)}</span>
                  </p>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1">
                {canManageActiveStory && (
                  <button
                    type="button"
                    onClick={() => {
                      setPaused(true);
                      setHighlightModalStory(activeStory);
                    }}
                    title="Salvar nos Destaques do Perfil"
                    aria-label="Salvar nos Destaques"
                    className="cursor-pointer rounded-full bg-black/45 p-1.5 text-sky-300 hover:bg-[#0b3ba8] hover:text-white"
                  >
                    <BookmarkPlus className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? "Retomar" : "Pausar"}
                  className="cursor-pointer rounded-full bg-black/45 p-1.5 text-white hover:bg-black/65"
                >
                  {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                </button>
                {(activeStory.mediaType === "video" || activeAudioEmbed) && (
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    aria-label={muted ? "Ativar som" : "Silenciar"}
                    className="cursor-pointer rounded-full bg-black/45 p-1.5 text-white hover:bg-black/65"
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                )}
                {canManageActiveStory && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activeStory.id)}
                    aria-label="Apagar Story"
                    className="cursor-pointer rounded-full bg-black/45 p-1.5 text-rose-300 hover:bg-rose-600 hover:text-white"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewerOpen(false)}
                  aria-label="Fechar Story"
                  className="cursor-pointer rounded-full bg-black/45 p-1.5 text-white hover:bg-black/65"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Mídia principal */}
            {(() => {
              const effPreset = getVisualEffectPreset(activeStory.visualEffect);
              const effStyle = getVisualEffectStyle(activeStory.visualEffect);
              return (
                <div className="relative flex flex-1 items-center justify-center overflow-hidden">
                  {activeStory.mediaType === "image" && activeStory.mediaUrl && (
                    <img
                      src={activeStory.mediaUrl}
                      alt={activeStory.textOverlay || activeGroup.authorName}
                      style={effStyle}
                      className="h-full w-full object-cover"
                    />
                  )}

                  {activeStory.mediaType === "video" && activeStory.mediaUrl && (
                    <video
                      ref={videoRef}
                      src={activeStory.mediaUrl}
                      playsInline
                      autoPlay
                      muted={muted || Boolean(activeStory.audioTrack?.muteOriginalVideo)}
                      onTimeUpdate={(e) => {
                        const v = e.currentTarget;
                        if (v.duration > 0) setProgress((v.currentTime / v.duration) * 100);
                      }}
                      onEnded={goNextStory}
                      style={effStyle}
                      className="h-full w-full object-cover"
                    />
                  )}

                  {activeStory.mediaType === "text" && (
                    <div
                      style={effStyle}
                      className={`relative flex h-full w-full items-center justify-center overflow-hidden px-8 text-center ${getGradientClass(
                        activeStory.bgGradient,
                      )}`}
                    >
                      <span className="pointer-events-none absolute -left-8 top-12 h-32 w-32 animate-pulse rounded-full bg-white/15 blur-2xl" />
                      <span className="pointer-events-none absolute -right-8 bottom-20 h-36 w-36 animate-pulse rounded-full bg-sky-300/20 blur-2xl" />
                      <p className="relative z-10 font-display text-2xl font-extrabold leading-snug text-white drop-shadow-md">
                        {activeStory.textOverlay}
                      </p>
                    </div>
                  )}

                  {effPreset.overlayClass && <div className={effPreset.overlayClass} />}

              {activeStory.stickerEmoji && (
                <div className="pointer-events-none absolute right-5 top-20 z-20 text-4xl drop-shadow-lg">
                  {activeStory.stickerEmoji}
                </div>
              )}

              {/* Stickers Interativos: Enquete / Perguntas / Contagem */}
              <div
                className="absolute inset-x-4 bottom-20 z-25 space-y-2.5"
                onClick={(e) => e.stopPropagation()}
              >
                {activeStory.poll && (() => {
                  const totalVotes = activeStory.poll.options.reduce(
                    (sum, opt) => sum + (opt.votes?.length || 0),
                    0,
                  );
                  return (
                    <div className="rounded-2xl border border-white/25 bg-black/65 p-3 text-white backdrop-blur-md">
                      <p className="flex items-center gap-1.5 text-xs font-extrabold">
                        <BarChart3 className="h-3.5 w-3.5 text-sky-400" />
                        {activeStory.poll.question}
                      </p>
                      <div className="mt-2 space-y-1.5">
                        {activeStory.poll.options.map((opt, idx) => {
                          const count = opt.votes?.length || 0;
                          const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                          const voted = Boolean(activeActorId && (opt.votes || []).includes(activeActorId));
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => void handleVoteStoryPoll(activeStory.id, opt.id, idx)}
                              className={`relative flex w-full cursor-pointer items-center justify-between overflow-hidden rounded-xl border px-3 py-1.5 text-xs font-bold ${
                                voted ? "border-sky-400 bg-sky-500/30" : "border-white/20 bg-white/10"
                              }`}
                            >
                              <span
                                className="absolute inset-y-0 left-0 bg-sky-500/30 transition-all"
                                style={{ width: `${pct}%` }}
                              />
                              <span className="relative z-10">{opt.text}</span>
                              <span className="relative z-10 font-mono-tech text-[11px]">{pct}%</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {activeStory.questionBox && (
                  <div className="rounded-2xl border border-white/25 bg-black/65 p-3 text-white backdrop-blur-md">
                    <p className="flex items-center gap-1.5 text-xs font-extrabold">
                      <HelpCircle className="h-3.5 w-3.5 text-sky-400" />
                      {activeStory.questionBox.prompt}
                    </p>
                    <div className="mt-2 flex gap-1.5">
                      <input
                        type="text"
                        value={questionReplyInput}
                        onFocus={() => setPaused(true)}
                        onChange={(e) => setQuestionReplyInput(e.target.value)}
                        placeholder="Responder pergunta..."
                        className="flex-1 rounded-xl border border-white/20 bg-white/15 px-3 py-1.5 text-xs text-white placeholder:text-white/60 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={sendingQuestionReply || !questionReplyInput.trim()}
                        onClick={() => void handleSendQuestionAnswer(activeStory.id)}
                        className="cursor-pointer rounded-xl bg-[#0b3ba8] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                      >
                        Enviar
                      </button>
                    </div>
                    {canManageActiveStory && activeStory.questionBox.answers.length > 0 && (
                      <div className="mt-2 max-h-24 space-y-1 overflow-y-auto border-t border-white/15 pt-1.5 text-[11px]">
                        {activeStory.questionBox.answers.map((ans) => (
                          <p key={ans.id} className="text-white/90">
                            <strong className="text-sky-300">{ans.userName}:</strong> {ans.text}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeStory.countdown && (
                  <div className="flex items-center justify-between rounded-2xl border border-white/25 bg-black/65 px-3.5 py-2.5 text-white backdrop-blur-md">
                    <span className="text-xs font-extrabold">{activeStory.countdown.title}</span>
                    <span className="font-mono-tech text-xs font-bold text-sky-300">
                      {formatCountdownTarget(activeStory.countdown.targetIso)}
                    </span>
                  </div>
                )}

                {activeStory.mediaType !== "text" && activeStory.textOverlay && (
                  <div className="pointer-events-none rounded-2xl bg-black/55 px-4 py-2 text-center backdrop-blur-xs">
                    <p className="text-sm font-semibold leading-snug text-white">
                      {activeStory.textOverlay}
                    </p>
                  </div>
                )}
              </div>

              {/* Áreas invisíveis voltar/avançar */}
              <button
                type="button"
                aria-label="Anterior"
                onClick={goPrevStory}
                className="absolute inset-y-20 left-0 z-10 w-[28%] cursor-pointer"
              />
              <button
                type="button"
                aria-label="Próximo"
                onClick={goNextStory}
                className="absolute inset-y-20 right-0 z-10 w-[72%] cursor-pointer"
              />

              <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/80 to-transparent" />
                </div>
              );
            })()}

            {activeAudioEmbed && activeStory.audioTrack && (
              <div className="z-30 flex items-center gap-2 border-t border-white/10 bg-[#081120] px-3 py-2">
                <iframe
                  key={`${activeStory.id}-${audioReloadKey}`}
                  src={activeAudioEmbed}
                  title={activeStory.audioTrack.title || "Áudio do Story"}
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  className="h-[62px] flex-1 rounded-xl border-0"
                />
                <button
                  type="button"
                  onClick={() => {
                    setMuted(false);
                    setAudioReloadKey((k) => k + 1);
                  }}
                  className="shrink-0 cursor-pointer rounded-xl bg-[#0b3ba8] px-2.5 py-2 text-[10px] font-bold text-white"
                >
                  Tocar
                </button>
              </div>
            )}

            {/* Barra inferior */}
            <div className="z-30 space-y-2 bg-black/75 px-4 py-3 backdrop-blur-xs">
              <div className="flex items-center justify-between gap-2">
                {canManageActiveStory ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPaused(true);
                      setViewersListOpen(true);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/25"
                  >
                    <Eye className="h-4 w-4 text-sky-300" />
                    <span>{activeStory.viewers?.length || 0} visualizações</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setViewerOpen(false);
                      onOpenDigiChat(activeGroup.authorId);
                    }}
                    className="inline-flex flex-1 cursor-pointer items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Responder no DigiChat...
                  </button>
                )}

                <div className="flex items-center gap-1">
                  {QUICK_REACTIONS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => void handleReactStory(activeStory.id, em)}
                      className="cursor-pointer rounded-full bg-white/10 px-2 py-1.5 text-xs hover:bg-white/25"
                    >
                      {em}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => void handleToggleStoryLike(activeStory.id)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                      activeActorId && (activeStory.likes || []).includes(activeActorId)
                        ? "bg-rose-600 text-white"
                        : "bg-white/15 text-white hover:bg-white/25"
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        activeActorId && (activeStory.likes || []).includes(activeActorId)
                          ? "fill-current"
                          : ""
                      }`}
                    />
                    <span>{activeStory.likes?.length || 0}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Modal Visualizadores */}
            {viewersListOpen && (
              <div className="absolute inset-0 z-40 flex items-end bg-black/75 sm:items-center sm:p-4">
                <div className="max-h-[75dvh] w-full space-y-3 overflow-y-auto rounded-t-3xl bg-white p-5 text-[#081120] sm:rounded-3xl">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-sm font-extrabold">
                      Quem assistiu ({activeStory.viewers.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setViewersListOpen(false);
                        setPaused(false);
                      }}
                      className="cursor-pointer rounded-lg p-1 text-[#52627a] hover:bg-[#f4f8fd]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {activeStory.viewers.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#64748b]">
                      Ainda nenhuma visualização registrada.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {activeStory.viewers.map((vid) => {
                        const prof = profilesById.get(vid);
                        const reactionEmoji = activeStory.reactions?.[vid];
                        return (
                          <button
                            key={vid}
                            type="button"
                            onClick={() => {
                              setViewersListOpen(false);
                              setViewerOpen(false);
                              onOpenProfile(vid);
                            }}
                            className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#e4ebf5] px-3 py-2 text-left hover:bg-[#f8fbff]"
                          >
                            <div className="flex items-center gap-2.5">
                              <StoryAvatar
                                name={prof?.name || "Membro"}
                                avatarUrl={prof?.avatarUrl}
                                size="sm"
                              />
                              <div>
                                <p className="text-xs font-extrabold text-[#081120]">
                                  {prof?.name || "Membro da Comunidade Digital"}
                                </p>
                                <p className="text-[11px] text-[#64748b]">
                                  @{prof?.handle || vid.slice(-6)}
                                </p>
                              </div>
                            </div>
                            {reactionEmoji && <span className="text-base">{reactionEmoji}</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Modal Salvar nos Destaques */}
            {highlightModalStory && (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
                <form
                  onSubmit={(e) => void handleSaveToHighlight(e)}
                  className="w-full max-w-xs space-y-3 rounded-3xl bg-white p-5 text-[#081120]"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-sm font-extrabold">Salvar nos Destaques</h4>
                    <button
                      type="button"
                      onClick={() => {
                        setHighlightModalStory(null);
                        setPaused(false);
                      }}
                      className="cursor-pointer rounded-lg p-1 text-[#52627a]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-[11px] text-[#52627a]">
                    Os Destaques ficam permanentes no seu perfil mesmo após as 24 horas do Story.
                  </p>
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={highlightTitleInput}
                    onChange={(e) => setHighlightTitleInput(e.target.value)}
                    placeholder="Ex.: Portfólio, Dicas IA, Bastidores..."
                    className="w-full rounded-xl border border-[#dbe6f5] bg-[#f8fafc] px-3 py-2 text-xs font-semibold focus:border-[#0b3ba8] focus:outline-none"
                  />
                  {myProfile?.highlights && myProfile.highlights.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold uppercase text-[#64748b]">
                        Ou adicionar a um Destaque existente:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {myProfile.highlights.map((hl) => (
                          <button
                            key={hl.id}
                            type="button"
                            disabled={savingHighlight}
                            onClick={(e) => void handleSaveToHighlight(e, hl.id)}
                            className="cursor-pointer rounded-lg border border-[#dbe6f5] bg-[#f4f8fd] px-2.5 py-1 text-[11px] font-bold text-[#0b3ba8] hover:bg-[#dfeefd]"
                          >
                            {hl.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={savingHighlight || !highlightTitleInput.trim()}
                    className="w-full cursor-pointer rounded-xl bg-[#0b3ba8] py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
                  >
                    {savingHighlight ? "Salvando..." : "Criar Destaque Permanente"}
                  </button>
                </form>
              </div>
            )}

            {/* Confirmação de exclusão */}
            {confirmDeleteId && (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-5">
                <div className="w-full max-w-xs space-y-3 rounded-3xl bg-white p-5 text-center text-[#081120]">
                  <p className="font-display text-base font-extrabold">Apagar Story Digital?</p>
                  <p className="text-xs text-[#52627a]">
                    Esse Story será removido para todos imediatamente.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="flex-1 cursor-pointer rounded-xl border border-[#dbe6f5] py-2 text-xs font-bold text-[#334155]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteStory(confirmDeleteId)}
                      className="flex-1 cursor-pointer rounded-xl bg-rose-600 py-2 text-xs font-bold text-white"
                    >
                      Apagar
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={goNextStory}
            aria-label="Próximo Story"
            className="hidden h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 sm:ml-4 sm:flex"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* ==================== MODAL CRIAR STORY DIGITAL (24H) ==================== */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Criar Story Digital"
        >
          <form
            onSubmit={handlePublishStory}
            className="max-h-[92dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl bg-white p-5 text-[#081120] shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-extrabold">Criar Story Digital</h3>
                <p className="text-[11px] font-semibold text-[#52627a]">
                  Ativo exatamente por 24 horas na Comunidade Digital e salvável nos Destaques.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="cursor-pointer rounded-xl p-2 text-[#52627a] hover:bg-[#f4f8fd]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {availablePublishProfiles.length > 1 && (
              <div className="rounded-2xl border border-[#dbe6f5] bg-[#f8fafc] p-3">
                <p className="text-[11px] font-bold text-[#334155]">Publicar Story como:</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {availablePublishProfiles.map((prof) => {
                    const selected = (createActorId || activeActorId) === prof.userId;
                    return (
                      <button
                        key={prof.userId}
                        type="button"
                        onClick={() => setCreateActorId(prof.userId)}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                          selected
                            ? "border-[#0b3ba8] bg-[#0b3ba8] text-white"
                            : "border-[#dbe6f5] bg-white text-[#334155]"
                        }`}
                      >
                        <StoryAvatar name={prof.name} avatarUrl={prof.avatarUrl} size="sm" />
                        <span>@{prof.handle}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "image", label: "Foto", icon: ImageIcon },
                  { id: "video", label: "Vídeo (Som)", icon: Video },
                  { id: "text", label: "Texto", icon: Type },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = createMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setCreateMode(opt.id);
                      setCreateMediaUrl(undefined);
                    }}
                    className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-xs font-bold ${
                      active
                        ? "border-[#0b3ba8] bg-[#dfeefd] text-[#0b3ba8]"
                        : "border-[#dbe6f5] bg-white text-[#52627a]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {(() => {
              const effPreset = getVisualEffectPreset(createVisualEffect);
              const effStyle = getVisualEffectStyle(createVisualEffect);
              return (
                <div className="flex justify-center">
                  <div
                    className={`relative flex aspect-[9/16] max-h-[250px] w-[145px] items-center justify-center overflow-hidden rounded-2xl border border-[#dbe6f5] ${
                      createMode === "text" ? getGradientClass(createGradient) : "bg-[#081120]"
                    }`}
                  >
                    {createMode === "image" && createMediaUrl && (
                      <img src={createMediaUrl} alt="Prévia" style={effStyle} className="h-full w-full object-cover" />
                    )}
                    {createMode === "video" && createMediaUrl && (
                      <video src={createMediaUrl} controls playsInline style={effStyle} className="h-full w-full object-cover" />
                    )}
                    {createMode === "text" && (
                      <p style={effStyle} className="relative z-10 px-3 text-center font-display text-sm font-extrabold text-white">
                        {createText || "Seu Story de texto..."}
                      </p>
                    )}
                    {effPreset.overlayClass && <div className={effPreset.overlayClass} />}
                    {createStickerEmoji && (
                      <span className="absolute right-2 top-2 z-10 text-2xl">{createStickerEmoji}</span>
                    )}
                    {createMode !== "text" && !createMediaUrl && (
                      <p className="px-3 text-center text-[11px] font-semibold text-white/70">
                        Envie uma {createMode === "image" ? "foto" : "mídia em vídeo"} abaixo
                      </p>
                    )}
                    {createMode !== "text" && createText && (
                      <div className="absolute bottom-2 left-2 right-2 z-10 rounded-lg bg-black/55 px-2 py-1 text-center text-[10px] font-semibold text-white">
                        {createText}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {createMode === "image" && (
              <div>
                <input
                  ref={imgInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handlePickImage(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => imgInputRef.current?.click()}
                  className="w-full cursor-pointer rounded-2xl border border-dashed border-[#0b3ba8] bg-[#eef5ff] py-3 text-xs font-bold text-[#0b3ba8] hover:bg-[#dfeefd]"
                >
                  {createMediaUrl ? "Trocar foto do Story" : "Escolher foto da galeria"}
                </button>
              </div>
            )}

            {createMode === "video" && (
              <div className="space-y-2">
                <input
                  ref={vidInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={handlePickVideo}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => vidInputRef.current?.click()}
                  className="w-full cursor-pointer rounded-2xl border border-dashed border-[#0b3ba8] bg-[#eef5ff] py-3 text-xs font-bold text-[#0b3ba8] hover:bg-[#dfeefd]"
                >
                  {createMediaUrl ? "Trocar vídeo do Story" : "Escolher vídeo curto (até 18 MB)"}
                </button>
                <label className="flex items-center gap-2 text-xs font-semibold text-[#334155]">
                  <input
                    type="checkbox"
                    checked={createKeepOriginalSound}
                    onChange={(e) => setCreateKeepOriginalSound(e.target.checked)}
                  />
                  Manter som original do vídeo
                </label>
              </div>
            )}

            {createMode === "text" && (
              <div className="flex flex-wrap gap-2">
                {STORY_GRADIENTS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setCreateGradient(g.id)}
                    className={`h-8 w-8 cursor-pointer rounded-full ${g.className} ${
                      createGradient === g.id ? "ring-2 ring-[#0b3ba8] ring-offset-2" : ""
                    }`}
                    title={g.label}
                  />
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-[#334155]">Efeitos & Filtros Visuais</p>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {COMMUNITY_VISUAL_EFFECTS.map((ef) => (
                  <button
                    key={ef.id}
                    type="button"
                    onClick={() => setCreateVisualEffect(ef.id)}
                    className={`shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors ${
                      createVisualEffect === ef.id
                        ? "bg-[#0b3ba8] text-white"
                        : "border border-[#dbe6f5] bg-white text-[#52627a] hover:bg-[#f4f8fd]"
                    }`}
                  >
                    {ef.label}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={2}
              value={createText}
              onChange={(e) => setCreateText(e.target.value)}
              placeholder={
                createMode === "text"
                  ? "Escreva a mensagem do seu Story Digital..."
                  : "Legenda sobre o Story (opcional)..."
              }
              className="w-full rounded-2xl border border-[#dbe6f5] bg-[#f8fafc] px-3.5 py-2.5 text-sm focus:border-[#0b3ba8] focus:outline-none"
            />

            {/* Figurinhas e Stickers Interativos */}
            <div className="space-y-2.5 rounded-2xl border border-[#dbe6f5] bg-[#f8fafc] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#334155]">
                  <Sparkles className="h-3.5 w-3.5 text-[#0b3ba8]" />
                  Figurinha e Adesivo Interativo
                </p>
                <div className="flex gap-1">
                  {QUICK_STICKERS.map((em) => (
                    <button
                      key={em || "none"}
                      type="button"
                      onClick={() => setCreateStickerEmoji(em)}
                      className={`cursor-pointer rounded-lg px-2 py-1 text-xs font-bold ${
                        createStickerEmoji === em
                          ? "bg-[#0b3ba8] text-white"
                          : "border border-[#dbe6f5] bg-white text-[#52627a]"
                      }`}
                    >
                      {em || "Sem"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: "none", label: "Padrão" },
                    { id: "poll", label: "Enquete" },
                    { id: "question", label: "Perguntas" },
                    { id: "countdown", label: "Contagem" },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setCreateStickerType(st.id)}
                    className={`cursor-pointer rounded-xl px-2 py-1.5 text-[11px] font-bold ${
                      createStickerType === st.id
                        ? "bg-[#0b3ba8] text-white"
                        : "border border-[#dbe6f5] bg-white text-[#52627a]"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {createStickerType === "poll" && (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={createPollQuestion}
                    onChange={(e) => setCreatePollQuestion(e.target.value)}
                    placeholder="Pergunta da enquete..."
                    className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={createPollOptA}
                      onChange={(e) => setCreatePollOptA(e.target.value)}
                      placeholder="Opção 1"
                      className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={createPollOptB}
                      onChange={(e) => setCreatePollOptB(e.target.value)}
                      placeholder="Opção 2"
                      className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
              )}

              {createStickerType === "question" && (
                <input
                  type="text"
                  value={createQuestionPrompt}
                  onChange={(e) => setCreateQuestionPrompt(e.target.value)}
                  placeholder="Título da caixa (ex.: Me faça uma pergunta!)"
                  className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-xs"
                />
              )}

              {createStickerType === "countdown" && (
                <div className="grid gap-1.5 sm:grid-cols-2">
                  <input
                    type="text"
                    value={createCountdownTitle}
                    onChange={(e) => setCreateCountdownTitle(e.target.value)}
                    placeholder="Título (ex.: Lançamento)"
                    className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="datetime-local"
                    value={createCountdownTarget}
                    onChange={(e) => setCreateCountdownTarget(e.target.value)}
                    className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              )}
            </div>

            {/* Música opcional */}
            <div className="space-y-2 rounded-2xl border border-[#dbe6f5] bg-[#f8fafc] p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#334155]">
                <Music2 className="h-3.5 w-3.5 text-[#0b3ba8]" />
                Música no Story (opcional)
              </p>
              <div className="flex gap-1.5">
                {(["original", "spotify", "youtube_music"] as const).map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setCreateAudioSource(src)}
                    className={`cursor-pointer rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${
                      createAudioSource === src
                        ? "bg-[#0b3ba8] text-white"
                        : "border border-[#dbe6f5] bg-white text-[#52627a]"
                    }`}
                  >
                    {src === "original" ? "Sem link" : getAudioSourceLabel(src)}
                  </button>
                ))}
              </div>
              {createAudioSource !== "original" && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="url"
                    value={createAudioUrl}
                    onChange={(e) => setCreateAudioUrl(e.target.value)}
                    placeholder={`Link do ${getAudioSourceLabel(createAudioSource)}`}
                    className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={createAudioTitle}
                    onChange={(e) => setCreateAudioTitle(e.target.value)}
                    placeholder="Nome da música (opcional)"
                    className="rounded-xl border border-[#dbe6f5] bg-white px-3 py-2 text-xs"
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={publishing}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#0b3ba8] py-3 text-xs font-extrabold uppercase tracking-wide text-white hover:bg-[#092f87] disabled:opacity-60"
            >
              {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {publishing ? "Publicando Story..." : "Publicar Story (24h)"}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
