# Rotas com service role (admin) — revisão Fase 1

Todas devem exigir sessão Supabase **ou** cookie local dev (não produção), exceto cleanup.

| Rota | Auth |
|------|------|
| `/api/cleanup` | `CLEANUP_SECRET` + header `x-cleanup-key` |
| `/api/company-data` | Sessão |
| `/api/comercial-orders` | Sessão |
| `/api/purchase-orders` | Sessão |
| `/api/import-backup` | Sessão |
| `/api/import-pdf` | Sessão |
| `/api/import-purchase-pdf` | Sessão |
| `/api/order-items/*` | Sessão |
| `/api/production-lines` | Sessão |
| `/api/company-settings` | Sessão |
| `/api/company-logo` | Sessão |
| `/api/user-preferences` | Sessão |
| `/api/effective-company` | Sessão |
| `/api/compras-dashboard` | Sessão |
| `/api/users` | Sessão |
| `/api/audit-log` | Sessão + `viewSettings` (RLS audit_log) |

Middleware redireciona APIs não listadas na allowlist para login se sem sessão.
