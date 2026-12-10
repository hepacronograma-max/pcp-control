import { createServerSupabaseClient } from "@/lib/supabase/server";
import { selectAllPages, selectInChunks } from "@/lib/supabase/select-in-chunks";
import { calcularTemposEtapas, type ItemTempos } from "@/lib/kpi/tempos-etapas";
import { hasPermission } from "@/lib/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

/** Dia em que o botão ▶ (início real) entrou em produção — base da adesão. */
const INICIO_BOTAO_INICIAR = "2026-12-10T00:00:00-03:00";

/** Janela analisada: itens finalizados nos últimos N dias (padrão 180). */
const DIAS_PADRAO = 180;

type ItemRow = {
  id: string;
  order_id: string;
  line_id: string | null;
  almox_supplied_at: string | null;
  almox_supplied_auto: boolean | null;
  production_started_at: string | null;
  completed_at: string | null;
  order:
    | { company_id: string; created_at: string | null; finished_at: string | null }
    | { company_id: string; created_at: string | null; finished_at: string | null }[]
    | null;
};

function one<T>(v: T | T[] | null | undefined): T | null {
  if (Array.isArray(v)) return v[0] ?? null;
  return v ?? null;
}

export async function GET(request: NextRequest) {
  const companyId = request.nextUrl.searchParams.get("companyId");
  if (!companyId) {
    return NextResponse.json({ error: "companyId required" }, { status: 400 });
  }
  const diasParam = Number(request.nextUrl.searchParams.get("dias"));
  const dias = Number.isFinite(diasParam) && diasParam >= 7 && diasParam <= 730 ? diasParam : DIAS_PADRAO;

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "not authenticated" }, { status: 401 });
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("company_id, role, extra_roles")
    .eq("id", user.id)
    .single();
  if (!profile?.company_id) {
    return NextResponse.json({ error: "no company" }, { status: 403 });
  }
  if (companyId !== profile.company_id && profile.role !== "super_admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (!hasPermission(profile, "viewSettings")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const desde = new Date(Date.now() - dias * 86_400_000).toISOString();

  // Nomes das linhas à parte: embutir production_lines na consulta de itens falha
  // ("more than one relationship was found for order_items and production_lines").
  const { data: linhas } = await supabase
    .from("production_lines")
    .select("id, name")
    .eq("company_id", companyId);
  const nomeLinha = new Map<string, string>(
    (linhas ?? []).map((l) => [l.id as string, (l.name as string) ?? ""])
  );

  const { data: rows, error: itemsErr } = await selectAllPages<ItemRow>((from, to) =>
    supabase
      .from("order_items")
      .select(
        "id, order_id, line_id, almox_supplied_at, almox_supplied_auto, production_started_at, completed_at, order:orders!inner(company_id, created_at, finished_at)"
      )
      .eq("order.company_id", companyId)
      .not("completed_at", "is", null)
      .gte("completed_at", desde)
      .order("id")
      .range(from, to) as unknown as PromiseLike<{ data: ItemRow[] | null; error: { message: string } | null }>
  );
  if (itemsErr) {
    console.error("[kpi-tempos] itens:", itemsErr.message);
    return NextResponse.json({ error: itemsErr.message }, { status: 500 });
  }

  const orderIds = [...new Set(rows.map((r) => r.order_id).filter(Boolean))];
  const { data: listas, error: listErr } = await selectInChunks<{
    order_id: string;
    invoiced_at: string | null;
  }>(orderIds, (ids, from, to) =>
    supabase
      .from("shipping_lists")
      .select("order_id, invoiced_at")
      .in("order_id", ids)
      .order("order_id")
      .range(from, to)
  );
  if (listErr) {
    // Sem a coluna/tabela de faturamento: segue sem essa etapa.
    console.error("[kpi-tempos] faturamento:", listErr.message);
  }
  const faturadoPorPedido = new Map<string, string>();
  for (const l of listas) {
    if (l.invoiced_at) faturadoPorPedido.set(l.order_id, l.invoiced_at);
  }

  const itens: ItemTempos[] = rows.map((r) => ({
    item_id: r.id,
    order_id: r.order_id,
    line_id: r.line_id,
    line_name: r.line_id ? nomeLinha.get(r.line_id) ?? null : null,
    // order_items não tem created_at: a entrada é quando o pedido entrou no PCP.
    created_at: one(r.order)?.created_at ?? null,
    almox_supplied_at: r.almox_supplied_at,
    almox_supplied_auto: r.almox_supplied_auto,
    production_started_at: r.production_started_at,
    completed_at: r.completed_at,
    order_finished_at: one(r.order)?.finished_at ?? null,
    invoiced_at: faturadoPorPedido.get(r.order_id) ?? null,
  }));

  const resultado = calcularTemposEtapas(itens, { inicioDesde: INICIO_BOTAO_INICIAR });
  return NextResponse.json({ dias, ...resultado });
}
