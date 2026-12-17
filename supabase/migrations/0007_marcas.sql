-- Estilo SSA: área de marcas e promoters + mídia kit do VIP
-- Rode no Supabase DEPOIS do 0006_vip.sql: SQL Editor > cole este arquivo inteiro > Run
-- Regras:
--   * o VIP preenche o mídia kit (seguidores, nicho, valores) e escolhe se aparece para as marcas;
--   * marca, promoter, agência ou evento cria uma conta de parceiro e paga o cadastro (uma vez só):
--     marca e agência R$ 39,90; promoter e evento R$ 9,90. O pagamento é conferido pelo servidor no Mercado Pago;
--   * depois de pago, o admin analisa e aprova. Só parceiro aprovado vê o catálogo;
--   * mídia kit e valores só aparecem para parceiros aprovados e para o admin, nunca para o público;
--   * a marca não vê WhatsApp nem e-mail do membro: manda uma proposta, e o chat só abre se a pessoa aceitar;
--   * seguidores são "informados pelo perfil" até o admin marcar como conferidos (mudou o número, volta a não conferido);
--   * bloqueio vale entre membro e marca: quem foi bloqueado some do catálogo e a conversa fecha.

-- ---------- Mídia kit (um por perfil) ----------
create table if not exists public.midia_kit (
  user_id uuid primary key references public.profiles on delete cascade,
  seguidores integer not null check (seguidores between 0 and 100000000),
  seguidores_conferido boolean not null default false,
  nichos text[] not null default '{}'
    check (nichos <@ array['moda', 'beleza', 'fitness', 'lifestyle', 'festa', 'gastronomia', 'praia', 'humor', 'musica', 'outro']::text[]),
  preco_story integer check (preco_story between 0 and 1000000),
  preco_reels integer check (preco_reels between 0 and 1000000),
  preco_evento integer check (preco_evento between 0 and 1000000),
  preco_pacote integer check (preco_pacote between 0 and 1000000),
  aceita_permuta boolean not null default false,
  disponivel boolean not null default true,
  visivel boolean not null default true,
  sobre text check (char_length(sobre) <= 300),
  atualizado_em timestamptz not null default now()
);

-- ---------- Parceiros: marcas, promoters, agências e eventos ----------
create table if not exists public.parceiros (
  user_id uuid primary key references auth.users on delete cascade,
  nome text not null check (char_length(nome) between 2 and 60),
  instagram text not null check (instagram ~ '^[a-z0-9._]{1,30}$'),
  tipo text not null check (tipo in ('marca', 'promoter', 'agencia', 'evento')),
  whatsapp text not null check (whatsapp ~ '^[0-9]{10,13}$'),   -- só o admin vê, para conferir
  sobre text check (char_length(sobre) <= 300),
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'rejeitado', 'suspenso')),
  criado_em timestamptz not null default now(),
  pago_em timestamptz,          -- taxa de cadastro confirmada pelo Mercado Pago
  pago_valor numeric(10, 2),
  aprovado_em timestamptz
);
create index if not exists parceiros_status_idx on public.parceiros (status, criado_em);

-- ---------- Propostas da marca para um membro, com conversa depois do aceite ----------
create table if not exists public.propostas (
  id uuid primary key default gen_random_uuid(),
  parceiro_id uuid not null references public.parceiros on delete cascade,
  membro_id uuid not null references public.profiles on delete cascade,
  titulo text not null check (char_length(titulo) between 3 and 80),
  mensagem text not null check (char_length(mensagem) between 3 and 800),
  valor integer check (valor between 0 and 1000000),
  status text not null default 'pendente' check (status in ('pendente', 'aceita', 'recusada', 'encerrada')),
  criado_em timestamptz not null default now(),
  respondido_em timestamptz,
  lido_parceiro_em timestamptz not null default now(),
  lido_membro_em timestamptz not null default 'epoch'
);
create index if not exists propostas_membro_idx on public.propostas (membro_id, status, criado_em desc);
create index if not exists propostas_parceiro_idx on public.propostas (parceiro_id, criado_em desc);
-- uma proposta aberta (pendente ou aceita) por vez entre a mesma marca e o mesmo membro
create unique index if not exists propostas_aberta_idx on public.propostas (parceiro_id, membro_id)
  where status in ('pendente', 'aceita');

create table if not exists public.mensagens_propostas (
  id bigint generated always as identity primary key,
  proposta_id uuid not null references public.propostas on delete cascade,
  autor_id uuid not null references auth.users on delete cascade,
  texto text not null check (char_length(texto) between 1 and 1000),
  criado_em timestamptz not null default now()
);
create index if not exists mensagens_propostas_idx on public.mensagens_propostas (proposta_id, id);

-- Oportunidades abertas agora podem ser publicadas pela própria marca aprovada
alter table public.oportunidades add column if not exists parceiro_id uuid references public.parceiros on delete cascade;

alter table public.midia_kit enable row level security;
alter table public.parceiros enable row level security;
alter table public.propostas enable row level security;
alter table public.mensagens_propostas enable row level security;
revoke all on public.midia_kit, public.parceiros, public.propostas, public.mensagens_propostas from anon, authenticated;

-- ---------- Auxiliares ----------
create or replace function public.parceiro_aprovado(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.parceiros where user_id = p_user and status = 'aprovado');
$$;

-- Quem pode ver mídia kits: parceiro aprovado ou admin
create or replace function public.ve_midia_kit()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (public.parceiro_aprovado(auth.uid()) or public.is_admin());
$$;

-- Verdadeiro só para os dois lados de uma proposta aceita e ainda aberta
create or replace function public.participa_proposta(p_proposta uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.propostas x
    where x.id = p_proposta and x.status = 'aceita'
      and auth.uid() in (x.parceiro_id, x.membro_id)
      and public.parceiro_aprovado(x.parceiro_id) and public.perfil_aprovado(x.membro_id)
      and not public.bloqueio_entre(x.parceiro_id, x.membro_id)
  );
$$;

grant select on public.mensagens_propostas to authenticated;
drop policy if exists "participantes leem mensagens da proposta" on public.mensagens_propostas;
create policy "participantes leem mensagens da proposta" on public.mensagens_propostas
  for select to authenticated using (public.participa_proposta(proposta_id));

-- ---------- Mídia kit: o próprio VIP ----------
create or replace function public.meu_midia_kit()
returns setof public.midia_kit language sql stable security definer set search_path = public as $$
  select * from public.midia_kit where user_id = auth.uid();
$$;

create or replace function public.salvar_midia_kit(
  p_seguidores integer, p_nichos text[], p_preco_story integer, p_preco_reels integer, p_preco_evento integer,
  p_preco_pacote integer, p_aceita_permuta boolean, p_disponivel boolean, p_visivel boolean, p_sobre text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_eu uuid := auth.uid();
begin
  if v_eu is null then raise exception 'Entre na sua conta'; end if;
  if not exists (select 1 from public.profiles where id = v_eu) then
    raise exception 'Crie seu perfil primeiro';
  end if;
  if not public.eh_vip(v_eu) then raise exception 'O mídia kit é do VIP'; end if;
  if p_seguidores is null or p_seguidores < 0 then raise exception 'Informe quantos seguidores você tem'; end if;

  insert into public.midia_kit as k (user_id, seguidores, nichos, preco_story, preco_reels, preco_evento, preco_pacote,
      aceita_permuta, disponivel, visivel, sobre)
    values (v_eu, p_seguidores, coalesce(p_nichos, '{}'), p_preco_story, p_preco_reels, p_preco_evento, p_preco_pacote,
      coalesce(p_aceita_permuta, false), coalesce(p_disponivel, true), coalesce(p_visivel, true),
      nullif(left(btrim(coalesce(p_sobre, '')), 300), ''))
  on conflict (user_id) do update set
    seguidores = excluded.seguidores,
    -- mudou o número de seguidores: volta a ser "informado pelo perfil" até o admin conferir de novo
    seguidores_conferido = k.seguidores_conferido and k.seguidores = excluded.seguidores,
    nichos = excluded.nichos, preco_story = excluded.preco_story, preco_reels = excluded.preco_reels,
    preco_evento = excluded.preco_evento, preco_pacote = excluded.preco_pacote,
    aceita_permuta = excluded.aceita_permuta, disponivel = excluded.disponivel, visivel = excluded.visivel,
    sobre = excluded.sobre, atualizado_em = now();
end;
$$;

-- ---------- Parceiro: cadastro ----------
create or replace function public.meu_parceiro()
returns setof public.parceiros language sql stable security definer set search_path = public as $$
  select * from public.parceiros where user_id = auth.uid();
$$;

create or replace function public.cadastrar_parceiro(p_nome text, p_instagram text, p_tipo text, p_whatsapp text, p_sobre text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  v_eu uuid := auth.uid();
  v_status text;
  v_insta text := lower(regexp_replace(btrim(coalesce(p_instagram, '')), '^@', ''));
  v_zap text := regexp_replace(coalesce(p_whatsapp, ''), '[^0-9]', '', 'g');
begin
  if v_eu is null then raise exception 'Entre na sua conta'; end if;
  if v_insta !~ '^[a-z0-9._]{1,30}$' then raise exception 'Instagram inválido'; end if;
  if v_zap !~ '^[0-9]{10,13}$' then raise exception 'WhatsApp inválido. Use DDD + número.'; end if;
  if p_tipo not in ('marca', 'promoter', 'agencia', 'evento') then raise exception 'Escolha o tipo'; end if;

  select status into v_status from public.parceiros where user_id = v_eu;
  if v_status = 'suspenso' then raise exception 'Sua conta de parceiro está suspensa'; end if;
  if exists (select 1 from public.parceiros where user_id = v_eu and pago_em is not null and tipo <> p_tipo) then
    raise exception 'O tipo da conta não pode mudar depois do pagamento. Fale com a gente.';
  end if;

  insert into public.parceiros (user_id, nome, instagram, tipo, whatsapp, sobre)
    values (v_eu, btrim(p_nome), v_insta, p_tipo, v_zap, nullif(left(btrim(coalesce(p_sobre, '')), 300), ''))
  on conflict (user_id) do update set
    nome = excluded.nome, instagram = excluded.instagram, tipo = excluded.tipo, whatsapp = excluded.whatsapp,
    sobre = excluded.sobre,
    -- mudou nome ou Instagram depois de aprovado: volta para análise
    status = case
      when public.parceiros.status = 'aprovado'
        and (public.parceiros.nome, public.parceiros.instagram) is not distinct from (excluded.nome, excluded.instagram)
        then 'aprovado'
      else 'pendente' end;
end;
$$;

-- ---------- Taxa de cadastro do parceiro (só o servidor do site chama, depois de conferir no Mercado Pago) ----------
alter table public.pagamentos add column if not exists tipo text not null default 'vip';

create or replace function public.taxa_parceiro(p_tipo text)
returns numeric language sql immutable as $$
  select case when p_tipo in ('marca', 'agencia') then 39.90 else 9.90 end::numeric;
$$;

create or replace function public.registrar_pagamento_parceiro(
  p_pagamento text, p_user uuid, p_valor numeric, p_metodo text, p_status text)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  v_antes text;
  v_tipo text;
begin
  select tipo into v_tipo from public.parceiros where user_id = p_user;
  if v_tipo is null then raise exception 'Parceiro não encontrado'; end if;

  select status into v_antes from public.pagamentos where id = p_pagamento for update;
  if v_antes is null then
    insert into public.pagamentos (id, user_id, valor, metodo, status, dias, tipo)
      values (p_pagamento, p_user, p_valor, p_metodo, p_status, 0, 'parceiro');
  else
    update public.pagamentos set status = p_status, metodo = coalesce(p_metodo, metodo), atualizado_em = now()
      where id = p_pagamento;
  end if;

  if p_status = 'approved' and v_antes is distinct from 'approved' then
    if p_valor + 0.001 < public.taxa_parceiro(v_tipo) then raise exception 'Valor menor que a taxa'; end if;
    update public.parceiros set pago_em = now(), pago_valor = p_valor where user_id = p_user and pago_em is null;
  elsif v_antes = 'approved' and p_status in ('refunded', 'charged_back', 'cancelled') then
    -- estornou: sai do catálogo e volta a precisar pagar
    update public.parceiros set pago_em = null, pago_valor = null,
      status = case when status = 'suspenso' then status else 'pendente' end
      where user_id = p_user;
  end if;
  return (select status from public.parceiros where user_id = p_user);
end;
$$;

-- ---------- Catálogo para marcas ----------
-- p_ordem: 'ranking' (padrão), 'seguidores', 'preco'
create or replace function public.catalogo_marcas(
  p_categoria text default null, p_bairro text default null, p_nicho text default null,
  p_min_seguidores integer default null, p_preco_max integer default null,
  p_so_disponivel boolean default true, p_ordem text default 'ranking')
returns table (
  id uuid, nome text, instagram text, bairro text, categoria text, capa text, posicao integer,
  seguidores integer, seguidores_conferido boolean, nichos text[],
  preco_story integer, preco_reels integer, preco_evento integer, preco_pacote integer,
  aceita_permuta boolean, disponivel boolean, sobre text, proposta_aberta text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.ve_midia_kit() then raise exception 'Disponível para marcas aprovadas'; end if;
  return query
    with rk as (
      select p.id, rank() over (partition by p.categoria order by p.rating desc)::integer as pos
      from public.profiles p where p.status = 'aprovado'
    )
    select p.id, p.nome, p.instagram, p.bairro, p.categoria,
      (select f.caminho from public.fotos f where f.profile_id = p.id order by f.criado_em limit 1),
      rk.pos, k.seguidores, k.seguidores_conferido, k.nichos,
      k.preco_story, k.preco_reels, k.preco_evento, k.preco_pacote, k.aceita_permuta, k.disponivel, k.sobre,
      (select x.status from public.propostas x
        where x.parceiro_id = auth.uid() and x.membro_id = p.id and x.status in ('pendente', 'aceita') limit 1)
    from public.midia_kit k
    join public.profiles p on p.id = k.user_id and p.status = 'aprovado'
    join rk on rk.id = p.id
    where k.visivel and public.eh_vip(p.id)
      and not public.bloqueio_entre(auth.uid(), p.id)
      and (p_categoria is null or p.categoria = p_categoria)
      and (p_bairro is null or p.bairro = p_bairro)
      and (p_nicho is null or p_nicho = any (k.nichos))
      and (p_min_seguidores is null or k.seguidores >= p_min_seguidores)
      and (p_preco_max is null or least(k.preco_story, k.preco_reels, k.preco_evento, k.preco_pacote) <= p_preco_max
           or k.aceita_permuta)
      and (not coalesce(p_so_disponivel, true) or k.disponivel)
    order by
      case when p_ordem = 'seguidores' then -k.seguidores end,
      case when p_ordem = 'preco' then least(k.preco_story, k.preco_reels, k.preco_evento, k.preco_pacote) end nulls last,
      rk.pos, p.rating desc
    limit 120;
end;
$$;

-- Mídia kit de um perfil (para a página do perfil). Vazio para quem não é marca aprovada nem admin.
create or replace function public.midia_kit_de(p_profile uuid)
returns table (
  seguidores integer, seguidores_conferido boolean, nichos text[],
  preco_story integer, preco_reels integer, preco_evento integer, preco_pacote integer,
  aceita_permuta boolean, disponivel boolean, sobre text, proposta_aberta text)
language sql stable security definer set search_path = public as $$
  select k.seguidores, k.seguidores_conferido, k.nichos, k.preco_story, k.preco_reels, k.preco_evento, k.preco_pacote,
    k.aceita_permuta, k.disponivel, k.sobre,
    (select x.status from public.propostas x
      where x.parceiro_id = auth.uid() and x.membro_id = k.user_id and x.status in ('pendente', 'aceita') limit 1)
  from public.midia_kit k
  where k.user_id = p_profile and public.ve_midia_kit()
    and (public.is_admin() or (k.visivel and public.eh_vip(k.user_id) and public.perfil_aprovado(k.user_id)
                               and not public.bloqueio_entre(auth.uid(), k.user_id)));
$$;

-- ---------- Propostas ----------
create or replace function public.enviar_proposta(p_membro uuid, p_titulo text, p_mensagem text, p_valor integer default null)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare
  v_eu uuid := auth.uid();
  v_id uuid;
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
  if (select count(*) from public.propostas where parceiro_id = v_eu and criado_em > now() - interval '1 day') >= 30 then
    raise exception 'Limite de 30 propostas por dia';
  end if;

  insert into public.propostas (parceiro_id, membro_id, titulo, mensagem, valor)
    values (v_eu, p_membro, btrim(p_titulo), btrim(p_mensagem), p_valor)
    returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.responder_proposta(p_proposta uuid, p_aceitar boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  update public.propostas
    set status = case when p_aceitar then 'aceita' else 'recusada' end, respondido_em = now(), lido_membro_em = now()
    where id = p_proposta and membro_id = auth.uid() and status = 'pendente';
  if not found then raise exception 'Proposta não encontrada'; end if;
end;
$$;

-- Qualquer lado encerra o trabalho/conversa (sem bloquear)
create or replace function public.encerrar_proposta(p_proposta uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  update public.propostas set status = 'encerrada'
    where id = p_proposta and auth.uid() in (parceiro_id, membro_id) and status in ('pendente', 'aceita');
end;
$$;

-- Lista para os dois lados. lado: 'recebida' (sou o membro) ou 'enviada' (sou a marca)
create or replace function public.minhas_propostas()
returns table (
  id uuid, lado text, status text, titulo text, mensagem text, valor integer, criado_em timestamptz,
  outro_id uuid, outro_nome text, outro_instagram text, outro_tipo text, capa text, ativa boolean,
  ultima_texto text, ultima_em timestamptz, nao_lidas integer)
language sql stable security definer set search_path = public as $$
  select x.id,
    case when x.membro_id = auth.uid() then 'recebida' else 'enviada' end,
    x.status, x.titulo, x.mensagem, x.valor, x.criado_em,
    case when x.membro_id = auth.uid() then x.parceiro_id else x.membro_id end,
    case when x.membro_id = auth.uid() then pa.nome else pe.nome end,
    case when x.membro_id = auth.uid() then pa.instagram else pe.instagram end,
    case when x.membro_id = auth.uid() then pa.tipo end,
    case when x.membro_id = auth.uid() then null
      else (select f.caminho from public.fotos f where f.profile_id = x.membro_id order by f.criado_em limit 1) end,
    (x.status = 'aceita' and public.parceiro_aprovado(x.parceiro_id) and public.perfil_aprovado(x.membro_id)),
    u.texto, coalesce(u.criado_em, x.respondido_em, x.criado_em),
    (select count(*)::integer from public.mensagens_propostas m
      where m.proposta_id = x.id and m.autor_id <> auth.uid()
        and m.criado_em > case when x.membro_id = auth.uid() then x.lido_membro_em else x.lido_parceiro_em end)
      + case when x.membro_id = auth.uid() and x.status = 'pendente' then 1 else 0 end
  from public.propostas x
  join public.parceiros pa on pa.user_id = x.parceiro_id
  join public.profiles pe on pe.id = x.membro_id
  left join lateral (
    select m.texto, m.criado_em from public.mensagens_propostas m where m.proposta_id = x.id order by m.id desc limit 1
  ) u on true
  where auth.uid() in (x.parceiro_id, x.membro_id)
    and not public.bloqueio_entre(x.parceiro_id, x.membro_id)
    and not (x.membro_id = auth.uid() and x.status = 'recusada')
  order by 15 desc
  limit 200;
$$;

create or replace function public.enviar_mensagem_proposta(p_proposta uuid, p_texto text)
returns bigint language plpgsql volatile security definer set search_path = public as $$
declare
  v_eu uuid := auth.uid();
  v_texto text := btrim(p_texto);
  v_id bigint;
begin
  if v_eu is null then raise exception 'Entre de novo para conversar'; end if;
  if v_texto is null or v_texto = '' then raise exception 'Escreva uma mensagem'; end if;
  if char_length(v_texto) > 1000 then raise exception 'Mensagem longa demais (máximo 1000 letras)'; end if;
  if not public.participa_proposta(p_proposta) then raise exception 'Esta conversa está fechada'; end if;
  if (select count(*) from public.mensagens_propostas where autor_id = v_eu and criado_em > now() - interval '1 minute') >= 20 then
    raise exception 'Calma! Muitas mensagens em pouco tempo. Espere um minuto.';
  end if;
  insert into public.mensagens_propostas (proposta_id, autor_id, texto) values (p_proposta, v_eu, v_texto) returning id into v_id;
  perform public.marcar_proposta_lida(p_proposta);
  return v_id;
end;
$$;

create or replace function public.marcar_proposta_lida(p_proposta uuid)
returns void language sql volatile security definer set search_path = public as $$
  update public.propostas
    set lido_membro_em = case when membro_id = auth.uid() then now() else lido_membro_em end,
        lido_parceiro_em = case when parceiro_id = auth.uid() then now() else lido_parceiro_em end
    where id = p_proposta and auth.uid() in (parceiro_id, membro_id);
$$;

-- Denunciar a partir de uma proposta: guarda a proposta e as últimas 50 mensagens para o admin
create or replace function public.denunciar_proposta(p_proposta uuid, p_motivo text, p_detalhe text default null)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  v_eu uuid := auth.uid();
  x public.propostas;
  v_alvo uuid;
  v_trecho jsonb;
begin
  select * into x from public.propostas where id = p_proposta and v_eu in (parceiro_id, membro_id);
  if x.id is null then raise exception 'Proposta não encontrada'; end if;
  v_alvo := case when x.membro_id = v_eu then x.parceiro_id else x.membro_id end;
  if p_motivo not in ('assedio', 'falso', 'menor', 'conteudo', 'spam', 'outro') then raise exception 'Escolha um motivo'; end if;
  if (select count(*) from public.denuncias where denunciante_id = v_eu and criado_em > now() - interval '1 day') >= 10 then
    raise exception 'Você já enviou muitas denúncias hoje. Nossa equipe vai analisar as que já chegaram.';
  end if;
  select jsonb_build_array(jsonb_build_object(
      'de', case when x.parceiro_id = v_eu then 'denunciante' else 'denunciado' end,
      'texto', 'Proposta: ' || x.titulo || ' / ' || x.mensagem, 'em', x.criado_em))
    || coalesce((select jsonb_agg(jsonb_build_object(
        'de', case when t.autor_id = v_eu then 'denunciante' else 'denunciado' end,
        'texto', t.texto, 'em', t.criado_em) order by t.id)
      from (select * from public.mensagens_propostas where proposta_id = p_proposta order by id desc limit 50) t), '[]'::jsonb)
    into v_trecho;
  insert into public.denuncias (denunciante_id, denunciado_id, motivo, detalhe, trecho)
    values (v_eu, v_alvo, p_motivo, nullif(left(btrim(coalesce(p_detalhe, '')), 500), ''), v_trecho);
end;
$$;

-- Aviso no menu: agora soma propostas novas e mensagens de propostas não lidas
create or replace function public.contador_social()
returns integer language sql stable security definer set search_path = public as $$
  select (
    select coalesce(sum(case when tipo = 'recebido' then 1 else nao_lidas end), 0)
    from public.minhas_conversas() where outro_ativo or tipo = 'recebido'
  )::integer + (
    select coalesce(sum(nao_lidas), 0) from public.minhas_propostas() where ativa or status = 'pendente'
  )::integer;
$$;

-- ---------- Oportunidades publicadas pela marca ----------
create or replace function public.criar_oportunidade_parceiro(p_titulo text, p_descricao text, p_bairro text default null)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_nome text;
begin
  if not public.parceiro_aprovado(auth.uid()) then raise exception 'Sua conta de marca ainda não foi aprovada'; end if;
  if (select count(*) from public.oportunidades where parceiro_id = auth.uid() and ativa) >= 10 then
    raise exception 'Você já tem 10 oportunidades abertas. Encerre alguma antes.';
  end if;
  select nome into v_nome from public.parceiros where user_id = auth.uid();
  insert into public.oportunidades (titulo, marca, descricao, bairro, parceiro_id)
    values (btrim(p_titulo), v_nome, btrim(p_descricao), nullif(btrim(coalesce(p_bairro, '')), ''), auth.uid());
end;
$$;

create or replace function public.encerrar_minha_oportunidade(p_id uuid)
returns void language sql volatile security definer set search_path = public as $$
  update public.oportunidades set ativa = false where id = p_id and parceiro_id = auth.uid();
$$;

-- Minhas oportunidades com os candidatos e o mídia kit de cada um
create or replace function public.minhas_oportunidades_parceiro()
returns table (id uuid, titulo text, descricao text, bairro text, ativa boolean, criado_em timestamptz, candidatos jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.parceiro_aprovado(auth.uid()) then raise exception 'Sua conta de marca ainda não foi aprovada'; end if;
  return query
    select o.id, o.titulo, o.descricao, o.bairro, o.ativa, o.criado_em,
      coalesce((select jsonb_agg(jsonb_build_object(
          'id', p.id, 'nome', p.nome, 'instagram', p.instagram, 'bairro', p.bairro,
          'capa', (select f.caminho from public.fotos f where f.profile_id = p.id order by f.criado_em limit 1),
          'seguidores', k.seguidores, 'conferido', k.seguidores_conferido,
          'preco_story', k.preco_story, 'preco_reels', k.preco_reels, 'preco_evento', k.preco_evento,
          'preco_pacote', k.preco_pacote, 'permuta', k.aceita_permuta) order by c.criado_em)
        from public.candidaturas c
        join public.profiles p on p.id = c.user_id and p.status = 'aprovado'
        left join public.midia_kit k on k.user_id = p.id
        where c.oportunidade_id = o.id and not public.bloqueio_entre(auth.uid(), p.id)), '[]'::jsonb)
    from public.oportunidades o
    where o.parceiro_id = auth.uid()
    order by o.ativa desc, o.criado_em desc
    limit 50;
end;
$$;

-- A lista do VIP agora diz se a oportunidade veio de uma marca verificada pelo site
drop function if exists public.listar_oportunidades();
create or replace function public.listar_oportunidades()
returns table (id uuid, titulo text, marca text, descricao text, bairro text, criado_em timestamptz, me_candidatei boolean,
  marca_instagram text)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
  if not public.eh_vip(auth.uid()) then raise exception 'Disponível no VIP'; end if;
  return query
    select o.id, o.titulo, o.marca, o.descricao, o.bairro, o.criado_em,
      exists (select 1 from public.candidaturas c where c.oportunidade_id = o.id and c.user_id = auth.uid()),
      pa.instagram
    from public.oportunidades o
    left join public.parceiros pa on pa.user_id = o.parceiro_id
    where o.ativa
      and (o.parceiro_id is null or (pa.status = 'aprovado' and not public.bloqueio_entre(auth.uid(), o.parceiro_id)))
    order by o.criado_em desc limit 50;
end;
$$;

-- ---------- Admin ----------
create or replace function public.parceiros_admin(p_status text default 'pendente')
returns table (user_id uuid, nome text, instagram text, tipo text, whatsapp text, sobre text, status text,
  criado_em timestamptz, propostas integer, email text, pago_em timestamptz, pago_valor numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  return query
    select pa.user_id, pa.nome, pa.instagram, pa.tipo, pa.whatsapp, pa.sobre, pa.status, pa.criado_em,
      (select count(*)::integer from public.propostas x where x.parceiro_id = pa.user_id),
      u.email::text, pa.pago_em, pa.pago_valor
    from public.parceiros pa left join auth.users u on u.id = pa.user_id
    where pa.status = p_status
    order by pa.pago_em desc nulls last, pa.criado_em desc limit 200;
end;
$$;

-- Aprovar exige a taxa paga, a não ser que o admin marque "liberar sem cobrar" (p_cortesia)
create or replace function public.definir_status_parceiro(p_user uuid, p_status text, p_cortesia boolean default false)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  if p_status not in ('pendente', 'aprovado', 'rejeitado', 'suspenso') then raise exception 'Status inválido'; end if;
  if p_status = 'aprovado' and not coalesce(p_cortesia, false)
     and exists (select 1 from public.parceiros where user_id = p_user and pago_em is null) then
    raise exception 'Este parceiro ainda não pagou o cadastro';
  end if;
  if p_cortesia then
    update public.parceiros set pago_em = coalesce(pago_em, now()), pago_valor = coalesce(pago_valor, 0) where user_id = p_user;
  end if;
  update public.parceiros
    set status = p_status, aprovado_em = case when p_status = 'aprovado' then now() else aprovado_em end
    where user_id = p_user;
end;
$$;

create or replace function public.midia_kits_admin()
returns table (user_id uuid, nome text, instagram text, seguidores integer, seguidores_conferido boolean,
  visivel boolean, vip boolean, atualizado_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  return query
    select k.user_id, p.nome, p.instagram, k.seguidores, k.seguidores_conferido, k.visivel, public.eh_vip(k.user_id), k.atualizado_em
    from public.midia_kit k join public.profiles p on p.id = k.user_id
    order by k.seguidores_conferido, k.atualizado_em desc limit 300;
end;
$$;

create or replace function public.conferir_seguidores(p_user uuid, p_conferido boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  update public.midia_kit set seguidores_conferido = p_conferido where user_id = p_user;
end;
$$;

-- Denúncias: mostra o nome da marca quando o denunciado ou o denunciante é parceiro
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
      d.denunciado_id,
      coalesce(a.nome, pa.nome || ' (marca)'), coalesce(a.instagram, pa.instagram), coalesce(a.status, pa.status),
      (select count(*)::integer from public.denuncias x where x.denunciado_id = d.denunciado_id),
      coalesce(b.nome, pb.nome || ' (marca)'), coalesce(b.instagram, pb.instagram)
    from public.denuncias d
    left join public.profiles a on a.id = d.denunciado_id
    left join public.parceiros pa on pa.user_id = d.denunciado_id
    left join public.profiles b on b.id = d.denunciante_id
    left join public.parceiros pb on pb.user_id = d.denunciante_id
    where d.status = p_status
    order by d.criado_em desc
    limit 200;
end;
$$;

-- Suspender pela denúncia também suspende a conta de marca
create or replace function public.resolver_denuncia(p_id bigint, p_suspender boolean default false)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_alvo uuid;
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  update public.denuncias set status = 'resolvida', resolvido_em = now() where id = p_id returning denunciado_id into v_alvo;
  if p_suspender and v_alvo is not null then
    update public.profiles set status = 'suspenso' where id = v_alvo;
    update public.parceiros set status = 'suspenso' where user_id = v_alvo;
  end if;
end;
$$;

-- Pagamentos no admin: mostra também as taxas de cadastro das marcas
create or replace function public.pagamentos_admin()
returns table (id text, nome text, instagram text, valor numeric, metodo text, status text, criado_em timestamptz, vip_ate timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  return query
    select g.id,
      case when g.tipo = 'parceiro' then coalesce(pa.nome, '?') || ' (cadastro de marca)' else p.nome end,
      coalesce(p.instagram, pa.instagram), g.valor, g.metodo, g.status, g.criado_em,
      case when g.tipo = 'parceiro' then null else v.ate end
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
  public.parceiro_aprovado(uuid), public.ve_midia_kit(), public.participa_proposta(uuid),
  public.meu_midia_kit(), public.salvar_midia_kit(integer, text[], integer, integer, integer, integer, boolean, boolean, boolean, text),
  public.meu_parceiro(), public.cadastrar_parceiro(text, text, text, text, text),
  public.catalogo_marcas(text, text, text, integer, integer, boolean, text), public.midia_kit_de(uuid),
  public.enviar_proposta(uuid, text, text, integer), public.responder_proposta(uuid, boolean), public.encerrar_proposta(uuid),
  public.minhas_propostas(), public.enviar_mensagem_proposta(uuid, text), public.marcar_proposta_lida(uuid),
  public.denunciar_proposta(uuid, text, text),
  public.criar_oportunidade_parceiro(text, text, text), public.encerrar_minha_oportunidade(uuid),
  public.minhas_oportunidades_parceiro(), public.listar_oportunidades(),
  public.parceiros_admin(text), public.definir_status_parceiro(uuid, text, boolean), public.midia_kits_admin(),
  public.conferir_seguidores(uuid, boolean)
  from public, anon;

grant execute on function
  public.participa_proposta(uuid), public.ve_midia_kit(),
  public.meu_midia_kit(), public.salvar_midia_kit(integer, text[], integer, integer, integer, integer, boolean, boolean, boolean, text),
  public.meu_parceiro(), public.cadastrar_parceiro(text, text, text, text, text),
  public.catalogo_marcas(text, text, text, integer, integer, boolean, text), public.midia_kit_de(uuid),
  public.enviar_proposta(uuid, text, text, integer), public.responder_proposta(uuid, boolean), public.encerrar_proposta(uuid),
  public.minhas_propostas(), public.enviar_mensagem_proposta(uuid, text), public.marcar_proposta_lida(uuid),
  public.denunciar_proposta(uuid, text, text),
  public.criar_oportunidade_parceiro(text, text, text), public.encerrar_minha_oportunidade(uuid),
  public.minhas_oportunidades_parceiro(), public.listar_oportunidades(),
  public.parceiros_admin(text), public.definir_status_parceiro(uuid, text, boolean), public.midia_kits_admin(),
  public.conferir_seguidores(uuid, boolean)
  to authenticated;

revoke execute on function public.registrar_pagamento_parceiro(text, uuid, numeric, text, text) from public, anon, authenticated;
grant execute on function public.registrar_pagamento_parceiro(text, uuid, numeric, text, text) to service_role;
