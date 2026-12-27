import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import type {
  CommunityAudioSource,
  CommunityPost,
  CommunityProfile,
  CommunityStory,
  StoryHighlight,
  SubscriptionPlanTier,
} from "../types/studio";
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseAdminUser,
  OperationType,
} from "./firebase";

const ID_CLEAN_RE = /[^a-zA-Z0-9_-]/g;

function sanitizeDocId(raw: string, fallbackPrefix: string): string {
  const cleaned = (raw || "").replace(ID_CLEAN_RE, "-").slice(0, 120);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function sanitizeHandle(raw: string, fallback: string): string {
  const cleaned = (raw || "")
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 40);
  return cleaned.length >= 2 ? cleaned : fallback;
}

function sanitizeHex(raw?: string): string {
  const val = (raw || "#0b3ba8").trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(val) ? val : "#0b3ba8";
}

function sanitizeMediaString(raw: string | undefined, maxLen: number): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.length <= maxLen) return trimmed;
  return undefined;
}

function sanitizeVideoUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("data:")) return undefined;
  if (/^(https?:\/\/|\/api\/media\/).+$/i.test(trimmed) && trimmed.length <= 500) {
    return trimmed;
  }
  return undefined;
}

function sanitizePlan(raw?: string): SubscriptionPlanTier {
  if (raw === "plus" || raw === "premium" || raw === "digital_pro") return raw;
  return "gratuito";
}

function sanitizeTheme(raw?: string): "classic" | "ocean" | "dark_pro" | "sunset" {
  if (raw === "ocean" || raw === "dark_pro" || raw === "sunset") return raw;
  return "classic";
}

function sanitizeAllowMessages(raw?: string): "everyone" | "followers" | "nobody" {
  if (raw === "followers" || raw === "nobody") return raw;
  return "everyone";
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === "string" && !Number.isNaN(Date.parse(val))) {
    return val;
  }
  return new Date().toISOString();
}

export async function syncPrivateUserInfo(email?: string | null, whatsappNumber?: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const safeEmail = (email || user.email || "").trim().slice(0, 160);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(safeEmail)) return;
  const path = `users/${user.uid}/private/info`;
  const ref = doc(db, "users", user.uid, "private", "info");
  try {
    const existing = await getDoc(ref);
    const payload: Record<string, unknown> = {
      email: safeEmail,
      updatedAt: serverTimestamp(),
    };
    if (whatsappNumber !== undefined) {
      payload.whatsappNumber = whatsappNumber.trim().slice(0, 32);
    }
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncProfileToCloud(profile: CommunityProfile): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const admin = isFirebaseAdminUser(user);
  const profileId = sanitizeDocId(profile.userId, "prof");
  if (profileId === "official-ia-digital" && !admin) return;
  const path = `communityProfiles/${profileId}`;
  const ref = doc(db, "communityProfiles", profileId);

  try {
    const snap = await getDoc(ref);
    const baseFields: Record<string, unknown> = {
      name: (profile.name || "Criador").trim().slice(0, 80).padEnd(2, " "),
      handle: sanitizeHandle(profile.handle, "criador"),
      bio: (profile.bio || "").trim().slice(0, 400),
      roleTag: (profile.roleTag || "").trim().slice(0, 60),
      websiteUrl: (profile.websiteUrl || "").trim().slice(0, 240),
      location: (profile.location || "").trim().slice(0, 80),
      pinnedNote: (profile.pinnedNote || "").trim().slice(0, 220),
      coverHex: sanitizeHex(profile.coverHex),
      instagramHandle: (profile.instagramHandle || "").trim().slice(0, 60),
      youtubeUrl: (profile.youtubeUrl || "").trim().slice(0, 240),
      skills: (profile.skills || [])
        .map((s) => String(s).trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 6),
      profileTheme: sanitizeTheme(profile.profileTheme),
      isPrivate: Boolean(profile.privacy?.isPrivate),
      allowMessagesFrom: sanitizeAllowMessages(profile.privacy?.allowMessagesFrom),
      allowComments: profile.privacy?.allowComments !== false,
      showActiveStatus: profile.privacy?.showActiveStatus !== false,
      updatedAt: serverTimestamp(),
    };

    const safeAvatar = sanitizeMediaString(profile.avatarUrl, 220_000);
    if (safeAvatar !== undefined) baseFields.avatarUrl = safeAvatar;
    else baseFields.avatarUrl = "";

    const safeCover = sanitizeMediaString(profile.coverImageUrl, 300_000);
    if (safeCover !== undefined) baseFields.coverImageUrl = safeCover;
    else baseFields.coverImageUrl = "";

    if (snap.exists()) {
      const existingData = snap.data();
      if (existingData.ownerUid !== user.uid && !admin) return;
      if (!existingData.profileId || !existingData.userId || !existingData.createdAt) return;
      if (admin) {
        baseFields.verified = Boolean(profile.verified);
        baseFields.plan = sanitizePlan(profile.plan);
      }
      await updateDoc(ref, baseFields);
    } else {
      await setDoc(ref, {
        ...baseFields,
        profileId,
        ownerUid: user.uid,
        userId: profileId,
        verified: admin ? Boolean(profile.verified) : false,
        plan: admin ? sanitizePlan(profile.plan) : "gratuito",
        followersCount: 0,
        followingCount: 0,
        createdAt: serverTimestamp(),
      });
    }

    if (profile.whatsappNumber !== undefined && user.uid) {
      await syncPrivateUserInfo(user.email, profile.whatsappNumber).catch(() => undefined);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setCloudProfileVerified(
  profileUserId: string,
  verified: boolean,
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isFirebaseAdminUser(user)) return;
  const profileId = sanitizeDocId(profileUserId, "prof");
  const path = `communityProfiles/${profileId}`;
  try {
    const ref = doc(db, "communityProfiles", profileId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      verified,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchCloudProfiles(): Promise<CommunityProfile[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const path = "communityProfiles";
  try {
    const q = query(
      collection(db, path),
      where("isPrivate", "==", false),
      limit(100),
    );
    const snap = await getDocs(q);
    const results: CommunityProfile[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      results.push({
        userId: String(d.userId || docSnap.id),
        name: String(d.name || "Criador"),
        handle: String(d.handle || "criador"),
        bio: String(d.bio || ""),
        roleTag: d.roleTag ? String(d.roleTag) : undefined,
        websiteUrl: d.websiteUrl ? String(d.websiteUrl) : undefined,
        location: d.location ? String(d.location) : undefined,
        pinnedNote: d.pinnedNote ? String(d.pinnedNote) : undefined,
        avatarUrl: d.avatarUrl ? String(d.avatarUrl) : undefined,
        coverImageUrl: d.coverImageUrl ? String(d.coverImageUrl) : undefined,
        coverHex: sanitizeHex(String(d.coverHex || "#0b3ba8")),
        instagramHandle: d.instagramHandle ? String(d.instagramHandle) : undefined,
        youtubeUrl: d.youtubeUrl ? String(d.youtubeUrl) : undefined,
        skills: Array.isArray(d.skills) ? d.skills.map(String).slice(0, 6) : [],
        profileTheme: sanitizeTheme(String(d.profileTheme || "classic")),
        verified: Boolean(d.verified),
        plan: sanitizePlan(String(d.plan || "gratuito")),
        followers: [],
        following: [],
        privacy: {
          isPrivate: Boolean(d.isPrivate),
          allowMessagesFrom: sanitizeAllowMessages(String(d.allowMessagesFrom || "everyone")),
          allowComments: d.allowComments !== false,
          showActiveStatus: d.showActiveStatus !== false,
        },
        createdAt: tsToIso(d.createdAt),
        updatedAt: tsToIso(d.updatedAt),
      });
    });
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncPostToCloud(post: CommunityPost): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const admin = isFirebaseAdminUser(user);
  const postId = sanitizeDocId(post.id, "post");
  const path = `communityPosts/${postId}`;
  const ref = doc(db, "communityPosts", postId);

  try {
    const snap = await getDoc(ref);
    const authorId = sanitizeDocId(post.authorId, "usr");
    const safeVideoUrl = sanitizeVideoUrl(post.videoUrl);
    const safePreview = sanitizeMediaString(post.previewImage, 300_000);
    const safeAuthorAvatar = sanitizeMediaString(post.authorAvatar, 220_000);
    const audioSource: CommunityAudioSource =
      post.audioTrack?.source === "spotify" || post.audioTrack?.source === "youtube_music"
        ? post.audioTrack.source
        : "original";

    const editableFields: Record<string, unknown> = {
      authorName: (post.authorName || "Criador").trim().slice(0, 80).padEnd(2, " "),
      authorHandle: (post.authorHandle || "").trim().slice(0, 40),
      authorAvatar: safeAuthorAvatar || "",
      title: (post.title || "Sem título").trim().slice(0, 120),
      description: (post.description || "Sem legenda").trim().slice(0, 800),
      category: (post.category || "Imagens").trim().slice(0, 40),
      kind: (post.kind || "image").trim().slice(0, 30),
      audioSource,
      audioUrl: (post.audioTrack?.url || "").trim().slice(0, 400),
      audioEmbedId: (post.audioTrack?.embedId || "").trim().slice(0, 120),
      audioTitle: (post.audioTrack?.title || "").trim().slice(0, 120),
      audioArtist: (post.audioTrack?.artist || "").trim().slice(0, 120),
      muteOriginalVideo: Boolean(post.audioTrack?.muteOriginalVideo),
      location: (post.location || "").trim().slice(0, 60),
      tags: (post.tags || [])
        .map((t) => String(t).replace(/^#/, "").trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 6),
      previewImage: safePreview || "",
      visualEffect: (post.visualEffect || "original").trim().slice(0, 40),
      isPublic: true,
      updatedAt: serverTimestamp(),
    };

    if (post.audioTrack?.embedKind) {
      editableFields.audioEmbedKind = post.audioTrack.embedKind;
    }
    if (safeVideoUrl) {
      editableFields.videoUrl = safeVideoUrl;
    }

    if (snap.exists()) {
      const existingData = snap.data();
      if (existingData.ownerUid !== user.uid && !admin) return;
      if (admin) {
        editableFields.featured = Boolean(post.featured);
      }
      await updateDoc(ref, editableFields);
    } else {
      await setDoc(ref, {
        ...editableFields,
        postId,
        ownerUid: user.uid,
        authorId,
        mediaType: post.mediaType === "video" ? "video" : "image",
        featured: admin ? Boolean(post.featured) : false,
        likesCount: 0,
        commentsCount: 0,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePostFromCloud(postIdRaw: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const postId = sanitizeDocId(postIdRaw, "post");
  const path = `communityPosts/${postId}`;
  try {
    await deleteDoc(doc(db, "communityPosts", postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCloudPosts(): Promise<CommunityPost[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const path = "communityPosts";
  try {
    const q = query(
      collection(db, path),
      where("isPublic", "==", true),
      limit(100),
    );
    const snap = await getDocs(q);
    const results: CommunityPost[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const audioSource: CommunityAudioSource =
        d.audioSource === "spotify" || d.audioSource === "youtube_music"
          ? d.audioSource
          : "original";
      const hasAudio =
        audioSource !== "original" || Boolean(d.audioTitle) || Boolean(d.audioArtist);
      results.push({
        id: String(d.postId || docSnap.id),
        authorId: String(d.authorId || ""),
        authorName: String(d.authorName || "Criador"),
        authorHandle: d.authorHandle ? String(d.authorHandle) : undefined,
        authorAvatar: d.authorAvatar ? String(d.authorAvatar) : undefined,
        title: String(d.title || ""),
        description: String(d.description || ""),
        category: String(d.category || "Imagens"),
        kind: String(d.kind || "image"),
        mediaType: d.mediaType === "video" ? "video" : "image",
        videoUrl: d.videoUrl ? String(d.videoUrl) : undefined,
        audioTrack: hasAudio
          ? {
              source: audioSource,
              url: d.audioUrl ? String(d.audioUrl) : undefined,
              embedId: d.audioEmbedId ? String(d.audioEmbedId) : undefined,
              embedKind: d.audioEmbedKind || undefined,
              title: d.audioTitle ? String(d.audioTitle) : undefined,
              artist: d.audioArtist ? String(d.audioArtist) : undefined,
              muteOriginalVideo: Boolean(d.muteOriginalVideo),
            }
          : undefined,
        location: d.location ? String(d.location) : undefined,
        tags: Array.isArray(d.tags) ? d.tags.map(String).slice(0, 6) : [],
        previewImage: d.previewImage ? String(d.previewImage) : undefined,
        visualEffect: d.visualEffect ? String(d.visualEffect) : undefined,
        featured: Boolean(d.featured),
        likes: [],
        comments: [],
        reports: 0,
        createdAt: tsToIso(d.createdAt),
        updatedAt: tsToIso(d.updatedAt),
      });
    });
    return results.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleCloudLikeAtomic(postIdRaw: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const postId = sanitizeDocId(postIdRaw, "post");
  const path = `communityPosts/${postId}/likes/${user.uid}`;
  try {
    const postRef = doc(db, "communityPosts", postId);
    const likeRef = doc(db, "communityPosts", postId, "likes", user.uid);
    const [postSnap, likeSnap] = await Promise.all([getDoc(postRef), getDoc(likeRef)]);
    if (!postSnap.exists()) return;
    const currentLikes = Math.max(0, Number(postSnap.data().likesCount || 0));
    const batch = writeBatch(db);
    if (likeSnap.exists()) {
      batch.delete(likeRef);
      batch.update(postRef, {
        likesCount: Math.max(0, currentLikes - 1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(likeRef, {
        ownerUid: user.uid,
        postId,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        likesCount: currentLikes + 1,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncStoryToCloud(story: CommunityStory): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const expiresMs = Date.parse(story.expiresAt);
  if (Number.isNaN(expiresMs) || expiresMs <= Date.now()) return;
  const authorId = sanitizeDocId(story.authorId, "usr");
  if (authorId === "official-ia-digital" && !isFirebaseAdminUser(user)) return;

  const storyId = sanitizeDocId(story.id, "story");
  const path = `communityStories/${storyId}`;
  const ref = doc(db, "communityStories", storyId);

  try {
    const snap = await getDoc(ref);
    const safeMediaUrl = sanitizeMediaString(story.mediaUrl, 300_000);
    const safeAuthorAvatar = sanitizeMediaString(story.authorAvatar, 220_000);
    const audioSource: CommunityAudioSource =
      story.audioTrack?.source === "spotify" || story.audioTrack?.source === "youtube_music"
        ? story.audioTrack.source
        : "original";

    const editable: Record<string, unknown> = {
      authorName: (story.authorName || "Criador").trim().slice(0, 80).padEnd(2, " "),
      authorHandle: (story.authorHandle || "").trim().slice(0, 40),
      authorAvatar: safeAuthorAvatar || "",
      textOverlay: (story.textOverlay || "").trim().slice(0, 280),
      stickerEmoji: (story.stickerEmoji || "").trim().slice(0, 24),
      visualEffect: (story.visualEffect || "normal").trim().slice(0, 40),
      isPublic: true,
      updatedAt: serverTimestamp(),
    };

    if (snap.exists()) {
      const existingData = snap.data();
      if (existingData.ownerUid !== user.uid && !isFirebaseAdminUser(user)) return;
      await updateDoc(ref, editable);
    } else {
      const durationSec = Math.min(60, Math.max(3, Math.round(Number(story.durationSec) || 5)));
      const remainingMs = Math.min(24 * 3600 * 1000, Math.max(60_000, expiresMs - Date.now()));
      const nowPlus24h = Timestamp.fromMillis(Date.now() + remainingMs);
      const docPayload: Record<string, unknown> = {
        ...editable,
        storyId,
        ownerUid: user.uid,
        authorId,
        authorVerified: Boolean(story.authorVerified),
        mediaType:
          story.mediaType === "video" || story.mediaType === "text" ? story.mediaType : "image",
        mediaUrl: safeMediaUrl || "",
        bgGradient: (story.bgGradient || "cobalt").trim().slice(0, 60),
        audioSource,
        audioUrl: (story.audioTrack?.url || "").trim().slice(0, 400),
        audioEmbedId: (story.audioTrack?.embedId || "").trim().slice(0, 120),
        audioTitle: (story.audioTrack?.title || "").trim().slice(0, 120),
        muteOriginalVideo: Boolean(story.audioTrack?.muteOriginalVideo),
        durationSec,
        likesCount: 0,
        viewsCount: 0,
        createdAt: serverTimestamp(),
        expiresAt: nowPlus24h,
      };
      if (story.audioTrack?.embedKind) {
        docPayload.audioEmbedKind = story.audioTrack.embedKind;
      }
      if (story.poll?.question && story.poll.options?.length >= 2) {
        docPayload.pollQuestion = story.poll.question.trim().slice(0, 140);
        docPayload.pollOptA = (story.poll.options[0]?.text || "Sim").trim().slice(0, 60);
        docPayload.pollOptB = (story.poll.options[1]?.text || "Não").trim().slice(0, 60);
        docPayload.pollVotesA = story.poll.options[0]?.votes?.length || 0;
        docPayload.pollVotesB = story.poll.options[1]?.votes?.length || 0;
      }
      if (story.questionBox?.prompt) {
        docPayload.questionPrompt = story.questionBox.prompt.trim().slice(0, 140);
      }
      if (story.countdown?.title && story.countdown?.targetIso) {
        docPayload.countdownTitle = story.countdown.title.trim().slice(0, 80);
        docPayload.countdownTargetIso = story.countdown.targetIso.trim().slice(0, 60);
      }
      await setDoc(ref, docPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCloudStories(): Promise<CommunityStory[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const path = "communityStories";
  try {
    const q = query(
      collection(db, path),
      where("isPublic", "==", true),
      limit(120),
    );
    const snap = await getDocs(q);
    const nowMs = Date.now();
    const results: CommunityStory[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const expiresAt = tsToIso(d.expiresAt);
      if (Date.parse(expiresAt) <= nowMs) return;
      const audioSource: CommunityAudioSource =
        d.audioSource === "spotify" || d.audioSource === "youtube_music"
          ? d.audioSource
          : "original";
      const hasAudio =
        audioSource !== "original" || Boolean(d.audioTitle) || Boolean(d.audioUrl);

      results.push({
        id: String(d.storyId || docSnap.id),
        authorId: String(d.authorId || ""),
        authorName: String(d.authorName || "Criador"),
        authorHandle: String(d.authorHandle || "criador"),
        authorAvatar: d.authorAvatar ? String(d.authorAvatar) : undefined,
        authorVerified: Boolean(d.authorVerified),
        mediaType:
          d.mediaType === "video" || d.mediaType === "text" ? d.mediaType : "image",
        mediaUrl: d.mediaUrl ? String(d.mediaUrl) : undefined,
        textOverlay: d.textOverlay ? String(d.textOverlay) : undefined,
        bgGradient: d.bgGradient ? String(d.bgGradient) : undefined,
        visualEffect: d.visualEffect ? String(d.visualEffect) : undefined,
        audioTrack: hasAudio
          ? {
              source: audioSource,
              url: d.audioUrl ? String(d.audioUrl) : undefined,
              embedId: d.audioEmbedId ? String(d.audioEmbedId) : undefined,
              embedKind: d.audioEmbedKind || undefined,
              title: d.audioTitle ? String(d.audioTitle) : undefined,
              muteOriginalVideo: Boolean(d.muteOriginalVideo),
            }
          : undefined,
        durationSec: Number(d.durationSec) || 5,
        stickerEmoji: d.stickerEmoji ? String(d.stickerEmoji) : undefined,
        poll: d.pollQuestion
          ? {
              question: String(d.pollQuestion),
              options: [
                {
                  id: "a",
                  text: String(d.pollOptA || "Sim"),
                  votes: Array.from({ length: Number(d.pollVotesA) || 0 }, (_, idx) => `v-${idx}`),
                },
                {
                  id: "b",
                  text: String(d.pollOptB || "Não"),
                  votes: Array.from({ length: Number(d.pollVotesB) || 0 }, (_, idx) => `v-${idx}`),
                },
              ],
            }
          : undefined,
        questionBox: d.questionPrompt
          ? { prompt: String(d.questionPrompt), answers: [] }
          : undefined,
        countdown: d.countdownTitle && d.countdownTargetIso
          ? { title: String(d.countdownTitle), targetIso: String(d.countdownTargetIso) }
          : undefined,
        viewers: [],
        likes: [],
        createdAt: tsToIso(d.createdAt),
        expiresAt,
      });
    });
    return results.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteStoryFromCloud(storyIdRaw: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const storyId = sanitizeDocId(storyIdRaw, "story");
  const path = `communityStories/${storyId}`;
  try {
    await deleteDoc(doc(db, "communityStories", storyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function voteCloudStoryPoll(
  storyIdRaw: string,
  optionIndex: 0 | 1,
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const storyId = sanitizeDocId(storyIdRaw, "story");
  const path = `communityStories/${storyId}`;
  try {
    const ref = doc(db, "communityStories", storyId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const d = snap.data();
    const curA = Math.max(0, Number(d.pollVotesA) || 0);
    const curB = Math.max(0, Number(d.pollVotesB) || 0);
    await updateDoc(ref, {
      pollVotesA: optionIndex === 0 ? curA + 1 : curA,
      pollVotesB: optionIndex === 1 ? curB + 1 : curB,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncHighlightToCloud(
  profileUserId: string,
  highlight: StoryHighlight,
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const profileId = sanitizeDocId(profileUserId, "prof");
  const highlightId = sanitizeDocId(highlight.id, "hl");
  const path = `communityProfiles/${profileId}/highlights/${highlightId}`;
  const profileRef = doc(db, "communityProfiles", profileId);
  const ref = doc(db, "communityProfiles", profileId, "highlights", highlightId);
  try {
    const profileSnap = await getDoc(profileRef);
    if (!profileSnap.exists() || profileSnap.data().ownerUid !== user.uid) return;
    const snap = await getDoc(ref);
    const safeCover = sanitizeMediaString(highlight.coverUrl, 300_000) || "";
    const storyIds = (highlight.storyIds || []).map((id) => String(id).slice(0, 40)).slice(0, 30);
    const title = (highlight.title || "Destaque").trim().slice(0, 40) || "Destaque";
    if (snap.exists()) {
      await updateDoc(ref, {
        title,
        coverUrl: safeCover,
        storyIds,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        highlightId,
        ownerUid: user.uid,
        profileId,
        title,
        coverUrl: safeCover,
        storyIds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
