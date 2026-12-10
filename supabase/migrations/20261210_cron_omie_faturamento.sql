-- Faturamento automático do Omie: a cada 15 min, de segunda a sábado,
-- das 7h às 19h (horário de Brasília = 10h–22h UTC), o Supabase chama
-- /api/cron/omie-faturamento, que move para "Faturado" os pedidos já faturados no Omie.
--
-- ANTES de rodar este arquivo, guardar o segredo no Vault (uma vez só), com o MESMO
-- valor da variável OMIE_CRON_SECRET na Vercel:
--   select vault.create_secret('<valor>', 'pcp_omie_cron_secret');
-- O valor nunca fica escrito aqui nem no repositório.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Recria o agendamento se já existir (rodar de novo é seguro).
select cron.unschedule(jobid)
from cron.job
where jobname = 'pcp-omie-faturamento';

select cron.schedule(
  'pcp-omie-faturamento',
  '*/15 10-22 * * 1-6',
  $$
  select net.http_get(
    url := 'https://pcp-control.vercel.app/api/cron/omie-faturamento',
    headers := jsonb_build_object(
      'x-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'pcp_omie_cron_secret')
    ),
    timeout_milliseconds := 60000
  );
  $$
);

-- Conferir: select * from cron.job where jobname = 'pcp-omie-faturamento';
-- Últimas execuções: select status, return_message, start_time
--   from cron.job_run_details order by start_time desc limit 10;
-- Respostas da Vercel: select status_code, content::text, created
--   from net._http_response order by created desc limit 10;
