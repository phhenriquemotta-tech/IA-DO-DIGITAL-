const NOTIF_PREF_KEY = "ia_digital_browser_notifications_enabled";
const NOTIF_SEEN_KEY = "ia_digital_seen_notification_ids";
const NOTIF_BANNER_DISMISSED_KEY = "ia_digital_notif_banner_dismissed";

export type BrowserNotificationPermission =
  | "granted"
  | "denied"
  | "default"
  | "unsupported";

export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  try {
    return Notification.permission as BrowserNotificationPermission;
  } catch {
    return "unsupported";
  }
}

export function loadNotificationsEnabledPref(): boolean {
  try {
    const raw = window.localStorage.getItem(NOTIF_PREF_KEY);
    if (raw === null) return true;
    return raw === "1";
  } catch {
    return true;
  }
}

export function saveNotificationsEnabledPref(enabled: boolean): void {
  try {
    window.localStorage.setItem(NOTIF_PREF_KEY, enabled ? "1" : "0");
  } catch {
    // ignore storage errors
  }
}

export function isNotifBannerDismissed(): boolean {
  try {
    return window.localStorage.getItem(NOTIF_BANNER_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissNotifBanner(): void {
  try {
    window.localStorage.setItem(NOTIF_BANNER_DISMISSED_KEY, "1");
  } catch {
    // ignore
  }
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  try {
    const result = await Notification.requestPermission();
    if (result === "granted") {
      saveNotificationsEnabledPref(true);
    }
    return result as BrowserNotificationPermission;
  } catch {
    return "denied";
  }
}

export function getSeenNotificationIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(NOTIF_SEEN_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((v): v is string => typeof v === "string"));
    }
  } catch {
    // ignore
  }
  return new Set();
}

export function markNotificationIdsSeen(ids: string[]): void {
  if (ids.length === 0) return;
  try {
    const current = Array.from(getSeenNotificationIds());
    const merged = Array.from(new Set([...ids, ...current])).slice(0, 150);
    window.localStorage.setItem(NOTIF_SEEN_KEY, JSON.stringify(merged));
  } catch {
    // ignore
  }
}

export function isInsideEmbeddedFrame(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function formatCommunityNotificationText(n: {
  type: string;
  actorName: string;
  previewText?: string;
}): { headline: string; body: string } {
  const action =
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
      ? "interagiu em um grupo"
      : n.type === "live"
      ? "iniciou uma transmissão ao vivo"
      : "enviou uma mensagem no DigiChat";

  const headline = `${n.actorName} ${action}`;
  const body = n.previewText ? `${headline}: ${n.previewText}` : headline;
  return { headline, body };
}

export function playNotificationChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.24);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 600);
  } catch {
    // ignore autoplay audio blocks
  }
}

export function sendBrowserNotification(opts: {
  title: string;
  body: string;
  tag?: string;
}): boolean {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  if (!loadNotificationsEnabledPref()) {
    return false;
  }
  try {
    if (Notification.permission !== "granted") {
      return false;
    }
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (reg && typeof reg.showNotification === "function") {
            return reg.showNotification(opts.title, {
              body: opts.body,
              tag: opts.tag,
              icon: "/favicon.ico",
            });
          }
          return undefined;
        })
        .catch(() => undefined);
    }
    const notif = new Notification(opts.title, {
      body: opts.body,
      tag: opts.tag,
      icon: "/favicon.ico",
    });
    notif.onclick = () => {
      try {
        window.focus();
        notif.close();
      } catch {
        // ignore
      }
    };
    return true;
  } catch {
    return false;
  }
}
