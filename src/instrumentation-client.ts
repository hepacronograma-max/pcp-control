import * as Sentry from "@sentry/nextjs";

/**
 * Monitoramento de erros no navegador (Sentry).
 * Só liga se NEXT_PUBLIC_SENTRY_DSN estiver configurado na Vercel;
 * sem ele (ex.: no seu PC) não envia nada.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || "development",
  // Não envia dados dos usuários (IP, cookies, cabeçalhos, corpo das requisições).
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
  },
  // Só uma amostra pequena de desempenho, para não estourar o plano grátis.
  tracesSampleRate: 0.05,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
