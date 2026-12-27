const IA_SESSION_STORAGE_KEY = "ia_digital_session_token";
const IA_ACCOUNT_CACHE_KEY = "ia_digital_account_cache";

export function getSavedSessionToken(): string | null {
  try {
    return window.localStorage.getItem(IA_SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setSavedSessionToken(token: string | null | undefined): void {
  try {
    if (token) {
      window.localStorage.setItem(IA_SESSION_STORAGE_KEY, token);
    } else if (token === null) {
      window.localStorage.removeItem(IA_SESSION_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getCachedAccount<T>(): T | null {
  try {
    const raw = window.localStorage.getItem(IA_ACCOUNT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setCachedAccount<T>(account: T | null): void {
  try {
    if (!account) {
      window.localStorage.removeItem(IA_ACCOUNT_CACHE_KEY);
      return;
    }
    // Strip large inline base64 images if needed so localStorage never overflows quota
    const serialized = JSON.stringify(account);
    if (serialized.length > 1_800_000) {
      return;
    }
    window.localStorage.setItem(IA_ACCOUNT_CACHE_KEY, serialized);
  } catch {
    // ignore quota/storage errors
  }
}

/**
 * Safe JSON fetch wrapper that handles non-JSON responses, server timeouts,
 * persistent session tokens (works across iframes & mobile), and clear PT-BR errors.
 */
export async function safeFetchJson<T = Record<string, unknown>>(
  url: string,
  options: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = 95000, ...fetchOpts } = options;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = new Headers(fetchOpts.headers);
    if (typeof fetchOpts.body === "string" && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    const savedToken = getSavedSessionToken();
    if (savedToken && !headers.has("x-ia-session")) {
      headers.set("x-ia-session", savedToken);
    }

    const resp = await fetch(url, {
      ...fetchOpts,
      credentials: fetchOpts.credentials ?? "include",
      headers,
      signal: controller.signal,
    });

    const contentType = resp.headers.get("content-type") || "";
    const rawText = await resp.text();

    let parsed: unknown = null;
    if (rawText && (contentType.includes("application/json") || rawText.trim().startsWith("{") || rawText.trim().startsWith("["))) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }

    if (!resp.ok) {
      const apiErr =
        parsed && typeof parsed === "object" && "error" in parsed
          ? String((parsed as { error?: unknown }).error ?? "")
          : "";
      if (apiErr) throw new Error(apiErr);
      if (resp.status === 429) {
        throw new Error("A IA está recebendo muitas solicitações agora. Aguarde alguns segundos e tente novamente.");
      }
      if (resp.status >= 502 && resp.status <= 504) {
        throw new Error("O servidor demorou para responder. Tente novamente em instantes.");
      }
      throw new Error(`Falha ao processar a solicitação (código ${resp.status}). Tente novamente.`);
    }

    if (parsed === null || typeof parsed !== "object") {
      throw new Error("A resposta da IA veio em formato inesperado. Tente novamente.");
    }

    const obj = parsed as Record<string, unknown>;
    const isExplicitSignOut =
      url.includes("/api/account/logout") || url.includes("/api/creator/lock");
    const syncToken = (val: unknown) => {
      if (typeof val === "string" && val.length > 0) {
        setSavedSessionToken(val);
      } else if (val === null && isExplicitSignOut) {
        setSavedSessionToken(null);
      }
    };
    if ("sessionToken" in obj) {
      syncToken(obj.sessionToken);
    } else if (
      obj.account &&
      typeof obj.account === "object" &&
      "sessionToken" in (obj.account as Record<string, unknown>)
    ) {
      syncToken((obj.account as Record<string, unknown>).sessionToken);
    }

    return parsed as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("A geração demorou mais que o esperado. Tente reduzir o tamanho ou tente novamente.");
    }
    if (err instanceof TypeError && /fetch|network/i.test(err.message)) {
      throw new Error("Sem conexão com o servidor. Verifique sua internet e tente novamente.");
    }
    throw err instanceof Error ? err : new Error("Erro inesperado ao conectar com a IA.");
  } finally {
    window.clearTimeout(timer);
  }
}
