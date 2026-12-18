create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
select cron.schedule('hgv-notificar-atualizacoes','*/30 * * * *',$job$
  select net.http_post(
    url:='https://avnozavigfpptkupzhfq.supabase.co/functions/v1/curativo-atualizacoes',
    headers:=jsonb_build_object('Content-Type','application/json','x-hgv-cron',(select s.decrypted_secret from vault.decrypted_secrets s join hgv_private.push_config c on c.cron_secret=s.id where c.id)),
    body:='{}'::jsonb,timeout_milliseconds:=90000
  );
$job$);