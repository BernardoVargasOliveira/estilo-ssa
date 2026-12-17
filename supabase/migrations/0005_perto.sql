-- Estilo SSA: "Perto de mim" (localização opcional e aproximada)
-- Rode no Supabase: SQL Editor > cole este arquivo inteiro > Run
-- Regras de privacidade:
--   * desligado por padrão; só liga quando a própria pessoa toca no botão e aceita o aviso;
--   * só quem também ligou aparece, e só quem ligou consegue ver a lista (é uma troca);
--   * nunca guardamos o ponto exato: o banco só guarda o centro de um quadrado de ~1 km;
--   * ninguém lê essa tabela direto: a distância é calculada aqui no banco e a pessoa só recebe
--     uma faixa ("até 2 km", "2 a 5 km"...), nunca coordenadas;
--   * a localização some sozinha quando o tempo escolhido acaba (no máximo 8 horas) ou ao desligar;
--   * mudar de lugar tem limite (1 vez a cada 10 minutos, 12 por dia), para ninguém "andar"
--     com um GPS falso tentando descobrir onde alguém está;
--   * bloqueios valem nos dois sentidos, e perfis suspensos ou não aprovados não aparecem.

-- ---------- Tabelas ----------
create table if not exists public.localizacoes (
  user_id uuid primary key references public.profiles on delete cascade,
  lat_q double precision not null,   -- centro do quadrado de ~1 km, nunca o ponto exato
  lng_q double precision not null,
  ativo_ate timestamptz not null,
  ligado_em timestamptz not null default now()
);
create index if not exists localizacoes_ativo_idx on public.localizacoes (ativo_ate);

-- Só guarda QUANDO a pessoa mudou de lugar (nenhuma coordenada), para o limite anti-abuso.
create table if not exists public.localizacao_controle (
  user_id uuid primary key references auth.users on delete cascade,
  ultima_troca timestamptz not null,
  dia date not null,
  trocas_dia integer not null default 0
);

alter table public.localizacoes enable row level security;
alter table public.localizacao_controle enable row level security;
revoke all on public.localizacoes, public.localizacao_controle from anon, authenticated;

-- ---------- Ligar / atualizar ----------
-- p_lat e p_lng chegam já arredondados pelo navegador; aqui arredondamos de novo para o quadrado.
-- Devolve até quando fica ligado.
create or replace function public.ligar_localizacao(p_lat double precision, p_lng double precision, p_horas integer default 3)
returns timestamptz language plpgsql volatile security definer set search_path = public as $$
declare
  v_eu uuid := auth.uid();
  v_lat double precision;
  v_lng double precision;
  v_ate timestamptz;
  v_atual public.localizacoes;
  v_ctl public.localizacao_controle;
  v_hoje date := (now() at time zone 'America/Bahia')::date;
begin
  if v_eu is null then raise exception 'Entre na sua conta para usar Perto de mim'; end if;
  if not public.perfil_aprovado(v_eu) then
    raise exception 'Para usar Perto de mim, você precisa de um perfil aprovado. Crie o seu em Meu perfil.';
  end if;
  if p_lat is null or p_lng is null then raise exception 'Não recebemos sua localização'; end if;
  if p_lat not between -13.15 and -12.50 or p_lng not between -38.75 and -38.10 then
    raise exception 'Por enquanto, Perto de mim só funciona em Salvador e região.';
  end if;
  if p_horas not in (1, 3, 8) then p_horas := 3; end if;

  delete from public.localizacoes where ativo_ate < now();

  v_lat := floor(p_lat * 100) / 100 + 0.005;
  v_lng := floor(p_lng * 100) / 100 + 0.005;
  v_ate := now() + make_interval(hours => p_horas);

  select * into v_atual from public.localizacoes where user_id = v_eu;

  -- Mesmo quadrado de antes: só renova o tempo, não conta como troca.
  if v_atual.user_id is not null and v_atual.lat_q = v_lat and v_atual.lng_q = v_lng then
    update public.localizacoes set ativo_ate = v_ate where user_id = v_eu;
    return v_ate;
  end if;

  select * into v_ctl from public.localizacao_controle where user_id = v_eu for update;
  if v_ctl.user_id is not null then
    if v_ctl.ultima_troca > now() - interval '10 minutes' then
      raise exception 'Você mudou de lugar há pouco. Tente de novo em % min.',
        greatest(1, ceil(extract(epoch from (v_ctl.ultima_troca + interval '10 minutes' - now())) / 60)::integer);
    end if;
    if v_ctl.dia = v_hoje and v_ctl.trocas_dia >= 12 then
      raise exception 'Você já atualizou sua localização muitas vezes hoje. Tente amanhã.';
    end if;
  end if;

  insert into public.localizacao_controle (user_id, ultima_troca, dia, trocas_dia)
    values (v_eu, now(), v_hoje, 1)
    on conflict (user_id) do update set
      ultima_troca = now(),
      trocas_dia = case when localizacao_controle.dia = v_hoje then localizacao_controle.trocas_dia + 1 else 1 end,
      dia = v_hoje;

  insert into public.localizacoes (user_id, lat_q, lng_q, ativo_ate, ligado_em)
    values (v_eu, v_lat, v_lng, v_ate, now())
    on conflict (user_id) do update set lat_q = excluded.lat_q, lng_q = excluded.lng_q, ativo_ate = excluded.ativo_ate;
  return v_ate;
end;
$$;

-- ---------- Desligar ----------
create or replace function public.desligar_localizacao()
returns void language sql volatile security definer set search_path = public as $$
  delete from public.localizacoes where user_id = auth.uid();
$$;

-- ---------- Meu estado: ligado até quando (null = desligado) ----------
create or replace function public.minha_localizacao()
returns timestamptz language sql stable security definer set search_path = public as $$
  select ativo_ate from public.localizacoes where user_id = auth.uid() and ativo_ate > now();
$$;

-- ---------- Quem está perto ----------
-- Só funciona se EU estiver com a localização ligada. Devolve faixa de distância, nunca coordenadas.
-- Dentro da mesma faixa a ordem é por nome, para não revelar quem está mais perto.
create or replace function public.perto_de_mim(p_categoria text default null)
returns table (id uuid, nome text, instagram text, bairro text, categoria text, capa text, faixa text, ordem integer)
language plpgsql volatile security definer set search_path = public as $$
declare
  v_eu uuid := auth.uid();
  v_minha public.localizacoes;
begin
  if v_eu is null then raise exception 'Entre na sua conta para usar Perto de mim'; end if;
  delete from public.localizacoes where ativo_ate < now();
  select * into v_minha from public.localizacoes where user_id = v_eu;
  if v_minha.user_id is null or not public.perfil_aprovado(v_eu) then return; end if;

  return query
    with d as (
      select p.id, p.nome, p.instagram, p.bairro, p.categoria,
        2 * 6371 * asin(sqrt(
          power(sin(radians(l.lat_q - v_minha.lat_q) / 2), 2)
          + cos(radians(v_minha.lat_q)) * cos(radians(l.lat_q)) * power(sin(radians(l.lng_q - v_minha.lng_q) / 2), 2)
        )) as km
      from public.localizacoes l
      join public.profiles p on p.id = l.user_id and p.status = 'aprovado'
      where l.user_id <> v_eu
        and l.ativo_ate > now()
        and (p_categoria is null or p.categoria = p_categoria)
        and not public.bloqueio_entre(v_eu, l.user_id)
    )
    select d.id, d.nome, d.instagram, d.bairro, d.categoria,
      (select f.caminho from public.fotos f where f.profile_id = d.id order by f.criado_em limit 1),
      case when d.km < 2 then 'Até 2 km' when d.km < 5 then '2 a 5 km' when d.km < 10 then '5 a 10 km'
           when d.km < 20 then '10 a 20 km' else 'Mais de 20 km' end,
      case when d.km < 2 then 1 when d.km < 5 then 2 when d.km < 10 then 3 when d.km < 20 then 4 else 5 end
    from d
    order by 8, 2
    limit 100;
end;
$$;

-- ---------- Limpeza automática a cada 15 minutos (se o pg_cron estiver disponível) ----------
do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'limpar-localizacoes';
  perform cron.schedule('limpar-localizacoes', '*/15 * * * *', 'delete from public.localizacoes where ativo_ate < now()');
exception when others then
  raise notice 'pg_cron indisponível; a limpeza acontece sempre que alguém usa Perto de mim (%).', sqlerrm;
end;
$$;

-- ---------- Quem pode chamar cada função ----------
revoke execute on function
  public.ligar_localizacao(double precision, double precision, integer), public.desligar_localizacao(),
  public.minha_localizacao(), public.perto_de_mim(text)
  from public, anon;
grant execute on function
  public.ligar_localizacao(double precision, double precision, integer), public.desligar_localizacao(),
  public.minha_localizacao(), public.perto_de_mim(text)
  to authenticated;
