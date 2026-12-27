import type { CommunityAudioSource, CommunityAudioTrack } from "../types/studio";

export interface ParsedAudioLink {
  source: "spotify" | "youtube_music";
  embedId: string;
  embedKind: "track" | "album" | "playlist" | "episode" | "video";
  canonicalUrl: string;
}

const SPOTIFY_ID_RE = /^[a-zA-Z0-9]{10,36}$/;
const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{6,15}$/;

export function parseAudioTrackLink(
  rawUrl: string,
  _preferredSource?: CommunityAudioSource,
): ParsedAudioLink | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Support spotify:track:ID URI format
  const spotifyUriMatch = /^spotify:(track|album|playlist|episode):([a-zA-Z0-9]{10,36})$/i.exec(
    trimmed,
  );
  if (spotifyUriMatch) {
    const kind = spotifyUriMatch[1].toLowerCase() as "track" | "album" | "playlist" | "episode";
    const id = spotifyUriMatch[2];
    return {
      source: "spotify",
      embedId: id,
      embedKind: kind,
      canonicalUrl: `https://open.spotify.com/${kind}/${id}`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  // Spotify URLs
  if (host === "open.spotify.com") {
    const segments = parsed.pathname.split("/").filter(Boolean);
    const cleaned = segments[0]?.startsWith("intl-") ? segments.slice(1) : segments;
    const maybeEmbed = cleaned[0] === "embed" ? cleaned.slice(1) : cleaned;
    const kind = maybeEmbed[0]?.toLowerCase();
    const id = maybeEmbed[1] || "";
    if (
      (kind === "track" || kind === "album" || kind === "playlist" || kind === "episode") &&
      SPOTIFY_ID_RE.test(id)
    ) {
      return {
        source: "spotify",
        embedId: id,
        embedKind: kind,
        canonicalUrl: `https://open.spotify.com/${kind}/${id}`,
      };
    }
    return null;
  }

  // YouTube Music & YouTube URLs
  if (
    host === "music.youtube.com" ||
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtu.be"
  ) {
    let videoId = "";
    if (host === "youtu.be") {
      videoId = parsed.pathname.split("/").filter(Boolean)[0] || "";
    } else if (parsed.pathname.startsWith("/watch")) {
      videoId = parsed.searchParams.get("v") || "";
    } else if (parsed.pathname.startsWith("/shorts/")) {
      videoId = parsed.pathname.split("/")[2] || "";
    } else if (parsed.pathname.startsWith("/embed/")) {
      videoId = parsed.pathname.split("/")[2] || "";
    }
    if (videoId && YOUTUBE_ID_RE.test(videoId)) {
      return {
        source: "youtube_music",
        embedId: videoId,
        embedKind: "video",
        canonicalUrl: `https://music.youtube.com/watch?v=${videoId}`,
      };
    }
  }

  return null;
}

export function getAudioEmbedUrl(
  track?: CommunityAudioTrack | null,
  options?: { autoplay?: boolean; loop?: boolean },
): string | null {
  if (!track || track.source === "original" || !track.embedId) return null;
  if (track.source === "spotify") {
    const kind = track.embedKind;
    if (
      (kind === "track" || kind === "album" || kind === "playlist" || kind === "episode") &&
      SPOTIFY_ID_RE.test(track.embedId)
    ) {
      return `https://open.spotify.com/embed/${kind}/${track.embedId}?utm_source=generator`;
    }
  }
  if (track.source === "youtube_music" && YOUTUBE_ID_RE.test(track.embedId)) {
    const params = new URLSearchParams({
      rel: "0",
      modestbranding: "1",
      playsinline: "1",
      enablejsapi: "1",
    });
    if (options?.autoplay) {
      params.set("autoplay", "1");
    }
    if (options?.loop) {
      params.set("loop", "1");
      params.set("playlist", track.embedId);
    }
    if (typeof window !== "undefined" && window.location?.origin) {
      params.set("origin", window.location.origin);
    }
    return `https://www.youtube.com/embed/${track.embedId}?${params.toString()}`;
  }
  return null;
}

export function getAudioOpenUrl(track?: CommunityAudioTrack | null): string | null {
  if (!track || track.source === "original") return null;
  if (track.source === "spotify" && track.embedId && SPOTIFY_ID_RE.test(track.embedId)) {
    const kind =
      track.embedKind === "album" || track.embedKind === "playlist" || track.embedKind === "episode"
        ? track.embedKind
        : "track";
    return `https://open.spotify.com/${kind}/${track.embedId}`;
  }
  if (track.source === "youtube_music" && track.embedId && YOUTUBE_ID_RE.test(track.embedId)) {
    return `https://music.youtube.com/watch?v=${track.embedId}`;
  }
  return null;
}

export function getAudioSourceLabel(source?: CommunityAudioSource): string {
  if (source === "spotify") return "Spotify";
  if (source === "youtube_music") return "YouTube Music";
  return "Áudio Original";
}
