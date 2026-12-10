/**
 * Indicadores de tempo por etapa (painel "Tempos" do Dashboard).
 *
 * Usa só datas que o sistema já grava pelas ações do dia a dia:
 *   entrada (data em que o pedido entrou no PCP, orders.created_at) → abastecido (almox_supplied_at, só quando marcado
 *   de verdade, não automático) → início real (▶, production_started_at) →
 *   fim real (✓, completed_at) → pedido finalizado pelo PCP (orders.finished_at)
 *   → faturado (shipping_lists.invoiced_at).
 *
 * Tempos em dias corridos (com 1 casa decimal). Datas faltando ou fora de ordem
 * são ignoradas na etapa — por isso cada etapa tem a sua própria contagem (n).
 */

export type ItemTempos = {
  item_id: string;
  order_id: string;
  line_id: string | null;
  line_name: string | null;
  created_at: string | null;
  almox_supplied_at: string | null;
  almox_supplied_auto: boolean | null;
  production_started_at: string | null;
  completed_at: string | null;
  order_finished_at: string | null;
  invoiced_at: string | null;
};

export const ETAPAS = [
  { key: "ate_abastecer", label: "Entrada → Abastecido" },
  { key: "abastecido_inicio", label: "Abastecido → Início" },
  { key: "producao", label: "Produção (Início → Fim)" },
  { key: "fim_pedido", label: "Fim do item → Pedido finalizado" },
  { key: "pedido_faturado", label: "Pedido finalizado → Faturado" },
  { key: "total_item", label: "Total: Entrada → Item pronto" },
] as const;

export type EtapaKey = (typeof ETAPAS)[number]["key"];

export type EstatEtapa = { media: number | null; mediana: number | null; n: number };

export type GrupoTempos = {
  line_id: string | null;
  line_name: string;
  itens: number;
  etapas: Record<EtapaKey, EstatEtapa>;
};

export type TemposResultado = {
  geral: GrupoTempos;
  porLinha: GrupoTempos[];
  porMes: { mes: string; media: number | null; n: number }[];
  adesaoInicio: { finalizados: number; comInicio: number; percentual: number | null };
};

const DIA_MS = 86_400_000;

function ms(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : null;
}

/** Dias entre duas datas; null se faltar alguma ou se o fim for antes do início. */
export function diasEntre(inicio: string | null | undefined, fim: string | null | undefined): number | null {
  const a = ms(inicio);
  const b = ms(fim);
  if (a == null || b == null || b < a) return null;
  return (b - a) / DIA_MS;
}

function r1(n: number): number {
  return Math.round(n * 10) / 10;
}

function estat(valores: number[]): EstatEtapa {
  if (valores.length === 0) return { media: null, mediana: null, n: 0 };
  const s = [...valores].sort((x, y) => x - y);
  const meio = Math.floor(s.length / 2);
  const mediana = s.length % 2 ? s[meio]! : (s[meio - 1]! + s[meio]!) / 2;
  const media = s.reduce((acc, v) => acc + v, 0) / s.length;
  return { media: r1(media), mediana: r1(mediana), n: s.length };
}

function duracoesDoItem(it: ItemTempos): Partial<Record<EtapaKey, number>> {
  const abastecido = it.almox_supplied_auto ? null : it.almox_supplied_at;
  const out: Partial<Record<EtapaKey, number>> = {};
  const put = (k: EtapaKey, v: number | null) => {
    if (v != null) out[k] = v;
  };
  put("ate_abastecer", diasEntre(it.created_at, abastecido));
  put("abastecido_inicio", diasEntre(abastecido, it.production_started_at));
  put("producao", diasEntre(it.production_started_at, it.completed_at));
  put("fim_pedido", diasEntre(it.completed_at, it.order_finished_at));
  put("total_item", diasEntre(it.created_at, it.completed_at));
  return out;
}

function agrupar(itens: ItemTempos[], lineId: string | null, lineName: string): GrupoTempos {
  const valores = Object.fromEntries(ETAPAS.map((e) => [e.key, [] as number[]])) as Record<
    EtapaKey,
    number[]
  >;
  const pedidosFaturados = new Map<string, number>();
  for (const it of itens) {
    const d = duracoesDoItem(it);
    for (const k of Object.keys(d) as EtapaKey[]) valores[k].push(d[k]!);
    // Faturamento é do pedido: conta uma vez por pedido.
    if (!pedidosFaturados.has(it.order_id)) {
      const f = diasEntre(it.order_finished_at, it.invoiced_at);
      if (f != null) pedidosFaturados.set(it.order_id, f);
    }
  }
  valores.pedido_faturado = [...pedidosFaturados.values()];
  const etapas = Object.fromEntries(
    ETAPAS.map((e) => [e.key, estat(valores[e.key])])
  ) as Record<EtapaKey, EstatEtapa>;
  return { line_id: lineId, line_name: lineName, itens: itens.length, etapas };
}

/**
 * @param itens itens FINALIZADOS (com completed_at) do período analisado
 * @param opts.inicioDesde data (ISO) em que o botão ▶ passou a existir — a adesão
 *        só conta itens finalizados a partir dela
 * @param opts.meses quantos meses mostrar na evolução mensal (padrão 6)
 * @param opts.hoje referência para os meses (testes)
 */
export function calcularTemposEtapas(
  itens: ItemTempos[],
  opts: { inicioDesde?: string; meses?: number; hoje?: Date } = {}
): TemposResultado {
  const geral = agrupar(itens, null, "Todas as linhas");

  const porLinhaMap = new Map<string, ItemTempos[]>();
  for (const it of itens) {
    const k = it.line_id ?? "";
    const list = porLinhaMap.get(k) ?? [];
    list.push(it);
    porLinhaMap.set(k, list);
  }
  const porLinha = [...porLinhaMap.entries()]
    .map(([k, list]) =>
      agrupar(list, k || null, list[0]?.line_name?.trim() || (k ? "Linha sem nome" : "Sem linha"))
    )
    .sort((a, b) => b.itens - a.itens);

  const nMeses = opts.meses ?? 6;
  const hoje = opts.hoje ?? new Date();
  const meses: string[] = [];
  for (let i = nMeses - 1; i >= 0; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    meses.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  const porMesVals = new Map<string, number[]>(meses.map((m) => [m, []]));
  for (const it of itens) {
    const t = diasEntre(it.created_at, it.completed_at);
    if (t == null || !it.completed_at) continue;
    const d = new Date(it.completed_at);
    const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    porMesVals.get(m)?.push(t);
  }
  const porMes = meses.map((mes) => {
    const e = estat(porMesVals.get(mes) ?? []);
    return { mes, media: e.media, n: e.n };
  });

  const desde = ms(opts.inicioDesde);
  const elegiveis = itens.filter((it) => {
    const c = ms(it.completed_at);
    return c != null && (desde == null || c >= desde);
  });
  const comInicio = elegiveis.filter((it) => !!it.production_started_at).length;
  const adesaoInicio = {
    finalizados: elegiveis.length,
    comInicio,
    percentual: elegiveis.length ? Math.round((comInicio / elegiveis.length) * 100) : null,
  };

  return { geral, porLinha, porMes, adesaoInicio };
}
