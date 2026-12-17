-- Estilo SSA: plano VIP (R$ 14,90 por 30 dias ou R$ 99,90 vitalício, pago por Pix ou cartão no Mercado Pago)
-- Rode no Supabase: SQL Editor > cole este arquivo inteiro > Run
-- Regras de segurança:
--   * o VIP só é liberado pelo servidor do site, depois de confirmar o pagamento direto com o Mercado Pago;
--   * ninguém consegue se dar VIP pelo navegador: a função que libera só aceita a chave secreta do servidor;
--   * o VIP vota sem limite, mas só os 30 primeiros votos do dia de cada pessoa contam para o ranking
--     oficial (que decide prêmio); os extras vão para a "popularidade", sem prêmio.

-- ---------- Tabelas ----------
create table if not exists public.vip (
  user_id uuid primary key references auth.users on delete cascade,
  ate timestamptz not null,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.pagamentos (
  id text primary key,                       -- número do pagamento no Mercado Pago
  user_id uuid references auth.users on delete set null,
  valor numeric(10, 2) not null,
  metodo text,
  status text not null,
  dias integer not null default 30,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists pagamentos_user_idx on public.pagamentos (user_id, criado_em desc);

alter table public.vip enable row level security;
alter table public.pagamentos enable row level security;
revoke all on public.vip, public.pagamentos from anon, authenticated;

-- ---------- Consultas ----------
-- VIP ativo? (público: serve para o selo VIP no perfil)
create or replace function public.eh_vip(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.vip where user_id = p_user and ate > now());
$$;

-- Até quando vai o meu VIP (nulo se nunca teve)
create or replace function public.meu_vip()
returns timestamptz language sql stable security definer set search_path = public as $$
  select ate from public.vip where user_id = auth.uid();
$$;

-- ---------- Liberar ou cancelar (só o servidor do site chama) ----------
-- Idempotente: o mesmo pagamento avisado várias vezes só conta uma vez.
create or replace function public.registrar_pagamento_vip(
  p_pagamento text, p_user uuid, p_valor numeric, p_metodo text, p_status text, p_dias integer default 30)
returns timestamptz language plpgsql volatile security definer set search_path = public as $$
declare
  v_antes text;
  v_ate timestamptz;
begin
  select status into v_antes from public.pagamentos where id = p_pagamento for update;

  if v_antes is null then
    insert into public.pagamentos (id, user_id, valor, metodo, status, dias)
      values (p_pagamento, p_user, p_valor, p_metodo, p_status, p_dias);
  else
    update public.pagamentos set status = p_status, metodo = coalesce(p_metodo, metodo), atualizado_em = now()
      where id = p_pagamento;
  end if;

  -- p_dias = 0 quer dizer vitalício
  if p_status = 'approved' and v_antes is distinct from 'approved' then
    insert into public.vip (user_id, ate)
      values (p_user, case when p_dias = 0 then 'infinity'::timestamptz else now() + make_interval(days => p_dias) end)
      on conflict (user_id) do update
        set ate = case when p_dias = 0 then 'infinity'::timestamptz
                       else greatest(public.vip.ate, now()) + make_interval(days => p_dias) end,
            atualizado_em = now();
  elsif v_antes = 'approved' and p_status in ('refunded', 'charged_back', 'cancelled') then
    if p_dias = 0 then
      -- estorno do vitalício: volta a valer só o que sobrar de outros pagamentos mensais aprovados (simplificado: encerra agora)
      update public.vip set ate = now(), atualizado_em = now() where user_id = p_user;
    else
      update public.vip set ate = ate - make_interval(days => p_dias), atualizado_em = now() where user_id = p_user;
    end if;
  end if;

  select ate into v_ate from public.vip where user_id = p_user;
  return v_ate;
end;
$$;

-- ---------- Ver quem curtiu meus looks (VIP) ----------
create or replace function public.quem_me_curtiu()
returns table (nome text, instagram text, capa text, curtidas integer, ultima_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
  if not public.eh_vip(auth.uid()) then raise exception 'Disponível no VIP'; end if;
  return query
    select p.nome, p.instagram,
      (select f2.caminho from public.fotos f2 where f2.profile_id = p.id order by f2.criado_em limit 1),
      count(*)::integer, max(c.criado_em)
    from public.curtidas c
    join public.fotos f on f.id = c.foto_id and f.profile_id = auth.uid()
    join public.profiles p on p.id = c.user_id and p.status = 'aprovado'
    where not public.bloqueio_entre(auth.uid(), c.user_id)
    group by p.id, p.nome, p.instagram
    order by max(c.criado_em) desc
    limit 100;
end;
$$;

-- Total de curtidas que recebi de pessoas com perfil (aparece para todos, como isca para o VIP)
create or replace function public.total_quem_me_curtiu()
returns integer language sql stable security definer set search_path = public as $$
  select count(distinct c.user_id)::integer
  from public.curtidas c
  join public.fotos f on f.id = c.foto_id and f.profile_id = auth.uid()
  join public.profiles p on p.id = c.user_id and p.status = 'aprovado'
  where not public.bloqueio_entre(auth.uid(), c.user_id);
$$;

-- ---------- Pedidos de conversa: 3 por dia grátis, 20 no VIP ----------
create or replace function public.pedir_conexao(p_para uuid)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  v_eu uuid := auth.uid();
  c public.conexoes;
  limite_diario integer := case when public.eh_vip(auth.uid()) then 20 else 3 end;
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
    if limite_diario < 20 then
      raise exception 'Você usou seus % pedidos de hoje. Com o VIP são 20 por dia.', limite_diario;
    end if;
    raise exception 'Você atingiu o limite de % pedidos por dia', limite_diario;
  end if;

  insert into public.conexoes (de_id, para_id) values (v_eu, p_para);
  return 'enviado';
end;
$$;


-- ---------- Votos: 30 por dia valem para o ranking oficial; VIP vota sem limite ----------
alter table public.votos add column if not exists oficial boolean not null default true;
alter table public.profiles add column if not exists popularidade integer not null default 0;

create or replace function public.votar(p_vencedor uuid, p_perdedor uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_eleitor uuid := auth.uid();
  v_rv integer; v_rp integer; v_esperado numeric; v_delta integer;
  v_hoje integer;
  oficiais_por_dia constant integer := 30;   -- iguais para todo mundo; decidem o ranking e o prêmio
  teto_vip constant integer := 1000;         -- só contra robôs
begin
  if v_eleitor is null then raise exception 'Entre para votar'; end if;
  if p_vencedor = p_perdedor then raise exception 'Duelo inválido'; end if;
  if v_eleitor in (p_vencedor, p_perdedor) then raise exception 'Você não pode votar no seu próprio duelo'; end if;

  select count(*) into v_hoje from public.votos
    where eleitor_id = v_eleitor and criado_em > now() - interval '1 day';

  if v_hoje >= oficiais_por_dia and not public.eh_vip(v_eleitor) then
    raise exception 'Você usou seus % votos de hoje. Com o VIP você vota sem limite.', oficiais_por_dia;
  end if;
  if v_hoje >= teto_vip then raise exception 'Muitos votos por hoje. Volte amanhã.'; end if;

  if exists (select 1 from public.votos
             where eleitor_id = v_eleitor and criado_em > now() - interval '1 day'
               and least(vencedor_id, perdedor_id) = least(p_vencedor, p_perdedor)
               and greatest(vencedor_id, perdedor_id) = greatest(p_vencedor, p_perdedor)) then
    raise exception 'Você já votou nesse duelo hoje';
  end if;

  select rating into v_rv from public.profiles where id = p_vencedor and status = 'aprovado' for update;
  select rating into v_rp from public.profiles where id = p_perdedor and status = 'aprovado' for update;
  if v_rv is null or v_rp is null then raise exception 'Perfil indisponível'; end if;

  if v_hoje >= oficiais_por_dia then
    -- voto extra do VIP: conta só na popularidade, não mexe no ranking oficial
    insert into public.votos (eleitor_id, vencedor_id, perdedor_id, oficial) values (v_eleitor, p_vencedor, p_perdedor, false);
    update public.profiles set popularidade = popularidade + 1 where id = p_vencedor;
    return;
  end if;

  v_esperado := 1 / (1 + power(10, (v_rp - v_rv) / 400.0));
  v_delta := greatest(1, round(32 * (1 - v_esperado)));

  insert into public.votos (eleitor_id, vencedor_id, perdedor_id) values (v_eleitor, p_vencedor, p_perdedor);
  update public.profiles set rating = rating + v_delta, vitorias = vitorias + 1, popularidade = popularidade + 1 where id = p_vencedor;
  update public.profiles set rating = rating - v_delta, derrotas = derrotas + 1 where id = p_perdedor;
end;
$$;

-- ---------- Perfis sugeridos (VIP): parecidos com quem você curte e segue ----------
create or replace function public.sugestoes_para_mim()
returns table (id uuid, nome text, instagram text, bairro text, categoria text, capa text, motivo text)
language plpgsql stable security definer set search_path = public as $$
declare v_eu uuid := auth.uid();
begin
  if v_eu is null then raise exception 'Entre na sua conta'; end if;
  if not public.eh_vip(v_eu) then raise exception 'Disponível no VIP'; end if;
  return query
    with gostos as (
      select p.categoria, p.bairro from public.seguidores s join public.profiles p on p.id = s.seguido_id
        where s.seguidor_id = v_eu
      union all
      select p.categoria, p.bairro from public.curtidas c
        join public.fotos f on f.id = c.foto_id join public.profiles p on p.id = f.profile_id
        where c.user_id = v_eu
    ),
    cat as (select g.categoria, count(*) n from gostos g group by g.categoria),
    bai as (select g.bairro, count(*) n from gostos g group by g.bairro),
    eu as (select pr.bairro as meu_bairro from public.profiles pr where pr.id = v_eu)
    select p.id, p.nome, p.instagram, p.bairro, p.categoria,
      (select f.caminho from public.fotos f where f.profile_id = p.id order by f.criado_em limit 1),
      case
        when coalesce(b.n, 0) > 0 then 'Do bairro que você mais curte'
        when p.bairro = (select e.meu_bairro from eu e) then 'Perto de você'
        when coalesce(c.n, 0) > 0 then 'No estilo que você curte'
        else 'Em alta no ranking'
      end
    from public.profiles p
    left join cat c on c.categoria = p.categoria
    left join bai b on b.bairro = p.bairro
    where p.status = 'aprovado' and p.id <> v_eu
      and not exists (select 1 from public.seguidores s where s.seguidor_id = v_eu and s.seguido_id = p.id)
      and not public.bloqueio_entre(v_eu, p.id)
    order by coalesce(b.n, 0) * 3 + coalesce(c.n, 0) * 2
      + case when p.bairro = (select e.meu_bairro from eu e) then 2 else 0 end
      + p.rating / 500.0 + random() desc
    limit 12;
end;
$$;

-- ---------- Oportunidades de marcas e promoters (o admin publica, o VIP se candidata) ----------
create table if not exists public.oportunidades (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 3 and 80),
  marca text not null check (char_length(marca) between 2 and 60),
  descricao text not null check (char_length(descricao) between 3 and 600),
  bairro text,
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);
create table if not exists public.candidaturas (
  oportunidade_id uuid not null references public.oportunidades on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (oportunidade_id, user_id)
);
alter table public.oportunidades enable row level security;
alter table public.candidaturas enable row level security;
revoke all on public.oportunidades, public.candidaturas from anon, authenticated;

create or replace function public.listar_oportunidades()
returns table (id uuid, titulo text, marca text, descricao text, bairro text, criado_em timestamptz, me_candidatei boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
  if not public.eh_vip(auth.uid()) then raise exception 'Disponível no VIP'; end if;
  return query
    select o.id, o.titulo, o.marca, o.descricao, o.bairro, o.criado_em,
      exists (select 1 from public.candidaturas c where c.oportunidade_id = o.id and c.user_id = auth.uid())
    from public.oportunidades o where o.ativa order by o.criado_em desc limit 50;
end;
$$;

create or replace function public.candidatar(p_oportunidade uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
  if not public.eh_vip(auth.uid()) then raise exception 'Disponível no VIP'; end if;
  if not public.perfil_aprovado(auth.uid()) then
    raise exception 'Para se candidatar, você precisa de um perfil aprovado. Crie o seu em Meu perfil.';
  end if;
  if not exists (select 1 from public.oportunidades where id = p_oportunidade and ativa) then
    raise exception 'Oportunidade encerrada';
  end if;
  insert into public.candidaturas (oportunidade_id, user_id) values (p_oportunidade, auth.uid()) on conflict do nothing;
end;
$$;

create or replace function public.criar_oportunidade(p_titulo text, p_marca text, p_descricao text, p_bairro text default null)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  insert into public.oportunidades (titulo, marca, descricao, bairro)
    values (btrim(p_titulo), btrim(p_marca), btrim(p_descricao), nullif(btrim(coalesce(p_bairro, '')), ''));
end;
$$;

create or replace function public.encerrar_oportunidade(p_id uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  update public.oportunidades set ativa = false where id = p_id;
end;
$$;

create or replace function public.oportunidades_admin()
returns table (id uuid, titulo text, marca text, descricao text, bairro text, ativa boolean, criado_em timestamptz, candidatos jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  return query
    select o.id, o.titulo, o.marca, o.descricao, o.bairro, o.ativa, o.criado_em,
      coalesce((select jsonb_agg(jsonb_build_object('nome', p.nome, 'instagram', p.instagram, 'bairro', p.bairro) order by c.criado_em)
        from public.candidaturas c join public.profiles p on p.id = c.user_id where c.oportunidade_id = o.id), '[]'::jsonb)
    from public.oportunidades o order by o.ativa desc, o.criado_em desc limit 100;
end;
$$;

-- ---------- Admin: últimos pagamentos ----------
create or replace function public.pagamentos_admin()
returns table (id text, nome text, instagram text, valor numeric, metodo text, status text, criado_em timestamptz, vip_ate timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  return query
    select g.id, p.nome, p.instagram, g.valor, g.metodo, g.status, g.criado_em, v.ate
    from public.pagamentos g
    left join public.profiles p on p.id = g.user_id
    left join public.vip v on v.user_id = g.user_id
    order by g.criado_em desc
    limit 100;
end;
$$;

-- ---------- Quem pode chamar cada função ----------
revoke execute on function
  public.eh_vip(uuid), public.meu_vip(), public.quem_me_curtiu(), public.total_quem_me_curtiu(),
  public.pagamentos_admin(), public.sugestoes_para_mim(),
  public.listar_oportunidades(), public.candidatar(uuid), public.criar_oportunidade(text, text, text, text),
  public.encerrar_oportunidade(uuid), public.oportunidades_admin(),
  public.registrar_pagamento_vip(text, uuid, numeric, text, text, integer)
  from public, anon, authenticated;

grant execute on function public.eh_vip(uuid) to anon, authenticated;
grant execute on function public.meu_vip(), public.quem_me_curtiu(), public.total_quem_me_curtiu(), public.pagamentos_admin(),
  public.sugestoes_para_mim(), public.listar_oportunidades(), public.candidatar(uuid),
  public.criar_oportunidade(text, text, text, text), public.encerrar_oportunidade(uuid), public.oportunidades_admin()
  to authenticated;
-- Só o servidor do site (chave secreta) libera VIP
grant execute on function public.registrar_pagamento_vip(text, uuid, numeric, text, text, integer) to service_role;
