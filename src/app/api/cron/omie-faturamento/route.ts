import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { syncOmieInvoicedShippingLists } from "@/lib/omie/sync-invoiced-shipping";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Faturamento automático: faz o mesmo que o botão "Atualizar do Omie" da tela
 * Faturamento — pedidos faturados no Omie passam sozinhos para "Faturado".
 *
 * Chamado de tempos em tempos pelo agendador do Supabase (pg_cron + pg_net),
 * com o cabeçalho `x-cron-secret` = OMIE_CRON_SECRET (variável na Vercel).
 * Cada chamada consulta até 30 pedidos (limite do Omie); o que sobrar entra na próxima.
 */
async function handle(request: NextRequest) {
  const secret = process.env.OMIE_CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ ok: false, error: "OMIE_CRON_SECRET não configurado" }, { status: 503 });
  }
  const key =
    request.headers.get("x-cron-secret") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (key !== secret) {
    return NextResponse.json({ ok: false, error: "Não autorizado" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const { data: companies, error } = await admin.from("companies").select("id");
  if (error) {
    console.error("[cron/omie-faturamento] empresas:", error.message);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const resultados: {
    companyId: string;
    checked: number;
    marked: number;
    nfeFilled: number;
    remaining: number;
    errors: string[];
  }[] = [];
  for (const c of companies ?? []) {
    try {
      const r = await syncOmieInvoicedShippingLists(admin, c.id as string);
      if (!r.configured) {
        return NextResponse.json({ ok: false, error: "Omie não configurado" }, { status: 503 });
      }
      resultados.push({
        companyId: c.id as string,
        checked: r.checked,
        marked: r.marked,
        nfeFilled: r.nfeFilled,
        remaining: r.remaining,
        errors: r.errors,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[cron/omie-faturamento]", c.id, msg);
      resultados.push({ companyId: c.id as string, checked: 0, marked: 0, nfeFilled: 0, remaining: 0, errors: [msg] });
    }
  }
  return NextResponse.json({ ok: true, resultados });
}

export async function GET(request: NextRequest) {
  return handle(request);
}

export async function POST(request: NextRequest) {
  return handle(request);
}
