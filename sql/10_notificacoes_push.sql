-- Web Push: subscriptions and VAPID keys stay in private schema/Vault.
create table hgv_private.push_config (
  id boolean primary key default true check (id),
  cron_secret uuid not null,
  vapid_secret uuid,
  vapid_public text
);
insert into hgv_private.push_config (id,cron_secret)
values(true,vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'hgv_cron_push_token'));
create table hgv_private.push_dispositivos(
  endpoint text primary key check(length(endpoint)<=2048),
  usuario uuid not null references auth.users(id) on delete cascade,
  chave text not null check(length(chave) between 80 and 100),
  segredo text not null check(length(segredo) between 20 and 30),
  ultima_versao text not null check(ultima_versao ~ '^\d{4}\.\d{2}\.\d{2}\.\d+$'),
  atualizado_em timestamptz not null default now()
);
create index hgv_push_usuario on hgv_private.push_dispositivos(usuario);
alter table hgv_private.push_config enable row level security;
alter table hgv_private.push_dispositivos enable row level security;
revoke all on hgv_private.push_config,hgv_private.push_dispositivos from public,anon,authenticated;
grant usage on schema hgv_private to service_role;
create function hgv_private.push_backend(p_acao text,p_dados jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare cfg hgv_private.push_config%rowtype; uid uuid; ep text; v text; old hgv_private.push_dispositivos%rowtype;
begin
 if p_acao in ('config','init') then
   select * into cfg from hgv_private.push_config where id for update;
   if p_acao='init' and cfg.vapid_secret is null then
     if length(p_dados->>'privateKey') <> 43 or length(p_dados->>'publicKey') <> 87 then raise exception 'Invalid VAPID keys'; end if;
     update hgv_private.push_config set vapid_secret=vault.create_secret(p_dados->>'privateKey','hgv_vapid_push_private'),vapid_public=p_dados->>'publicKey' where id returning * into cfg;
   end if;
   return jsonb_build_object('cronToken',(select decrypted_secret from vault.decrypted_secrets where id=cfg.cron_secret),'publicKey',cfg.vapid_public,'privateKey',(select decrypted_secret from vault.decrypted_secrets where id=cfg.vapid_secret));
 end if;
 if p_acao='pending' then
   v:=p_dados->>'version';
   if v is null or v !~ '^\d{4}\.\d{2}\.\d{2}\.\d+$' then raise exception 'Invalid version'; end if;
   return coalesce((select jsonb_agg(to_jsonb(x)) from (select d.endpoint,d.usuario,d.chave,d.segredo from hgv_private.push_dispositivos d join public.profissionais_autorizados a on a.user_id=d.usuario join auth.users u on u.id=d.usuario where u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()) and string_to_array(d.ultima_versao,'.')::int[] < string_to_array(v,'.')::int[] order by d.atualizado_em limit 30)x),'[]'::jsonb);
 end if;
 uid:=(p_dados->>'uid')::uuid; ep:=p_dados->>'endpoint';
 if uid is null then raise exception 'Missing user';end if;
 if p_acao='authorized' then
   return to_jsonb(exists(select 1 from public.profissionais_autorizados a join auth.users u on u.id=a.user_id where a.user_id=uid and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())));
 elsif p_acao='subscribe' then
   if not exists(select 1 from public.profissionais_autorizados a join auth.users u on u.id=a.user_id where a.user_id=uid and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())) then raise exception 'Access denied';end if;
   perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
   select * into old from hgv_private.push_dispositivos where endpoint=ep for update;
   if found and old.usuario<>uid and (old.chave is distinct from p_dados->>'p256dh' or old.segredo is distinct from p_dados->>'auth') then raise exception 'Device in use';end if;
   if not exists(select 1 from hgv_private.push_dispositivos where endpoint=ep and usuario=uid) and (select count(*) from hgv_private.push_dispositivos where usuario=uid)>=10 then raise exception 'Device limit';end if;
   insert into hgv_private.push_dispositivos(endpoint,usuario,chave,segredo,ultima_versao) values(ep,uid,p_dados->>'p256dh',p_dados->>'auth',p_dados->>'version')
   on conflict(endpoint) do update set usuario=excluded.usuario,chave=excluded.chave,segredo=excluded.segredo,ultima_versao=excluded.ultima_versao,atualizado_em=now();
 elsif p_acao in ('remove','gone') then
   delete from hgv_private.push_dispositivos where endpoint=ep and usuario=uid;
 elsif p_acao='sent' then
   update hgv_private.push_dispositivos set ultima_versao=p_dados->>'version',atualizado_em=now() where endpoint=ep and usuario=uid;
 else raise exception 'Unknown action';
 end if;
 return 'true'::jsonb;
end$$;
create function public.hgv_push_backend(p_acao text,p_dados jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path=pg_catalog as $$ select hgv_private.push_backend(p_acao,p_dados) $$;
revoke all on function hgv_private.push_backend(text,jsonb),public.hgv_push_backend(text,jsonb) from public,anon,authenticated;
grant execute on function hgv_private.push_backend(text,jsonb),public.hgv_push_backend(text,jsonb) to service_role;
