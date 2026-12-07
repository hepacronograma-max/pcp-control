import type { Profile, ProductionLine, UserRole } from "@/lib/types/database";
import { parseExtraRoles, type StaffPosition } from "@/lib/utils/permissions";

export const LOCAL_USERS_KEY = "pcp-local-users";

type StaffLocalRole = StaffPosition;

/**
 * Usuários do modo demo (só desenvolvimento, no navegador).
 * Senhas NÃO são mais guardadas aqui: o login do modo demo usa apenas
 * PCP_LOCAL_DEV_EMAIL / PCP_LOCAL_DEV_PASSWORD do servidor.
 */
export interface LocalUser extends Omit<Profile, "id"> {
  id: string;
  /** Legado: versões antigas gravavam a senha em texto. Apagada ao ler. */
  password?: string;
  line_ids: string[];
}

export function getLocalUsers(): LocalUser[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_USERS_KEY);
    const users: LocalUser[] = raw ? JSON.parse(raw) : [];
    // Limpa senhas antigas gravadas em texto no navegador.
    if (users.some((u) => "password" in u)) {
      const cleaned = users.map(({ password: _, ...u }) => u as LocalUser);
      window.localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(cleaned));
      return cleaned;
    }
    return users;
  } catch {
    return [];
  }
}

function setLocalUsers(users: LocalUser[]) {
  window.localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
}

export function getLocalUsersAsProfiles(companyId: string): Profile[] {
  return getLocalUsers()
    .filter((u) => u.company_id === companyId && u.is_active)
    .map(({ password: _, line_ids: __, ...p }) => p);
}

/**
 * Utilizadores locais elegíveis para «Atribuir para» em tarefas.
 * - Primeiro: `company_id` igual ao `companyId` efetivo (UUID da empresa).
 * - Se vazio: utilizadores com `company_id === "local-company"` (comum após sync do perfil sem atualizar a lista local).
 * - Se ainda vazio: todos os ativos (modo mono-empresa / localhost).
 */
export function getAssignableLocalProfiles(companyId: string): Profile[] {
  const active = getLocalUsers().filter((u) => u.is_active);
  const unwrap = (u: LocalUser) => {
    const { password: _, line_ids: __, ...p } = u;
    return p;
  };

  const exact = active.filter((u) => u.company_id === companyId);
  if (exact.length > 0) return exact.map(unwrap);

  const legacy = active.filter((u) => u.company_id === "local-company");
  if (legacy.length > 0) return legacy.map(unwrap);

  if (active.length > 0) return active.map(unwrap);

  return [];
}

export function createLocalUser(data: {
  fullName: string;
  email: string;
  /** Ignorada: senha não é mais guardada no navegador. */
  password?: string;
  role: StaffLocalRole;
  extraRoles?: string[];
  companyId: string;
  lineIds: string[];
}): LocalUser {
  const users = getLocalUsers();
  const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const now = new Date().toISOString();
  const newUser: LocalUser = {
    id,
    company_id: data.companyId,
    full_name: data.fullName.trim(),
    email: data.email.trim(),
    role: data.role,
    extra_roles: parseExtraRoles(data.extraRoles, data.role) as UserRole[],
    is_active: true,
    created_at: now,
    updated_at: now,
    line_ids: data.lineIds ?? [],
  };
  users.push(newUser);
  setLocalUsers(users);
  return newUser;
}

export function toggleLocalUserActive(userId: string, active: boolean): boolean {
  const users = getLocalUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0) return false;
  users[idx].is_active = active;
  users[idx].updated_at = new Date().toISOString();
  setLocalUsers(users);
  return true;
}

export function updateLocalUser(
  userId: string,
  data: {
    fullName?: string;
    email?: string;
    password?: string;
    role?: StaffLocalRole;
    extraRoles?: string[];
    lineIds?: string[];
  }
): boolean {
  const users = getLocalUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0) return false;
  if (data.fullName !== undefined) users[idx].full_name = data.fullName.trim();
  if (data.email !== undefined) users[idx].email = data.email.trim();
  if (data.role !== undefined) users[idx].role = data.role;
  if (data.extraRoles !== undefined) {
    users[idx].extra_roles = parseExtraRoles(
      data.extraRoles,
      data.role ?? users[idx].role
    ) as UserRole[];
  }
  if (data.lineIds !== undefined) users[idx].line_ids = data.lineIds;
  users[idx].updated_at = new Date().toISOString();
  setLocalUsers(users);
  return true;
}

export function deleteLocalUser(userId: string): boolean {
  const users = getLocalUsers();
  const filtered = users.filter((u) => u.id !== userId);
  if (filtered.length === users.length) return false;
  setLocalUsers(filtered);
  return true;
}

export function getOperatorLineIdsForLocalUser(userId: string): string[] {
  const users = getLocalUsers();
  const user = users.find((u) => u.id === userId);
  return user?.line_ids ?? [];
}

export function getLocalUserWithLines(
  companyId: string,
  allLines: ProductionLine[]
): (Profile & { lines: ProductionLine[] })[] {
  const users = getLocalUsers().filter((u) => u.company_id === companyId);
  return users.map((u) => {
    const { password: _, line_ids, ...p } = u;
    const lines = line_ids
      .map((id) => allLines.find((l) => l.id === id))
      .filter(Boolean) as ProductionLine[];
    return { ...p, lines };
  });
}
