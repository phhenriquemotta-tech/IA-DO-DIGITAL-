import { useEffect, useState } from "react";
import { ArrowUpRight, MessageSquare } from "lucide-react";
import {
  BRAND_CONTACT,
  PH_DIGITAL_COMBOS,
  PH_DIGITAL_SERVICES,
  PH_PROMPT_CATEGORIES,
  PH_PROMPT_COLLECTIONS,
  PH_PROMPT_COMBOS,
  PH_PROMPT_FAQ,
} from "../data/brands";

interface BrandsViewProps {
  initialTab?: "artes" | "prompt";
  onOpenChat: () => void;
}

export function BrandsView({ initialTab = "artes", onOpenChat }: BrandsViewProps) {
  const [tab, setTab] = useState<"artes" | "prompt">(initialTab);
  const [category, setCategory] = useState("Todas");

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const filteredCollections =
    category === "Todas"
      ? PH_PROMPT_COLLECTIONS
      : PH_PROMPT_COLLECTIONS.filter((c) => c.category === category);

  const whatsappUrl = (text: string) =>
    `https://wa.me/${BRAND_CONTACT.whatsappNumber}?text=${encodeURIComponent(text)}`;

  return (
    <div className="mx-auto max-w-6xl px-6 py-14">
      {/* Header */}
      <div className="flex flex-col justify-between gap-6 border-b border-[var(--border)] pb-8 lg:flex-row lg:items-end">
        <div>
          <p className="font-mono-tech text-xs font-medium text-[var(--primary)]">
            {BRAND_CONTACT.website} · {BRAND_CONTACT.whatsappDisplay}
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight text-[var(--foreground)]">
            Catálogo Oficial
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--muted)] p-1">
            <button
              type="button"
              onClick={() => setTab("artes")}
              className={`cursor-pointer whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                tab === "artes"
                  ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              PH Digital Artes
            </button>
            <button
              type="button"
              onClick={() => setTab("prompt")}
              className={`cursor-pointer whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                tab === "prompt"
                  ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              PH Prompt
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenChat}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--card)] px-4 py-2.5 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--primary)]"
          >
            <MessageSquare className="h-3.5 w-3.5 text-[var(--primary)]" />
            Tirar dúvidas no Chat
          </button>
        </div>
      </div>

      {tab === "artes" ? (
        <div className="mt-10 space-y-14">
          {/* 16 Official Services Table */}
          <section>
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl font-extrabold text-[var(--foreground)]">
                Tabela de Preços · 16 Serviços
              </h2>
              <span className="font-mono-tech text-xs text-[var(--muted-foreground)]">
                Artes 100% digitais · Sem impressão
              </span>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--card)]">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-[var(--border)] bg-[var(--muted)] text-xs text-[var(--muted-foreground)]">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Serviço</th>
                    <th className="px-5 py-3.5 font-semibold">Categoria</th>
                    <th className="px-5 py-3.5 font-semibold">Entrega</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Valor inicial</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {PH_DIGITAL_SERVICES.map((svc) => (
                    <tr
                      key={svc.name}
                      className="transition-colors hover:bg-[var(--muted)]/50"
                    >
                      <td className="px-5 py-3.5 font-display font-bold text-[var(--foreground)]">
                        {svc.name}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[var(--muted-foreground)]">
                        {svc.category}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[var(--muted-foreground)]">
                        {svc.description}
                      </td>
                      <td className="font-mono-tech whitespace-nowrap px-5 py-3.5 text-right font-semibold text-[var(--primary)]">
                        {svc.price}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 7 Official Combos */}
          <section>
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl font-extrabold text-[var(--foreground)]">
                7 Combos Oficiais
              </h2>
              <span className="text-xs text-[var(--muted-foreground)]">
                PH Digital Artes
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {PH_DIGITAL_COMBOS.map((combo) => (
                <div
                  key={combo.code}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tech text-xs font-semibold text-[var(--primary)]">
                        Combo {combo.code}
                      </span>
                      <span className="font-mono-tech text-base font-extrabold text-[var(--foreground)]">
                        {combo.total}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-lg font-bold text-[var(--foreground)]">
                      {combo.name}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">{combo.tagline}</p>

                    <ul className="mt-4 space-y-2 border-t border-[var(--border)] pt-4 text-xs">
                      {combo.items.map((it) => (
                        <li key={it.label} className="flex items-center justify-between gap-2">
                          <span className="text-[var(--foreground)]">{it.label}</span>
                          <span className="font-mono-tech text-[var(--muted-foreground)]">
                            {it.value}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <a
                    href={whatsappUrl(`Olá! Gostaria de consultar o ${combo.name} (${combo.total}).`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--muted)] px-4 py-2 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
                  >
                    Consultar no WhatsApp
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              ))}
            </div>
          </section>

          {/* Important Notices */}
          <section className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)] p-6">
              <p className="font-mono-tech text-xs font-semibold text-[var(--primary)]">Aviso 01</p>
              <h3 className="mt-1 font-display text-lg font-bold text-[var(--foreground)]">
                Não fazemos impressão
              </h3>
              <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
                Exclusivamente artes digitais. Valores finais e prazos confirmados no WhatsApp.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)] p-6">
              <p className="font-mono-tech text-xs font-semibold text-[var(--primary)]">Aviso 02</p>
              <h3 className="mt-1 font-display text-lg font-bold text-[var(--foreground)]">
                Criatividade + Design + Tecnologia
              </h3>
              <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
                Usamos inteligência artificial como recurso, não exclusivamente.
              </p>
            </div>
          </section>
        </div>
      ) : (
        <div className="mt-10 space-y-14">
          {/* 30 Official Prompt Collections */}
          <section>
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl font-extrabold text-[var(--foreground)]">
                30 Coleções Oficiais PH PROMPT
              </h2>
              <span className="font-mono-tech text-xs text-[var(--muted-foreground)]">
                {filteredCollections.length} exibidas
              </span>
            </div>

            <div className="mb-5 flex flex-wrap gap-1.5">
              {PH_PROMPT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`cursor-pointer whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    category === cat
                      ? "border-[#7c3aed] bg-[#7c3aed] text-white"
                      : "border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--card)]">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="border-b border-[var(--border)] bg-[var(--muted)] text-xs text-[var(--muted-foreground)]">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Coleção</th>
                    <th className="px-5 py-3.5 font-semibold">Categoria</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Prompts</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Preço</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filteredCollections.map((col) => (
                    <tr
                      key={col.name}
                      className="transition-colors hover:bg-[var(--muted)]/50"
                    >
                      <td className="px-5 py-3 font-display font-bold text-[var(--foreground)]">
                        {col.name}
                      </td>
                      <td className="px-5 py-3 text-xs text-[var(--muted-foreground)]">
                        {col.category}
                      </td>
                      <td className="font-mono-tech px-5 py-3 text-right text-xs text-[var(--foreground)]">
                        {col.prompts}
                      </td>
                      <td className="font-mono-tech whitespace-nowrap px-5 py-3 text-right font-semibold text-[var(--primary)]">
                        {col.price}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 5 Official Prompt Combos */}
          <section>
            <h2 className="mb-5 font-display text-2xl font-extrabold text-[var(--foreground)]">
              5 Combos PH Prompt
            </h2>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {PH_PROMPT_COMBOS.map((combo) => (
                <div
                  key={combo.code}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tech text-xs font-semibold text-[var(--primary)]">
                        Combo {combo.code}
                      </span>
                      <span className="font-mono-tech text-base font-extrabold text-[var(--foreground)]">
                        {combo.total}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-lg font-bold text-[var(--foreground)]">
                      {combo.name}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">{combo.tagline}</p>

                    <ul className="mt-4 space-y-2 border-t border-[var(--border)] pt-4 text-xs">
                      {combo.items.map((it) => (
                        <li key={it.label} className="flex items-center justify-between gap-2">
                          <span className="text-[var(--foreground)]">{it.label}</span>
                          <span className="font-mono-tech text-[var(--muted-foreground)]">
                            {it.value}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <a
                    href={whatsappUrl(`Olá! Gostaria de solicitar o ${combo.name} da PH PROMPT (${combo.total}).`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--muted)] px-4 py-2 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
                  >
                    Solicitar no WhatsApp
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              ))}
            </div>
          </section>

          {/* Compact FAQ */}
          <section>
            <h2 className="mb-5 font-display text-2xl font-extrabold text-[var(--foreground)]">
              Perguntas Frequentes
            </h2>
            <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--card)]">
              {PH_PROMPT_FAQ.map((item) => (
                <div key={item.q} className="grid gap-2 p-5 sm:grid-cols-3">
                  <h3 className="font-display text-sm font-bold text-[var(--foreground)]">
                    {item.q}
                  </h3>
                  <p className="text-sm text-[var(--muted-foreground)] sm:col-span-2">{item.a}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
