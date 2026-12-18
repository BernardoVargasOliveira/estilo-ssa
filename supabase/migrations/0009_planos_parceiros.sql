-- Estilo SSA: planos pagos para marcas e promoters (mensais, pagos pelo Asaas)
-- Rode no Supabase DEPOIS do 0008: SQL Editor > cole este arquivo inteiro > Run. Pode rodar mais de uma vez.
--
--   Básico (só a taxa de cadastro): catálogo, 10 propostas por mês, 2 vagas abertas.
--   Promoter Pro  R$ 29,90/mês (promoter e evento): propostas sem limite, 5 vagas, vaga em destaque.
--   Marca Pro     R$ 79,90/mês (marca e agência): propostas sem limite, 10 vagas, vaga no topo, selo "Marca parceira".
--   Marca Destaque R$ 199,90/mês (marca e agência): tudo do Pro + nome da marca no ranking ("oferecido por").
--
-- Cada pagamento soma 30 dias. Trocar de plano começa os 30 dias do novo na hora.
-- "Sem limite" continua com o teto de 30 propostas por dia, contra spam.
-- O plano só é ligado pelo servidor do site, depois de conferir a cobrança no Asaas.

alter table public.parceiros add column if not exists plano text not null default 'basico';
alter table public.parceiros add column if not exists plano_ate timestamptz;
alter table public.parceiros drop constraint if exists parceiros_plano_check;
alter table public.parceiros add constraint parceiros_plano_check
  check (plano in ('basico', 'promoter_pro', 'marca_pro', 'marca_destaque'));

-- ---------- Regras de cada plano ----------
create or replace function public.preco_plano_parceiro(p_plano text)
returns numeric language sql immutable as $$
  select case p_plano when 'promoter_pro' then 29.90 when 'marca_pro' then 79.90 when 'marca_destaque' then 199.90 end::numeric;
$$;

-- Plano que vale agora (venceu: volta para o básico)
create or replace function public.plano_parceiro(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select case when pa.plano_ate > now() then pa.plano else 'basico' end
                   from public.parceiros pa where pa.user_id = p_user), 'basico');
$$;

create or replace function public.limite_propostas_mes(p_plano text)
returns integer language sql immutable as $$
  select case when p_plano = 'basico' then 10 else null end;   -- null = sem limite
$$;

create or replace function public.limite_vagas(p_plano text)
returns integer language sql immutable as $$
  select case p_plano when 'promoter_pro' then 5 when 'marca_pro' then 10 when 'marca_destaque' then 10 else 2 end;
$$;

-- Início do mês no horário de Salvador
create or replace function public.inicio_mes_ssa()
returns timestamptz language sql stable as $$
  select date_trunc('month', now() at time zone 'America/Bahia') at time zone 'America/Bahia';
$$;

-- O que o parceiro já usou e o que o plano permite
create or replace function public.meu_plano_parceiro()
returns table (plano text, plano_ate timestamptz, propostas_mes integer, limite_propostas integer, vagas_abertas integer, limite_vagas integer)
language sql stable security definer set search_path = public as $$
  select public.plano_parceiro(auth.uid()),
    (select pa.plano_ate from public.parceiros pa where pa.user_id = auth.uid()),
    (select count(*)::integer from public.propostas x where x.parceiro_id = auth.uid() and x.criado_em >= public.inicio_mes_ssa()),
    public.limite_propostas_mes(public.plano_parceiro(auth.uid())),
    (select count(*)::integer from public.oportunidades o where o.parceiro_id = auth.uid() and o.ativa),
    public.limite_vagas(public.plano_parceiro(auth.uid()))
  where exists (select 1 from public.parceiros where user_id = auth.uid());
$$;

-- Parceiros com plano pago ativo (público: selo "Marca parceira" e "oferecido por" no ranking)
create or replace function public.parceiros_destaque()
returns table (user_id uuid, nome text, instagram text, tipo text, plano text)
language sql stable security definer set search_path = public as $$
  select pa.user_id, pa.nome, pa.instagram, pa.tipo, pa.plano
  from public.parceiros pa
  where pa.status = 'aprovado' and pa.plano <> 'basico' and pa.plano_ate > now()
  order by case pa.plano when 'marca_destaque' then 0 when 'marca_pro' then 1 else 2 end, pa.aprovado_em;
$$;

-- ---------- Pagamento do plano (só o servidor do site chama) ----------
create or replace function public.registrar_pagamento_plano(
  p_pagamento text, p_user uuid, p_valor numeric, p_metodo text, p_status text, p_plano text)
returns timestamptz language plpgsql volatile security definer set search_path = public as $$
declare
  v_antes text;
  v_tipo text;
  v_ate timestamptz;
begin
  select tipo into v_tipo from public.parceiros where user_id = p_user;
  if v_tipo is null then raise exception 'Parceiro não encontrado'; end if;
  if public.preco_plano_parceiro(p_plano) is null then raise exception 'Plano inválido'; end if;
  if (p_plano = 'promoter_pro') <> (v_tipo in ('promoter', 'evento')) then
    raise exception 'Este plano não é para este tipo de conta';
  end if;

  select status into v_antes from public.pagamentos where id = p_pagamento for update;
  if v_antes is null then
    insert into public.pagamentos (id, user_id, valor, metodo, status, dias, tipo)
      values (p_pagamento, p_user, p_valor, p_metodo, p_status, 30, 'plano:' || p_plano);
  else
    update public.pagamentos set status = p_status, metodo = coalesce(p_metodo, metodo), atualizado_em = now()
      where id = p_pagamento;
  end if;

  if p_status = 'approved' and v_antes is distinct from 'approved' then
    if p_valor + 0.001 < public.preco_plano_parceiro(p_plano) then raise exception 'Valor menor que o preço do plano'; end if;
    update public.parceiros set
      plano_ate = case when plano = p_plano and plano_ate > now() then plano_ate else now() end + interval '30 days',
      plano = p_plano
      where user_id = p_user;
  elsif v_antes = 'approved' and p_status in ('refunded', 'charged_back', 'cancelled') then
    update public.parceiros set plano_ate = plano_ate - interval '30 days' where user_id = p_user and plano = p_plano;
  end if;

  select plano_ate into v_ate from public.parceiros where user_id = p_user;
  return v_ate;
end;
$$;

-- ---------- Limites aplicados ----------
create or replace function public.enviar_proposta(p_membro uuid, p_titulo text, p_mensagem text, p_valor integer default null)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare
  v_eu uuid := auth.uid();
  v_id uuid;
  v_limite integer;
begin
  if v_eu is null then raise exception 'Entre na sua conta'; end if;
  if not public.parceiro_aprovado(v_eu) then raise exception 'Sua conta de marca ainda não foi aprovada'; end if;
  if v_eu = p_membro then raise exception 'Você não pode mandar proposta para si mesmo'; end if;
  if not exists (
    select 1 from public.midia_kit k
    where k.user_id = p_membro and k.visivel and public.eh_vip(k.user_id) and public.perfil_aprovado(k.user_id)
  ) or public.bloqueio_entre(v_eu, p_membro) then
    raise exception 'Este perfil não está recebendo propostas';
  end if;
  if exists (select 1 from public.propostas where parceiro_id = v_eu and membro_id = p_membro and status in ('pendente', 'aceita')) then
    raise exception 'Você já tem uma proposta aberta com este perfil';
  end if;
  v_limite := public.limite_propostas_mes(public.plano_parceiro(v_eu));
  if v_limite is not null
     and (select count(*) from public.propostas where parceiro_id = v_eu and criado_em >= public.inicio_mes_ssa()) >= v_limite then
    raise exception 'Você usou as % propostas do mês. Com um plano Pro elas são ilimitadas.', v_limite;
  end if;
  if (select count(*) from public.propostas where parceiro_id = v_eu and criado_em > now() - interval '1 day') >= 30 then
    raise exception 'Limite de 30 propostas por dia';
  end if;

  insert into public.propostas (parceiro_id, membro_id, titulo, mensagem, valor)
    values (v_eu, p_membro, btrim(p_titulo), btrim(p_mensagem), p_valor)
    returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.criar_oportunidade_parceiro(p_titulo text, p_descricao text, p_bairro text default null)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  v_nome text;
  v_plano text := public.plano_parceiro(auth.uid());
begin
  if not public.parceiro_aprovado(auth.uid()) then raise exception 'Sua conta de marca ainda não foi aprovada'; end if;
  if (select count(*) from public.oportunidades where parceiro_id = auth.uid() and ativa) >= public.limite_vagas(v_plano) then
    raise exception 'Seu plano permite % vagas abertas ao mesmo tempo. Encerre alguma ou mude de plano.', public.limite_vagas(v_plano);
  end if;
  select nome into v_nome from public.parceiros where user_id = auth.uid();
  insert into public.oportunidades (titulo, marca, descricao, bairro, parceiro_id)
    values (btrim(p_titulo), v_nome, btrim(p_descricao), nullif(btrim(coalesce(p_bairro, '')), ''), auth.uid());
end;
$$;

-- Lista do VIP: vagas de parceiros Pro vêm primeiro, marcadas como destaque
drop function if exists public.listar_oportunidades();
create or replace function public.listar_oportunidades()
returns table (id uuid, titulo text, marca text, descricao text, bairro text, criado_em timestamptz, me_candidatei boolean,
  marca_instagram text, destaque boolean, selo boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
  if not public.eh_vip(auth.uid()) then raise exception 'Disponível no VIP'; end if;
  return query
    select o.id, o.titulo, o.marca, o.descricao, o.bairro, o.criado_em,
      exists (select 1 from public.candidaturas c where c.oportunidade_id = o.id and c.user_id = auth.uid()),
      pa.instagram,
      public.plano_parceiro(o.parceiro_id) <> 'basico',
      public.plano_parceiro(o.parceiro_id) in ('marca_pro', 'marca_destaque')
    from public.oportunidades o
    left join public.parceiros pa on pa.user_id = o.parceiro_id
    where o.ativa
      and (o.parceiro_id is null or (pa.status = 'aprovado' and not public.bloqueio_entre(auth.uid(), o.parceiro_id)))
    order by case public.plano_parceiro(o.parceiro_id)
               when 'marca_destaque' then 0 when 'marca_pro' then 0 when 'promoter_pro' then 1 else 2 end,
      o.criado_em desc
    limit 50;
end;
$$;

-- ---------- Admin ----------
drop function if exists public.parceiros_admin(text);
create or replace function public.parceiros_admin(p_status text default 'pendente')
returns table (user_id uuid, nome text, instagram text, tipo text, whatsapp text, sobre text, status text,
  criado_em timestamptz, propostas integer, email text, pago_em timestamptz, pago_valor numeric,
  plano text, plano_ate timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  return query
    select pa.user_id, pa.nome, pa.instagram, pa.tipo, pa.whatsapp, pa.sobre, pa.status, pa.criado_em,
      (select count(*)::integer from public.propostas x where x.parceiro_id = pa.user_id),
      u.email::text, pa.pago_em, pa.pago_valor, public.plano_parceiro(pa.user_id), pa.plano_ate
    from public.parceiros pa left join auth.users u on u.id = pa.user_id
    where pa.status = p_status
    order by pa.pago_em desc nulls last, pa.criado_em desc limit 200;
end;
$$;

create or replace function public.pagamentos_admin()
returns table (id text, nome text, instagram text, valor numeric, metodo text, status text, criado_em timestamptz, vip_ate timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  return query
    select g.id,
      case
        when g.tipo = 'parceiro' then coalesce(pa.nome, '?') || ' (cadastro de marca)'
        when g.tipo like 'plano:%' then coalesce(pa.nome, '?') || ' (plano ' ||
          case substr(g.tipo, 7) when 'promoter_pro' then 'Promoter Pro' when 'marca_pro' then 'Marca Pro' else 'Marca Destaque' end || ')'
        else p.nome end,
      coalesce(p.instagram, pa.instagram), g.valor, g.metodo, g.status, g.criado_em,
      case when g.tipo = 'vip' then v.ate end
    from public.pagamentos g
    left join public.profiles p on p.id = g.user_id
    left join public.parceiros pa on pa.user_id = g.user_id
    left join public.vip v on v.user_id = g.user_id
    order by g.criado_em desc
    limit 100;
end;
$$;

-- ---------- Quem pode chamar cada função ----------
revoke execute on function
  public.plano_parceiro(uuid), public.meu_plano_parceiro(), public.parceiros_destaque(),
  public.registrar_pagamento_plano(text, uuid, numeric, text, text, text),
  public.listar_oportunidades(), public.parceiros_admin(text)
  from public, anon, authenticated;
grant execute on function public.parceiros_destaque() to anon, authenticated;
grant execute on function public.meu_plano_parceiro(), public.listar_oportunidades(), public.parceiros_admin(text) to authenticated;
grant execute on function public.registrar_pagamento_plano(text, uuid, numeric, text, text, text) to service_role;
