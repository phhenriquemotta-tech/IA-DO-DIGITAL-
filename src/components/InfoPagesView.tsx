import { useState } from "react";
import { ChevronDown, MessageCircle } from "lucide-react";
import { BRAND_CONTACT } from "../data/brands";

const FAQ_ITEMS: Array<{ q: string; a: string }> = [
  {
    q: "Como faço um pedido?",
    a: "Você pode escolher o serviço ou coleção aqui no site, usar o botão Escrever meu pedido ou falar diretamente com a equipe pelo WhatsApp oficial (+55 21 98637-7749). A equipe confirma detalhes, prazo e valor final.",
  },
  {
    q: "Os valores mostrados são finais?",
    a: "Os valores cadastrados servem como referência inicial. Valores finais, prazos e condições são sempre confirmados pela equipe no WhatsApp conforme a necessidade do seu projeto.",
  },
  {
    q: "Como acompanho meu pedido?",
    a: "Acesse a página Acompanhamento de pedidos no menu e digite o código recebido (ex.: PH-1A2B3C) ou consulte diretamente com a equipe pelo WhatsApp.",
  },
  {
    q: "Quando o prazo começa a contar?",
    a: "O prazo começa a contar após a confirmação do pagamento e o envio de todas as informações e referências necessárias para a criação.",
  },
  {
    q: "Vocês imprimem os materiais?",
    a: "Não realizamos impressão física. Entregamos exclusivamente os arquivos digitais prontos para você usar ou imprimir onde preferir.",
  },
  {
    q: "Como funcionam os planos e o ESTUDO DIGITAL?",
    a: "O Plano Gratuito permite experimentar imagens, vídeo e ebook mensalmente. Os planos Plus, Premium e Digital Pro ampliam ou liberam as criações com IA, enquanto o ESTUDO DIGITAL (R$ 19,90/mês) é uma assinatura separada dedicada à edição profissional de fotos e vídeos. Seus arquivos na Biblioteca nunca são apagados caso um plano expire.",
  },
  {
    q: "A IA pode errar?",
    a: "Sim. A inteligência artificial pode cometer erros. Valores, prazos, condições e materiais finais são sempre revisados e confirmados pela equipe humana da PH DIGITAL ARTES e da PH PROMPT.",
  },
];

export function TrackingView() {
  const [code, setCode] = useState("");
  const [queried, setQueried] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    setQueried(cleaned);
  };

  return (
    <div className="min-h-[65vh] bg-white">
      <section className="ai-grid border-b border-[#e4ebf5] px-5 py-12 sm:py-16">
        <div className="mx-auto max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0b3ba8]">
            SEU PEDIDO EM TEMPO REAL
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight text-[#081120] sm:text-5xl">
            Acompanhamento de pedidos
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#52627a]">
            Digite o código que você recebeu. As informações são atualizadas pela equipe.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-2xl px-5 py-10">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="EX.: PH-1A2B3C"
            aria-label="Código do pedido"
            className="flex-1 rounded-2xl border border-[#dbe6f5] bg-white px-5 py-3.5 text-sm font-medium text-[#081120] placeholder:text-[#7c8da6] focus:border-[#0b3ba8] focus:outline-none"
          />
          <button
            type="submit"
            className="cursor-pointer rounded-2xl bg-[#0b3ba8] px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#092f87]"
          >
            Consultar
          </button>
        </form>

        {queried && (
          <div className="mt-6 rounded-3xl border border-[#dbe6f5] bg-[#f4f8fd] p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0b3ba8]">
              Código informado: {queried}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#334155]">
              A consulta atualizada em tempo real dos códigos é confirmada diretamente com nossa equipe no WhatsApp oficial. Toque abaixo para já enviar seu código.
            </p>
            <a
              href={`https://wa.me/${BRAND_CONTACT.whatsappNumber}?text=${encodeURIComponent(
                `Olá! Gostaria de acompanhar o status do meu pedido com o código: ${queried}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-[#0b3ba8] px-5 py-3 text-sm font-semibold text-white hover:bg-[#092f87]"
            >
              <MessageCircle className="h-4 w-4" />
              Consultar {queried} no WhatsApp
            </a>
          </div>
        )}
      </section>
    </div>
  );
}

export function NewsView() {
  return (
    <div className="min-h-[65vh] bg-white">
      <section className="ai-grid border-b border-[#e4ebf5] px-5 py-12 sm:py-16">
        <div className="mx-auto max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0b3ba8]">
            FIQUE POR DENTRO
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight text-[#081120] sm:text-5xl">
            Novidades
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#52627a]">
            Publicações da equipe da PH DIGITAL ARTES e da PH PROMPT.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-2xl px-5 py-10">
        <div className="rounded-3xl border border-[#e4ebf5] bg-white px-6 py-8 shadow-xs space-y-4 text-left">
          <div className="rounded-2xl border border-[#dbe6f5] bg-[#f4f8fd] p-4">
            <p className="font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">LANÇAMENTO OFICIAL</p>
            <h2 className="mt-1 font-display text-base font-extrabold text-[#081120]">
              Comunidade Digital integrada com Grupos Digitais, DigiLove, Digital Play, Lives e DigiChat
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#52627a]">
              Agora você possui perfis individuais, Grupos Digitais públicos e privados, Stories 24h, Reels com efeitos, vídeos longos, transmissões ao vivo e mensagens privadas dentro da I.A DO DIGITAL.
            </p>
          </div>
          <div className="rounded-2xl border border-[#e4ebf5] bg-white p-4">
            <p className="font-mono-tech text-[10px] font-bold uppercase text-[#0b3ba8]">ATUALIZAÇÃO PRO</p>
            <h2 className="mt-1 font-display text-base font-extrabold text-[#081120]">
              Estúdio de Miniaturas PRO + Central de Ferramentas Integrada
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#52627a]">
              Crie sites, utilize utilitários integrados e leve seus materiais com 1 clique diretamente para os editores profissionais.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

interface SupportViewProps {
  onOpenChat: () => void;
  onOpenNews?: () => void;
  onOpenBrandTab?: (tab: "artes" | "prompt") => void;
}

export function SupportView({ onOpenChat, onOpenNews, onOpenBrandTab }: SupportViewProps) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const [trackCode, setTrackCode] = useState("");
  const [trackedCode, setTrackedCode] = useState("");

  return (
    <div className="min-h-[65vh] bg-white">
      <section className="ai-grid border-b border-[#e4ebf5] px-5 py-12 sm:py-16">
        <div className="mx-auto max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0b3ba8]">
            ESTAMOS AQUI
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight text-[#081120] sm:text-5xl">
            Ajuda e suporte
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#52627a]">
            Respostas rápidas, acompanhamento de pedidos e contato direto com a equipe.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-2xl space-y-10 px-5 py-10">
        <div className="ph-artes-card rounded-3xl p-7 text-white shadow-sm">
          <h2 className="font-display text-2xl font-extrabold tracking-tight">
            Fale com a equipe
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-white/90">
            Atendimento da PH DIGITAL ARTES e da PH PROMPT pelo WhatsApp oficial.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <a
              href={`https://wa.me/${BRAND_CONTACT.whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl bg-[#f1f6fd] px-6 py-3 text-sm font-semibold text-[#081120] shadow-sm transition-transform hover:-translate-y-0.5"
            >
              <MessageCircle className="h-4 w-4 text-[#0b3ba8]" />
              {BRAND_CONTACT.whatsappDisplay}
            </a>
            {onOpenBrandTab && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenBrandTab("artes")}
                  className="cursor-pointer rounded-2xl border border-white/30 bg-white/15 px-4 py-3 text-xs font-bold text-white hover:bg-white/25"
                >
                  PH Digital Artes
                </button>
                <button
                  type="button"
                  onClick={() => onOpenBrandTab("prompt")}
                  className="cursor-pointer rounded-2xl border border-white/30 bg-white/15 px-4 py-3 text-xs font-bold text-white hover:bg-white/25"
                >
                  PH Prompt
                </button>
              </>
            )}
            {onOpenNews && (
              <button
                type="button"
                onClick={onOpenNews}
                className="cursor-pointer rounded-2xl border border-white/30 bg-white/15 px-4 py-3 text-xs font-bold text-white hover:bg-white/25"
              >
                Ver Novidades
              </button>
            )}
          </div>
        </div>

        {/* Inline Acompanhamento de Pedido */}
        <div className="rounded-3xl border border-[#dbe6f5] bg-[#f4f8fd] p-6">
          <h2 className="font-display text-lg font-extrabold text-[#081120]">
            Acompanhar Pedido pelo Código
          </h2>
          <p className="mt-1 text-xs text-[#52627a]">
            Digite o código do seu pedido (ex.: PH-1A2B3C) para consultar com a equipe.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (trackCode.trim()) setTrackedCode(trackCode.trim().toUpperCase());
            }}
            className="mt-3 flex flex-col gap-2 sm:flex-row"
          >
            <input
              type="text"
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value.toUpperCase())}
              placeholder="EX.: PH-1A2B3C"
              className="flex-1 rounded-xl border border-[#dbe6f5] bg-white px-4 py-2.5 text-sm font-medium text-[#081120]"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-xl bg-[#0b3ba8] px-5 py-2.5 text-xs font-bold text-white"
            >
              Consultar
            </button>
          </form>
          {trackedCode && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#dbe6f5] bg-white px-4 py-3 text-xs">
              <span>Código <strong>{trackedCode}</strong> pronto para conferência com a equipe.</span>
              <a
                href={`https://wa.me/${BRAND_CONTACT.whatsappNumber}?text=${encodeURIComponent(
                  `Olá! Gostaria de acompanhar meu pedido com código: ${trackedCode}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#0b3ba8] hover:underline"
              >
                Enviar no WhatsApp
              </a>
            </div>
          )}
        </div>

        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#081120] sm:text-3xl">
            Perguntas frequentes
          </h2>
          <div className="mt-5 divide-y divide-[#e4ebf5] border-t border-b border-[#e4ebf5]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left"
                  >
                    <span className="font-display text-base font-bold text-[#081120]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#475569] transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm leading-relaxed text-[#52627a]">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <p className="mt-8 text-sm text-[#52627a]">
            Não achou o que procurava?{" "}
            <button
              type="button"
              onClick={onOpenChat}
              className="cursor-pointer font-semibold text-[#0b3ba8] hover:underline"
            >
              Converse com a IA.
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}
