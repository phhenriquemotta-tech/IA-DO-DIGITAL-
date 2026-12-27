import { useState } from "react";
import { Check, CheckCircle2, Copy, KeyRound, Lock, MessageCircle, ShieldAlert, ShieldCheck } from "lucide-react";
import type { UserAccountState } from "../types/studio";
import { safeFetchJson } from "../lib/api";

interface StandaloneModuleGateProps {
  moduleKey: "estudio_criacao" | "central_ferramentas" | "criacao_sites";
  moduleTitle: string;
  priceLabel: string;
  complexityLabel: string;
  description: string;
  features: string[];
  whatsappMessage: string;
  account: UserAccountState;
  onAccountUpdated: (next: UserAccountState) => void;
  children: React.ReactNode;
}

export function StandaloneModuleGate({
  moduleKey,
  moduleTitle,
  priceLabel,
  complexityLabel,
  description,
  features,
  whatsappMessage,
  account,
  onAccountUpdated,
  children,
}: StandaloneModuleGateProps) {
  const [codeInput, setCodeInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [copiedPix, setCopiedPix] = useState(false);

  // Módulo estritamente pago avulso fora dos planos: só libera mediante ativação individual prévia
  const isActive =
    (moduleKey === "estudio_criacao" && Boolean(account.estudioCriacaoActive)) ||
    (moduleKey === "central_ferramentas" && Boolean(account.centralFerramentasActive)) ||
    (moduleKey === "criacao_sites" && Boolean(account.criacaoSitesActive));

  const isExpired =
    !isActive &&
    ((moduleKey === "estudio_criacao" && account.estudioCriacaoExpired) ||
      (moduleKey === "central_ferramentas" && account.centralFerramentasExpired) ||
      (moduleKey === "criacao_sites" && account.criacaoSitesExpired));

  const whatsappUrl = `https://wa.me/5521986377749?text=${encodeURIComponent(whatsappMessage)}`;
  const pixKey = "21986377749";

  const handleCopyPix = async () => {
    try {
      await navigator.clipboard.writeText(pixKey);
      setCopiedPix(true);
      window.setTimeout(() => setCopiedPix(false), 2500);
    } catch {
      // fallback
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setLoading(true);
    setFeedback("");
    try {
      const data = await safeFetchJson<{ ok: boolean; message: string; account: UserAccountState }>(
        "/api/codes/redeem",
        {
          method: "POST",
          body: JSON.stringify({ code: codeInput.trim() }),
        },
      );
      if (data.ok) {
        setFeedback(`Sucesso! ${data.message}`);
        onAccountUpdated(data.account);
        setCodeInput("");
      } else {
        setFeedback("Não foi possível ativar o código.");
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Erro ao validar código.");
    } finally {
      setLoading(false);
    }
  };

  if (isActive) {
    return <>{children}</>;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      {/* Box de Bloqueio Obrigatório com Solicitação de Pagamento */}
      <div className="overflow-hidden rounded-3xl border-2 border-red-500/80 bg-white shadow-2xl">
        {/* Faixa superior de bloqueio de segurança */}
        <div className="flex items-center justify-between border-b border-red-200 bg-red-50 px-6 py-3.5 text-red-800">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-red-600 shrink-0" />
            <span className="font-mono-tech text-xs font-bold uppercase tracking-wider">
              ACESSO BLOQUEADO · PROCEDIMENTO DE PAGAMENTO OBRIGATÓRIO
            </span>
          </div>
          <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
            Pago Avulso
          </span>
        </div>

        <div className="p-6 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            <div className="space-y-4 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-xl bg-red-100 px-3.5 py-1.5 text-xs font-bold text-red-800">
                <Lock className="h-4 w-4 text-red-600" />
                {isExpired ? `Acesso Expirado ao Módulo` : "Módulo Exclusivamente Pago Avulso (Fora dos Planos)"}
              </div>

              <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#081120]">
                {moduleTitle} <span className="text-[#0b3ba8]">— {priceLabel}</span>
              </h1>

              <div className="inline-flex items-center gap-2 rounded-xl border border-[#dbe6f5] bg-[#f8fbff] px-3.5 py-1.5 font-mono-tech text-xs font-bold text-[#0b3ba8]">
                <ShieldCheck className="h-4 w-4" />
                {complexityLabel}
              </div>

              <p className="text-sm leading-relaxed text-[#475569]">
                {isExpired
                  ? `Sua licença de acesso para ${moduleTitle} venceu. O módulo está bloqueado. Realize o pagamento de renovação avulsa para restabelecer o acesso imediatamente sem perder seus dados.`
                  : `${description} Esta funcionalidade não opera de forma gratuita nem está inclusa nos planos básicos: é necessário realizar o procedimento de pagamento avulso antes de utilizá-la.`}
              </p>

              {/* Procedimento de pagamento passo a passo */}
              <div className="rounded-2xl border border-[#e4ebf5] bg-[#f8fafc] p-4 text-xs">
                <p className="font-display font-extrabold text-[#081120]">Procedimento obrigatório de liberação:</p>
                <ol className="mt-2.5 space-y-2 text-[#475569]">
                  <li className="flex items-start gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0b3ba8] text-[10px] font-bold text-white">1</span>
                    <span>Clique no botão abaixo para solicitar o pagamento deste módulo no WhatsApp oficial.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0b3ba8] text-[10px] font-bold text-white">2</span>
                    <span>Efetue o pagamento de <strong>{priceLabel}</strong> via PIX ou Cartão com nossa equipe.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0b3ba8] text-[10px] font-bold text-white">3</span>
                    <span>Receba imediatamente o seu <strong>Código de Ativação</strong> individual.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0b3ba8] text-[10px] font-bold text-white">4</span>
                    <span>Insira o código no formulário de liberação e o acesso será desbloqueado na hora!</span>
                  </li>
                </ol>
              </div>

              <ul className="grid gap-2 pt-1 text-xs text-[#334155] sm:grid-cols-2">
                {features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0b3ba8]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              {/* Botões de Ação de Pagamento */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-xs font-bold uppercase tracking-wide text-white shadow-md transition-all hover:bg-emerald-700 hover:shadow-lg"
                >
                  <MessageCircle className="h-4 w-4" />
                  Pagar e Liberar no WhatsApp ({priceLabel})
                </a>

                <button
                  type="button"
                  onClick={handleCopyPix}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-[#dbe6f5] bg-white px-4 py-3.5 text-xs font-bold text-[#081120] hover:bg-[#f4f8fd]"
                >
                  {copiedPix ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4 text-[#0b3ba8]" />}
                  {copiedPix ? "Chave PIX copiada!" : "Copiar Chave PIX (Telefone)"}
                </button>
              </div>
            </div>

            {/* Painel lateral: Validação de Código de Ativação */}
            <div className="rounded-3xl border-2 border-[#0b3ba8] bg-[#f8fbff] p-6 lg:col-span-5 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#dfeefd] text-[#0b3ba8]">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-extrabold text-[#081120]">Já efetuou o pagamento?</h3>
                  <p className="text-[11px] text-[#5b6d87]">Insira seu código de ativação recebido</p>
                </div>
              </div>

              <form onSubmit={handleRedeem} className="mt-5 space-y-3">
                <label className="block text-[11px] font-bold text-[#475569]">
                  Código de Ativação Individual:
                </label>
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="EX.: PH-CRIACAO-A1B2-C3D4"
                  className="w-full rounded-xl border border-[#dbe6f5] bg-white px-3.5 py-3 font-mono-tech text-xs font-bold text-[#081120] uppercase placeholder:font-normal placeholder:normal-case placeholder:text-[#7c8da6] focus:border-[#0b3ba8] focus:outline-none focus:ring-2 focus:ring-[#0b3ba8]/20"
                />
                <button
                  type="submit"
                  disabled={loading || !codeInput.trim()}
                  className="w-full cursor-pointer rounded-xl bg-[#0b3ba8] py-3 text-xs font-bold uppercase tracking-wide text-white hover:bg-[#092f87] disabled:opacity-50"
                >
                  {loading ? "Verificando código..." : "Desbloquear Acesso Agora"}
                </button>
              </form>

              {feedback && (
                <p className="mt-3 rounded-xl border border-[#dbe6f5] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0b3ba8]">
                  {feedback}
                </p>
              )}

              <div className="mt-5 border-t border-[#e4ebf5] pt-3 text-[11px] text-[#5b6d87]">
                <p className="font-semibold text-[#081120]">Dica de segurança:</p>
                <p className="mt-1">
                  Certifique-se de estar conectado à sua conta gratuita para vincular permanentemente o código de ativação ao seu perfil.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
