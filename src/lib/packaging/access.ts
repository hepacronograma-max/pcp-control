import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolvePrimaryCompanyId } from "@/lib/supabase/resolve-primary-company";
import { hasPermission } from "@/lib/utils/permissions";
import { isUuid } from "@/lib/utils/is-uuid";

export type PackagingAccessOk = { ok: true; admin: SupabaseClient };
export type PackagingAccessErr = { ok: false; error: string; status: number };

/**
 * Autentica o pedido e garante que `companyId` é a empresa do usuário.
 * `requireSettings` restringe a manager/super_admin (CRUD em Configurações).
 */
export async function assertPackagingCompanyAccess(
  companyIdParam: string | null,
  opts: { requireSettings?: boolean } = {}
): Promise<PackagingAccessOk | PackagingAccessErr> {
  if (!companyIdParam || !isUuid(companyIdParam)) {
    return { ok: false, error: "companyId inválido", status: 400 };
  }

  let admin: SupabaseClient;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return { ok: false, error: "Servidor sem Supabase", status: 503 };
  }


  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Não autenticado", status: 401 };
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("company_id, role, extra_roles")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return { ok: false, error: "Sem permissão", status: 403 };
  }
  if (opts.requireSettings && !hasPermission(profile, "managePackagingBoxes")) {
    return { ok: false, error: "Sem permissão", status: 403 };
  }

  let resolved = profile.company_id as string | null;
  if (resolved === "local-company") {
    resolved = await resolvePrimaryCompanyId(admin);
  }
  if (!resolved || resolved !== companyIdParam) {
    return { ok: false, error: "Empresa inválida", status: 403 };
  }

  return { ok: true, admin };
}
