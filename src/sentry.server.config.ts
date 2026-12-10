import * as Sentry from "@sentry/nextjs";

/** Monitoramento de erros nas rotas /api e páginas do servidor (Node). */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.VERCEL_ENV || "development",
  // Não envia dados dos usuários (IP, cookies, cabeçalhos, corpo das requisições).
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
  },
  tracesSampleRate: 0.05,
});
