-- Estilo SSA: curtidas, seguir, pedidos de conversa, chat, bloqueio e denúncias
-- Rode no Supabase: SQL Editor > cole este arquivo inteiro > Run
-- Regras de segurança:
--   * chat só entre dois perfis aprovados, depois que quem recebeu o pedido aceita;
--   * qualquer lado pode bloquear a qualquer momento, e isso fecha a conversa;
--   * ninguém lê mensagens de conversas das quais não participa;
--   * denúncias guardam uma cópia das últimas mensagens para o admin analisar.

-- ---------- Perfil: aceitar ou não pedidos de conversa ----------
alter table public.profiles add column if not exists aceita_pedidos boolean not null default true;
grant update (aceita_pedidos) on public.profiles to authenticated;

-- ---------- Tabelas ----------
create table if not exists public.curtidas (
  user_id uuid not null references auth.users on delete cascade,
  foto_id uuid not null references public.fotos on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (user_id, foto_id)
);
create index if not exists curtidas_foto_idx on public.curtidas (foto_id);

create table if not exists public.seguidores (
  seguidor_id uuid not null references auth.users on delete cascade,
  seguido_id uuid not null references public.profiles on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (seguidor_id, seguido_id),
  check (seguidor_id <> seguido_id)
);
create index if not exists seguidores_seguido_idx on public.seguidores (seguido_id);

create table if not exists public.conexoes (
  id uuid primary key default gen_random_uuid(),
  de_id uuid not null references public.profiles on delete cascade,
  para_id uuid not null references public.profiles on delete cascade,
  status text not null default 'pendente' check (status in ('pendente', 'aceita', 'recusada', 'bloqueada')),
  criado_em timestamptz not null default now(),
  respondido_em timestamptz,
  lido_de_em timestamptz not null default now(),
  lido_para_em timestamptz not null default now(),
  check (de_id <> para_id)
);
create unique index if not exists conexoes_par_idx on public.conexoes (least(de_id, para_id), greatest(de_id, para_id));
create index if not exists conexoes_para_idx on public.conexoes (para_id, status);

create table if not exists public.mensagens (
  id bigint generated always as identity primary key,
  conexao_id uuid not null references public.conexoes on delete cascade,
  autor_id uuid not null references auth.users on delete cascade,
  texto text not null check (char_length(texto) between 1 and 1000),
  criado_em timestamptz not null default now()
);
create index if not exists mensagens_conexao_idx on public.mensagens (conexao_id, id);
create index if not exists mensagens_autor_idx on public.mensagens (autor_id, criado_em);

create table if not exists public.bloqueios (
  quem_id uuid not null references auth.users on delete cascade,
  bloqueado_id uuid not null references auth.users on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (quem_id, bloqueado_id),
  check (quem_id <> bloqueado_id)
);
create index if not exists bloqueios_bloqueado_idx on public.bloqueios (bloqueado_id);

create table if not exists public.denuncias (
  id bigint generated always as identity primary key,
  denunciante_id uuid references auth.users on delete set null,
  denunciado_id uuid not null references auth.users on delete cascade,
  motivo text not null check (motivo in ('assedio', 'falso', 'menor', 'conteudo', 'spam', 'outro')),
  detalhe text check (char_length(detalhe) <= 500),
  trecho jsonb,
  status text not null default 'aberta' check (status in ('aberta', 'resolvida')),
  criado_em timestamptz not null default now(),
  resolvido_em timestamptz
);
create index if not exists denuncias_status_idx on public.denuncias (status, criado_em);

alter table public.curtidas enable row level security;
alter table public.seguidores enable row level security;
alter table public.conexoes enable row level security;
alter table public.mensagens enable row level security;
alter table public.bloqueios enable row level security;
alter table public.denuncias enable row level security;

-- Tudo passa pelas funções abaixo. A única leitura direta é a de mensagens, protegida pela regra de participante.
revoke all on public.curtidas, public.seguidores, public.conexoes, public.mensagens, public.bloqueios, public.denuncias
  from anon, authenticated;
grant select on public.mensagens to authenticated;

-- ---------- Funções auxiliares ----------
create or replace function public.perfil_aprovado(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = p_id and status = 'aprovado');
$$;

create or replace function public.bloqueio_entre(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.bloqueios
    where (quem_id = p_a and bloqueado_id = p_b) or (quem_id = p_b and bloqueado_id = p_a)
  );
$$;

-- Verdadeiro só para os dois participantes de uma conversa aberta
create or replace function public.participa_conversa(p_conexao uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conexoes c
    where c.id = p_conexao and c.status = 'aceita'
      and auth.uid() in (c.de_id, c.para_id)
      and public.perfil_aprovado(c.de_id) and public.perfil_aprovado(c.para_id)
      and not public.bloqueio_entre(c.de_id, c.para_id)
  );
$$;

drop policy if exists "participantes leem mensagens" on public.mensagens;
create policy "participantes leem mensagens" on public.mensagens
  for select to authenticated using (public.participa_conversa(conexao_id));

-- ---------- Curtidas ----------
create or replace function public.curtir_foto(p_foto uuid)
returns table (curti boolean, total integer)
language plpgsql volatile security definer set search_path = public as $$
declare
  v_eu uuid := auth.uid();
  v_dono uuid;
begin
  if v_eu is null then raise exception 'Entre para curtir'; end if;
  select f.profile_id into v_dono from public.fotos f
    join public.profiles p on p.id = f.profile_id and p.status = 'aprovado'
    where f.id = p_foto;
  if v_dono is null then raise exception 'Foto indisponível'; end if;
  if v_dono = v_eu then raise exception 'Você não pode curtir seu próprio look'; end if;

  if exists (select 1 from public.curtidas where user_id = v_eu and foto_id = p_foto) then
    delete from public.curtidas where user_id = v_eu and foto_id = p_foto;
    curti := false;
  else
    insert into public.curtidas (user_id, foto_id) values (v_eu, p_foto);
    curti := true;
  end if;
  select count(*)::integer into total from public.curtidas where foto_id = p_foto;
  return next;
end;
$$;

create or replace function public.curtidas_perfil(p_profile uuid)
returns table (foto_id uuid, total integer, curti boolean)
language sql stable security definer set search_path = public as $$
  select f.id,
    (select count(*)::integer from public.curtidas c where c.foto_id = f.id),
    exists (select 1 from public.curtidas c where c.foto_id = f.id and c.user_id = auth.uid())
  from public.fotos f
  join public.profiles p on p.id = f.profile_id and (p.status = 'aprovado' or p.id = auth.uid())
  where f.profile_id = p_profile;
$$;

-- ---------- Seguir ----------
create or replace function public.seguir(p_profile uuid)
returns boolean language plpgsql volatile security definer set search_path = public as $$
declare v_eu uuid := auth.uid();
begin
  if v_eu is null then raise exception 'Entre para seguir'; end if;
  if v_eu = p_profile then raise exception 'Você não pode seguir a si mesmo'; end if;
  if not public.perfil_aprovado(p_profile) then raise exception 'Perfil indisponível'; end if;
  if exists (select 1 from public.seguidores where seguidor_id = v_eu and seguido_id = p_profile) then
    delete from public.seguidores where seguidor_id = v_eu and seguido_id = p_profile;
    return false;
  end if;
  if public.bloqueio_entre(v_eu, p_profile) then raise exception 'Não é possível seguir este perfil'; end if;
  insert into public.seguidores (seguidor_id, seguido_id) values (v_eu, p_profile);
  return true;
end;
$$;

create or replace function public.quem_sigo()
returns table (id uuid, nome text, instagram text, bairro text, capa text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome, p.instagram, p.bairro,
    (select f.caminho from public.fotos f where f.profile_id = p.id order by f.criado_em limit 1)
  from public.seguidores s
  join public.profiles p on p.id = s.seguido_id and p.status = 'aprovado'
  where s.seguidor_id = auth.uid()
  order by s.criado_em desc;
$$;

-- ---------- O que eu vejo na página de um perfil ----------
-- conexao: null (pode pedir), 'enviado', 'recebido', 'aceita', 'fechado' (não aceita pedidos), 'bloqueei'
create or replace function public.social_perfil(p_profile uuid)
returns table (seguidores integer, sigo boolean, conexao text, conexao_id uuid, eu_aprovado boolean)
language plpgsql stable security definer set search_path = public as $$
declare
  v_eu uuid := auth.uid();
  c public.conexoes;
begin
  seguidores := (select count(*)::integer from public.seguidores s where s.seguido_id = p_profile);
  sigo := v_eu is not null and exists (select 1 from public.seguidores s where s.seguidor_id = v_eu and s.seguido_id = p_profile);
  eu_aprovado := v_eu is not null and public.perfil_aprovado(v_eu);
  conexao := null;
  conexao_id := null;

  if v_eu is not null and v_eu <> p_profile then
    select * into c from public.conexoes x
      where least(x.de_id, x.para_id) = least(v_eu, p_profile)
        and greatest(x.de_id, x.para_id) = greatest(v_eu, p_profile);

    if exists (select 1 from public.bloqueios b where b.quem_id = v_eu and b.bloqueado_id = p_profile) then
      conexao := 'bloqueei';
    elsif exists (select 1 from public.bloqueios b where b.quem_id = p_profile and b.bloqueado_id = v_eu) then
      conexao := 'fechado';
    elsif c.id is not null and c.status = 'aceita' then
      conexao := 'aceita'; conexao_id := c.id;
    elsif c.id is not null and c.de_id = v_eu and c.status in ('pendente', 'recusada') then
      conexao := 'enviado';
    elsif c.id is not null and c.para_id = v_eu and c.status = 'pendente' then
      conexao := 'recebido'; conexao_id := c.id;
    elsif not coalesce((select p.aceita_pedidos from public.profiles p where p.id = p_profile), false) then
      conexao := 'fechado';
    end if;
  end if;
  return next;
end;
$$;

-- ---------- Pedidos de conversa ----------
create or replace function public.pedir_conexao(p_para uuid)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  v_eu uuid := auth.uid();
  c public.conexoes;
  limite_diario constant integer := 20;
begin
  if v_eu is null then raise exception 'Entre para pedir uma conversa'; end if;
  if v_eu = p_para then raise exception 'Você não pode conversar consigo mesmo'; end if;
  if not public.perfil_aprovado(v_eu) then
    raise exception 'Para conversar, você precisa de um perfil aprovado. Crie o seu em Meu perfil.';
  end if;
  if not public.perfil_aprovado(p_para)
     or public.bloqueio_entre(v_eu, p_para)
     or not (select aceita_pedidos from public.profiles where id = p_para) then
    raise exception 'Este perfil não está recebendo pedidos de conversa';
  end if;

  select * into c from public.conexoes x
    where least(x.de_id, x.para_id) = least(v_eu, p_para)
      and greatest(x.de_id, x.para_id) = greatest(v_eu, p_para)
    for update;

  if c.id is not null then
    if c.status = 'aceita' then return 'aceita'; end if;
    if c.de_id = v_eu then return 'enviado'; end if;  -- já pedi (pendente ou recusado: não revela)
    if c.status = 'pendente' then                    -- a outra pessoa já tinha me pedido: vira match
      update public.conexoes set status = 'aceita', respondido_em = now() where id = c.id;
      return 'aceita';
    end if;
    -- eu tinha recusado e agora quero conversar: vira um pedido meu
    update public.conexoes
      set de_id = v_eu, para_id = p_para, status = 'pendente', criado_em = now(), respondido_em = null
      where id = c.id;
    return 'enviado';
  end if;

  if (select count(*) from public.conexoes where de_id = v_eu and criado_em > now() - interval '1 day') >= limite_diario then
    raise exception 'Você atingiu o limite de % pedidos por dia', limite_diario;
  end if;

  insert into public.conexoes (de_id, para_id) values (v_eu, p_para);
  return 'enviado';
end;
$$;

create or replace function public.responder_conexao(p_conexao uuid, p_aceitar boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  update public.conexoes
    set status = case when p_aceitar then 'aceita' else 'recusada' end,
        respondido_em = now(), lido_para_em = now()
    where id = p_conexao and para_id = auth.uid() and status = 'pendente';
  if not found then raise exception 'Pedido não encontrado'; end if;
end;
$$;

-- Lista de conversas e pedidos. tipo: 'conversa', 'recebido' ou 'enviado'
create or replace function public.minhas_conversas()
returns table (
  id uuid, tipo text, outro_id uuid, nome text, instagram text, capa text, outro_ativo boolean,
  ultima_texto text, ultima_em timestamptz, ultima_minha boolean, nao_lidas integer, criado_em timestamptz)
language sql stable security definer set search_path = public as $$
  select c.id,
    case when c.status = 'aceita' then 'conversa' when c.para_id = auth.uid() then 'recebido' else 'enviado' end,
    o.id, o.nome, o.instagram,
    (select f.caminho from public.fotos f where f.profile_id = o.id order by f.criado_em limit 1),
    (o.status = 'aprovado' and public.perfil_aprovado(auth.uid())),
    case when c.status = 'aceita' then u.texto end,
    coalesce(u.criado_em, c.respondido_em, c.criado_em),
    u.autor_id = auth.uid(),
    case when c.status = 'aceita' then (
      select count(*)::integer from public.mensagens m
      where m.conexao_id = c.id and m.autor_id <> auth.uid()
        and m.criado_em > case when c.de_id = auth.uid() then c.lido_de_em else c.lido_para_em end
    ) else 0 end,
    c.criado_em
  from public.conexoes c
  join public.profiles o on o.id = case when c.de_id = auth.uid() then c.para_id else c.de_id end
  left join lateral (
    select m.texto, m.criado_em, m.autor_id from public.mensagens m
    where m.conexao_id = c.id order by m.id desc limit 1
  ) u on true
  where auth.uid() in (c.de_id, c.para_id)
    and (c.status in ('aceita', 'pendente') or (c.status = 'recusada' and c.de_id = auth.uid()))
    and not public.bloqueio_entre(c.de_id, c.para_id)
  order by 9 desc;
$$;

-- Número para o aviso no menu: pedidos recebidos + mensagens não lidas
create or replace function public.contador_social()
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(case when tipo = 'recebido' then 1 else nao_lidas end), 0)::integer
  from public.minhas_conversas() where outro_ativo or tipo = 'recebido';
$$;

-- ---------- Mensagens ----------
create or replace function public.enviar_mensagem(p_conexao uuid, p_texto text)
returns bigint language plpgsql volatile security definer set search_path = public as $$
declare
  v_eu uuid := auth.uid();
  v_texto text := btrim(p_texto);
  v_id bigint;
begin
  if v_eu is null then raise exception 'Entre de novo para conversar'; end if;
  if v_texto is null or v_texto = '' then raise exception 'Escreva uma mensagem'; end if;
  if char_length(v_texto) > 1000 then raise exception 'Mensagem longa demais (máximo 1000 letras)'; end if;
  if not public.participa_conversa(p_conexao) then raise exception 'Esta conversa está fechada'; end if;
  if (select count(*) from public.mensagens where autor_id = v_eu and criado_em > now() - interval '1 minute') >= 20 then
    raise exception 'Calma! Muitas mensagens em pouco tempo. Espere um minuto.';
  end if;

  insert into public.mensagens (conexao_id, autor_id, texto) values (p_conexao, v_eu, v_texto) returning id into v_id;
  update public.conexoes
    set lido_de_em = case when de_id = v_eu then now() else lido_de_em end,
        lido_para_em = case when para_id = v_eu then now() else lido_para_em end
    where id = p_conexao;
  return v_id;
end;
$$;

create or replace function public.marcar_lida(p_conexao uuid)
returns void language sql volatile security definer set search_path = public as $$
  update public.conexoes
    set lido_de_em = case when de_id = auth.uid() then now() else lido_de_em end,
        lido_para_em = case when para_id = auth.uid() then now() else lido_para_em end
    where id = p_conexao and auth.uid() in (de_id, para_id);
$$;

-- ---------- Bloquear ----------
create or replace function public.bloquear(p_user uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_eu uuid := auth.uid();
begin
  if v_eu is null then raise exception 'Entre para bloquear'; end if;
  if v_eu = p_user then raise exception 'Você não pode bloquear a si mesmo'; end if;
  insert into public.bloqueios (quem_id, bloqueado_id) values (v_eu, p_user) on conflict do nothing;
  update public.conexoes set status = 'bloqueada'
    where least(de_id, para_id) = least(v_eu, p_user) and greatest(de_id, para_id) = greatest(v_eu, p_user);
  delete from public.seguidores
    where (seguidor_id = v_eu and seguido_id = p_user) or (seguidor_id = p_user and seguido_id = v_eu);
end;
$$;

create or replace function public.desbloquear(p_user uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_eu uuid := auth.uid();
begin
  delete from public.bloqueios where quem_id = v_eu and bloqueado_id = p_user;
  if not public.bloqueio_entre(v_eu, p_user) then
    -- começa do zero: a conversa antiga continua apagada para os dois
    delete from public.conexoes
      where status = 'bloqueada'
        and least(de_id, para_id) = least(v_eu, p_user) and greatest(de_id, para_id) = greatest(v_eu, p_user);
  end if;
end;
$$;

create or replace function public.meus_bloqueados()
returns table (id uuid, nome text, instagram text)
language sql stable security definer set search_path = public as $$
  select b.bloqueado_id, coalesce(p.nome, 'Perfil removido'), p.instagram
  from public.bloqueios b left join public.profiles p on p.id = b.bloqueado_id
  where b.quem_id = auth.uid()
  order by b.criado_em desc;
$$;

-- ---------- Denunciar ----------
-- Se p_conexao vier, guarda uma cópia das últimas 50 mensagens da conversa para o admin analisar.
create or replace function public.denunciar(p_denunciado uuid, p_motivo text, p_detalhe text default null, p_conexao uuid default null)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  v_eu uuid := auth.uid();
  v_trecho jsonb;
begin
  if v_eu is null then raise exception 'Entre para denunciar'; end if;
  if v_eu = p_denunciado then raise exception 'Você não pode denunciar a si mesmo'; end if;
  if p_motivo not in ('assedio', 'falso', 'menor', 'conteudo', 'spam', 'outro') then raise exception 'Escolha um motivo'; end if;
  if (select count(*) from public.denuncias where denunciante_id = v_eu and criado_em > now() - interval '1 day') >= 10 then
    raise exception 'Você já enviou muitas denúncias hoje. Nossa equipe vai analisar as que já chegaram.';
  end if;

  if p_conexao is not null then
    if not exists (
      select 1 from public.conexoes
      where id = p_conexao and v_eu in (de_id, para_id) and p_denunciado in (de_id, para_id)
    ) then raise exception 'Conversa não encontrada'; end if;
    select jsonb_agg(jsonb_build_object(
        'de', case when t.autor_id = v_eu then 'denunciante' else 'denunciado' end,
        'texto', t.texto, 'em', t.criado_em) order by t.id)
      into v_trecho
      from (select * from public.mensagens where conexao_id = p_conexao order by id desc limit 50) t;
  end if;

  insert into public.denuncias (denunciante_id, denunciado_id, motivo, detalhe, trecho)
    values (v_eu, p_denunciado, p_motivo, nullif(left(btrim(coalesce(p_detalhe, '')), 500), ''), v_trecho);
end;
$$;

-- ---------- Admin: denúncias ----------
create or replace function public.denuncias_admin(p_status text default 'aberta')
returns table (
  id bigint, motivo text, detalhe text, trecho jsonb, status text, criado_em timestamptz,
  denunciado_id uuid, denunciado_nome text, denunciado_instagram text, denunciado_status text, denuncias_contra integer,
  denunciante_nome text, denunciante_instagram text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  return query
    select d.id, d.motivo, d.detalhe, d.trecho, d.status, d.criado_em,
      d.denunciado_id, a.nome, a.instagram, a.status,
      (select count(*)::integer from public.denuncias x where x.denunciado_id = d.denunciado_id),
      b.nome, b.instagram
    from public.denuncias d
    left join public.profiles a on a.id = d.denunciado_id
    left join public.profiles b on b.id = d.denunciante_id
    where d.status = p_status
    order by d.criado_em desc
    limit 200;
end;
$$;

create or replace function public.resolver_denuncia(p_id bigint, p_suspender boolean default false)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_alvo uuid;
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  update public.denuncias set status = 'resolvida', resolvido_em = now() where id = p_id returning denunciado_id into v_alvo;
  if p_suspender and v_alvo is not null then
    update public.profiles set status = 'suspenso' where id = v_alvo;
  end if;
end;
$$;

create or replace function public.denuncias_abertas()
returns integer language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then (select count(*)::integer from public.denuncias where status = 'aberta') else 0 end;
$$;

-- ---------- Quem pode chamar cada função ----------
revoke execute on function
  public.perfil_aprovado(uuid), public.bloqueio_entre(uuid, uuid), public.participa_conversa(uuid),
  public.curtir_foto(uuid), public.curtidas_perfil(uuid), public.seguir(uuid), public.quem_sigo(),
  public.social_perfil(uuid), public.pedir_conexao(uuid), public.responder_conexao(uuid, boolean),
  public.minhas_conversas(), public.contador_social(), public.enviar_mensagem(uuid, text), public.marcar_lida(uuid),
  public.bloquear(uuid), public.desbloquear(uuid), public.meus_bloqueados(),
  public.denunciar(uuid, text, text, uuid), public.denuncias_admin(text), public.resolver_denuncia(bigint, boolean),
  public.denuncias_abertas()
  from public, anon;

grant execute on function
  public.participa_conversa(uuid),
  public.curtir_foto(uuid), public.curtidas_perfil(uuid), public.seguir(uuid), public.quem_sigo(),
  public.social_perfil(uuid), public.pedir_conexao(uuid), public.responder_conexao(uuid, boolean),
  public.minhas_conversas(), public.contador_social(), public.enviar_mensagem(uuid, text), public.marcar_lida(uuid),
  public.bloquear(uuid), public.desbloquear(uuid), public.meus_bloqueados(),
  public.denunciar(uuid, text, text, uuid), public.denuncias_admin(text), public.resolver_denuncia(bigint, boolean),
  public.denuncias_abertas()
  to authenticated;

-- Contagens públicas na página do perfil (visitante sem login também vê)
grant execute on function public.curtidas_perfil(uuid), public.social_perfil(uuid) to anon;
