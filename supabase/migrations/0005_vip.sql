-- Estilo SSA: plano VIP (R$ 14,90 por 30 dias, pago por Pix ou cartão no Mercado Pago)
-- Rode no Supabase: SQL Editor > cole este arquivo inteiro > Run
-- Regras de segurança:
--   * o VIP só é liberado pelo servidor do site, depois de confirmar o pagamento direto com o Mercado Pago;
--   * ninguém consegue se dar VIP pelo navegador: a função que libera só aceita a chave secreta do servidor;
--   * o VIP não dá votos extras (o prêmio é decidido só por votos grátis).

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

  if p_status = 'approved' and v_antes is distinct from 'approved' then
    insert into public.vip (user_id, ate) values (p_user, now() + make_interval(days => p_dias))
      on conflict (user_id) do update
        set ate = greatest(public.vip.ate, now()) + make_interval(days => p_dias), atualizado_em = now();
  elsif v_antes = 'approved' and p_status in ('refunded', 'charged_back', 'cancelled') then
    update public.vip set ate = ate - make_interval(days => p_dias), atualizado_em = now() where user_id = p_user;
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
  public.pagamentos_admin(),
  public.registrar_pagamento_vip(text, uuid, numeric, text, text, integer)
  from public, anon, authenticated;

grant execute on function public.eh_vip(uuid) to anon, authenticated;
grant execute on function public.meu_vip(), public.quem_me_curtiu(), public.total_quem_me_curtiu(), public.pagamentos_admin()
  to authenticated;
-- Só o servidor do site (chave secreta) libera VIP
grant execute on function public.registrar_pagamento_vip(text, uuid, numeric, text, text, integer) to service_role;
