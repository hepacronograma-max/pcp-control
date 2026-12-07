/**
 * Login local (admin@local, /entrar, cookie pcp-local-auth) só no PC do desenvolvedor,
 * rodando `npm run dev`. Nunca em nenhum ambiente da Vercel (produção ou preview),
 * nem em `next start` — e nenhuma variável de ambiente consegue religar isso lá.
 *
 * Motivo: com o login local ligado, várias rotas /api pulam a checagem de sessão.
 * Antes, a variável PCP_ALLOW_LOCAL_AUTH=1 na Vercel abriria o sistema inteiro.
 */
export function allowLocalAuth(): boolean {
  if (process.env.VERCEL) return false;
  if (process.env.NODE_ENV !== "development") return false;
  return process.env.PCP_DISABLE_LOCAL_AUTH !== "1";
}

/** Uso em componentes client: só em `npm run dev` e no próprio PC (localhost). */
export function allowLocalAuthClient(): boolean {
  if (process.env.NODE_ENV !== "development") return false;
  if (typeof window === "undefined") return false;
  const h = window.location.hostname;
  return h === "localhost" || h === "127.0.0.1";
}
