import { useEffect, useState } from "react";
import { Cloud, CloudOff, Loader2, LogOut } from "lucide-react";
import type { User } from "firebase/auth";
import {
  signInWithGoogleCloud,
  signOutGoogleCloud,
  subscribeFirebaseAuth,
} from "../lib/firebase";

interface CloudSyncButtonProps {
  compact?: boolean;
  onConnected?: (user: User) => void;
  onDisconnected?: () => void;
  className?: string;
}

export function CloudSyncButton({
  compact = false,
  onConnected,
  onDisconnected,
  className = "",
}: CloudSyncButtonProps) {
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const unsub = subscribeFirebaseAuth((user) => {
      setFbUser(user);
    });
    return unsub;
  }, []);

  const handleConnect = async () => {
    setBusy(true);
    setError("");
    try {
      const user = await signInWithGoogleCloud();
      onConnected?.(user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (/popup-closed-by-user|cancelled-popup-request/i.test(msg)) {
        setError("");
      } else {
        setError("Não foi possível conectar à nuvem agora.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setError("");
    try {
      await signOutGoogleCloud();
      onDisconnected?.();
    } catch {
      setError("Erro ao desconectar.");
    } finally {
      setBusy(false);
    }
  };

  if (fbUser) {
    return (
      <div className={`inline-flex items-center gap-1.5 ${className}`}>
        <span
          title={`Sincronizado com ${fbUser.email || "Google Cloud"}`}
          className={`inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 font-bold text-emerald-700 ${
            compact ? "px-2.5 py-1.5 text-[11px]" : "px-3 py-2 text-xs"
          }`}
        >
          <Cloud className="h-3.5 w-3.5 shrink-0" />
          <span className={compact ? "hidden sm:inline" : ""}>Nuvem ativa</span>
        </span>
        {!compact && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDisconnect()}
            title="Desconectar sincronização na nuvem"
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#dbe6f5] bg-white px-2.5 py-2 text-[11px] font-semibold text-[#475569] hover:bg-[#f4f8fd] disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`inline-flex flex-col items-end gap-1 ${className}`}>
      <button
        type="button"
        disabled={busy}
        onClick={() => void handleConnect()}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#bfd5f2] bg-[#eef5ff] font-bold text-[#0b3ba8] transition-colors hover:bg-[#dfeefd] disabled:opacity-60 ${
          compact ? "px-2.5 py-1.5 text-[11px]" : "px-3 py-2 text-xs"
        }`}
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <CloudOff className="h-3.5 w-3.5 shrink-0" />
        )}
        <span>{busy ? "Conectando..." : compact ? "Nuvem" : "Conectar Nuvem Google"}</span>
      </button>
      {error && <span className="text-[10px] font-semibold text-rose-600">{error}</span>}
    </div>
  );
}
