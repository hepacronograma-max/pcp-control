"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ETAPAS, type EtapaKey, type TemposResultado } from "@/lib/kpi/tempos-etapas";
import { KPICard } from "./kpi-card";

type TemposResponse = TemposResultado & { dias: number; error?: string };

const PERIODOS = [30, 90, 180] as const;

/** Etapas mostradas no gráfico (sem o total, que vira cartão). */
const ETAPAS_GRAFICO = ETAPAS.filter((e) => e.key !== "total_item");

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function fmtDias(v: number | null | undefined): string {
  if (v == null) return "—";
  return `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} d`;
}

function fmtMes(m: string): string {
  const [y, mm] = m.split("-");
  return `${MESES[Number(mm) - 1] ?? mm}/${y?.slice(2)}`;
}

export function TemposDashboard({ companyId }: { companyId: string }) {
  const [dias, setDias] = useState<(typeof PERIODOS)[number]>(90);
  const [data, setData] = useState<TemposResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErro(null);
    try {
      const r = await fetch(
        `/api/kpi-tempos?companyId=${encodeURIComponent(companyId)}&dias=${dias}`,
        { cache: "no-store" }
      );
      const j = (await r.json()) as TemposResponse;
      if (!r.ok || j.error) {
        setErro(j.error || "Não foi possível carregar os tempos.");
        setData(null);
      } else {
        setData(j);
      }
    } catch {
      setErro("Não foi possível carregar os tempos.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [companyId, dias]);

  useEffect(() => {
    void load();
  }, [load]);

  const g = data?.geral;
  const adesao = data?.adesaoInicio;
  const grafico = g
    ? ETAPAS_GRAFICO.map((e) => ({ etapa: e.label, dias: g.etapas[e.key].media ?? 0, n: g.etapas[e.key].n }))
    : [];
  const mensal = (data?.porMes ?? []).map((m) => ({ mes: fmtMes(m.mes), dias: m.media ?? 0, n: m.n }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          Tempo que os itens levaram em cada etapa, contado pelas ações já feitas no sistema
          (abastecer, ▶ iniciar, ✓ finalizar, finalizar pedido, faturar).
        </p>
        <div className="flex gap-1" role="group" aria-label="Período">
          {PERIODOS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setDias(p)}
              className={`h-8 rounded-md border px-3 text-sm ${
                dias === p
                  ? "border-[#1B4F72] bg-[#1B4F72] text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Últimos {p} dias
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">Carregando...</p>
      ) : erro ? (
        <p className="py-8 text-center text-sm text-red-600">{erro}</p>
      ) : !g || g.itens === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">
          Nenhum item finalizado nesse período.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard
              title="Entrada → item pronto"
              value={fmtDias(g.etapas.total_item.media)}
              icon="⏱️"
              hint={`Média de ${g.etapas.total_item.n} itens finalizados (metade levou até ${fmtDias(
                g.etapas.total_item.mediana
              )})`}
            />
            <KPICard
              title="Tempo de produção"
              value={fmtDias(g.etapas.producao.media)}
              icon="🏭"
              hint={`Do ▶ ao ✓ — ${g.etapas.producao.n} itens com início lançado`}
            />
            <KPICard
              title="Pedido pronto → faturado"
              value={fmtDias(g.etapas.pedido_faturado.media)}
              icon="🧾"
              hint={`${g.etapas.pedido_faturado.n} pedidos faturados`}
            />
            <KPICard
              title="Uso do botão ▶ Iniciar"
              value={adesao?.percentual == null ? "—" : `${adesao.percentual}%`}
              icon="▶"
              variant={
                adesao?.percentual == null
                  ? "default"
                  : adesao.percentual >= 80
                    ? "success"
                    : adesao.percentual >= 50
                      ? "warning"
                      : "danger"
              }
              hint={
                adesao
                  ? `${adesao.comInicio} de ${adesao.finalizados} itens finalizados desde 10/12 tiveram o ▶ clicado`
                  : undefined
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="mb-1 text-sm font-semibold text-slate-700">
                Onde o item fica mais tempo (média em dias)
              </h3>
              <p className="mb-3 text-xs text-slate-500">
                Etapas sem data registrada ainda aparecem zeradas.
              </p>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={grafico} layout="vertical" margin={{ top: 5, right: 40, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="etapa" width={190} tick={{ fontSize: 11 }} interval={0} />
                  <Tooltip
                    formatter={(v, _n, p) => [
                      `${fmtDias(typeof v === "number" ? v : null)} (${(p?.payload as { n?: number })?.n ?? 0} registros)`,
                      "Média",
                    ]}
                  />
                  <Bar dataKey="dias" fill="#1B4F72" radius={[0, 4, 4, 0]}>
                    <LabelList dataKey="dias" position="right" formatter={(v) => (typeof v === "number" && v ? fmtDias(v) : "")} fontSize={11} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="mb-1 text-sm font-semibold text-slate-700">
                Entrada → item pronto, mês a mês (média em dias)
              </h3>
              <p className="mb-3 text-xs text-slate-500">Pelo mês em que o item foi finalizado.</p>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={mensal} margin={{ top: 15, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="mes" tick={{ fontSize: 11 }} interval={0} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(v, _n, p) => [
                      `${fmtDias(typeof v === "number" ? v : null)} (${(p?.payload as { n?: number })?.n ?? 0} itens)`,
                      "Média",
                    ]}
                  />
                  <Bar dataKey="dias" fill="#2E86C1" radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="dias" position="top" formatter={(v) => (typeof v === "number" && v ? fmtDias(v) : "")} fontSize={11} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Linha</th>
                  <th className="px-3 py-2 text-right font-semibold">Itens</th>
                  {ETAPAS.map((e) => (
                    <th key={e.key} className="px-3 py-2 text-right font-semibold">
                      {e.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[g, ...(data?.porLinha ?? [])].map((linha, i) => (
                  <tr
                    key={`${linha.line_id ?? "todas"}-${i}`}
                    className={i === 0 ? "border-b-2 border-slate-200 bg-slate-50 font-semibold" : "border-t border-slate-100"}
                  >
                    <td className="px-3 py-2 text-left">{linha.line_name}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{linha.itens}</td>
                    {ETAPAS.map((e) => {
                      const s = linha.etapas[e.key as EtapaKey];
                      return (
                        <td
                          key={e.key}
                          className="px-3 py-2 text-right tabular-nums"
                          title={s.n ? `${s.n} registros · metade levou até ${fmtDias(s.mediana)}` : "Sem registros"}
                        >
                          {fmtDias(s.media)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">
            Dias corridos. Passe o mouse sobre um número para ver quantos registros entraram na conta.
            As etapas com ▶ (Abastecido → Início e Produção) começam a ter dados a partir de 10/12/2026.
          </p>
        </>
      )}
    </div>
  );
}
