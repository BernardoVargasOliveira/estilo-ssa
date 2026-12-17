-- Estilo SSA: esquema inicial (versão simples)
-- Rode no Supabase: SQL Editor > cole este arquivo > Run

-- ---------- Admins ----------
create table public.admins (
  user_id uuid primary key references auth.users on delete cascade
);
alter table public.admins enable row level security;
-- ninguém lê/escreve pela API; admins são cadastrados pelo SQL Editor

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- Perfis ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nome text not null check (char_length(nome) between 2 and 40),
  instagram text not null unique check (instagram ~ '^[a-z0-9._]{1,30}$'),
  categoria text not null check (categoria in ('mulher', 'homem')),
  bairro text not null,
  bio text check (char_length(bio) <= 160),
  nascimento date not null check (nascimento <= (current_date - interval '18 years')),
  aceitou_termos_em timestamptz not null default now(),
  status text not null default 'pendente'
    check (status in ('pendente', 'aprovado', 'rejeitado', 'suspenso')),
  rating integer not null default 1000,
  vitorias integer not null default 0,
  derrotas integer not null default 0,
  criado_em timestamptz not null default now()
);
create index on public.profiles (status, categoria, rating desc);
alter table public.profiles enable row level security;

create policy "perfis aprovados são públicos" on public.profiles
  for select using (status = 'aprovado');
create policy "dono vê o próprio perfil" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "admin vê todos" on public.profiles
  for select to authenticated using (public.is_admin());
create policy "dono cria o próprio perfil" on public.profiles
  for insert to authenticated with check (id = auth.uid() and status = 'pendente');
create policy "dono edita o próprio perfil" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "dono apaga o próprio perfil" on public.profiles
  for delete to authenticated using (id = auth.uid());

-- o dono só pode mexer nesses campos; status e rating ficam protegidos
revoke update on public.profiles from authenticated, anon;
grant update (nome, instagram, categoria, bairro, bio) on public.profiles to authenticated;
revoke insert on public.profiles from anon;
grant insert (id, nome, instagram, categoria, bairro, bio, nascimento) on public.profiles to authenticated;

-- ---------- Fotos ----------
create table public.fotos (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles on delete cascade,
  caminho text not null,
  criado_em timestamptz not null default now()
);
alter table public.fotos enable row level security;
create policy "fotos de perfis aprovados são públicas" on public.fotos
  for select using (exists (select 1 from public.profiles p where p.id = profile_id and p.status = 'aprovado'));
create policy "dono vê suas fotos" on public.fotos
  for select to authenticated using (profile_id = auth.uid());
create policy "admin vê todas as fotos" on public.fotos
  for select to authenticated using (public.is_admin());
create or replace function public.total_fotos(p_profile uuid)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.fotos where profile_id = p_profile;
$$;
create policy "dono adiciona fotos" on public.fotos
  for insert to authenticated
  with check (profile_id = auth.uid() and public.total_fotos(auth.uid()) < 6);
create policy "dono apaga fotos" on public.fotos
  for delete to authenticated using (profile_id = auth.uid());

-- ---------- Votos ----------
create table public.votos (
  id bigint generated always as identity primary key,
  eleitor_id uuid not null references auth.users on delete cascade,
  vencedor_id uuid not null references public.profiles on delete cascade,
  perdedor_id uuid not null references public.profiles on delete cascade,
  criado_em timestamptz not null default now()
);
create index on public.votos (eleitor_id, criado_em);
alter table public.votos enable row level security;
-- sem políticas: votos só entram pela função votar()

-- Sorteia um duelo. categoria: 'mulher', 'homem' ou null (misto).
-- p_foco: perfil que deve aparecer (link "vota em mim").
create or replace function public.sortear_duelo(
  p_categoria text default null, p_bairro text default null, p_foco uuid default null)
returns setof public.profiles language plpgsql volatile security definer set search_path = public as $$
declare
  v_eu uuid := coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid);
  v_foco public.profiles;
begin
  if p_foco is not null then
    select * into v_foco from public.profiles where id = p_foco and status = 'aprovado';
  end if;
  if v_foco.id is not null and v_foco.id <> v_eu then
    return next v_foco;
    return query
      select * from public.profiles
      where status = 'aprovado' and categoria = v_foco.categoria
        and id not in (v_foco.id, v_eu)
      order by random() limit 1;
  else
    return query
      select * from public.profiles
      where status = 'aprovado'
        and (p_categoria is null or categoria = p_categoria)
        and (p_bairro is null or bairro = p_bairro)
        and id <> v_eu
      order by random() limit 2;
  end if;
end;
$$;

-- Registra um voto e atualiza o rating (Elo, K = 32)
create or replace function public.votar(p_vencedor uuid, p_perdedor uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_eleitor uuid := auth.uid();
  v_rv integer; v_rp integer; v_esperado numeric; v_delta integer;
  limite_diario constant integer := 50;
begin
  if v_eleitor is null then raise exception 'Entre para votar'; end if;
  if p_vencedor = p_perdedor then raise exception 'Duelo inválido'; end if;
  if v_eleitor in (p_vencedor, p_perdedor) then raise exception 'Você não pode votar no seu próprio duelo'; end if;

  if (select count(*) from public.votos
      where eleitor_id = v_eleitor and criado_em > now() - interval '1 day') >= limite_diario then
    raise exception 'Você atingiu o limite de % votos por dia', limite_diario;
  end if;

  if exists (select 1 from public.votos
             where eleitor_id = v_eleitor and criado_em > now() - interval '1 day'
               and least(vencedor_id, perdedor_id) = least(p_vencedor, p_perdedor)
               and greatest(vencedor_id, perdedor_id) = greatest(p_vencedor, p_perdedor)) then
    raise exception 'Você já votou nesse duelo hoje';
  end if;

  select rating into v_rv from public.profiles where id = p_vencedor and status = 'aprovado' for update;
  select rating into v_rp from public.profiles where id = p_perdedor and status = 'aprovado' for update;
  if v_rv is null or v_rp is null then raise exception 'Perfil indisponível'; end if;

  v_esperado := 1 / (1 + power(10, (v_rp - v_rv) / 400.0));
  v_delta := greatest(1, round(32 * (1 - v_esperado)));

  insert into public.votos (eleitor_id, vencedor_id, perdedor_id) values (v_eleitor, p_vencedor, p_perdedor);
  update public.profiles set rating = rating + v_delta, vitorias = vitorias + 1 where id = p_vencedor;
  update public.profiles set rating = rating - v_delta, derrotas = derrotas + 1 where id = p_perdedor;
end;
$$;

-- Admin muda status de um perfil
create or replace function public.definir_status(p_profile uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas admins'; end if;
  update public.profiles set status = p_status where id = p_profile;
end;
$$;

revoke execute on function public.votar(uuid, uuid) from public, anon;
revoke execute on function public.definir_status(uuid, text) from public, anon;
grant execute on function public.votar(uuid, uuid) to authenticated;
grant execute on function public.definir_status(uuid, text) to authenticated;

-- ---------- Storage ----------
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', true)
on conflict (id) do nothing;

create policy "dono envia fotos na própria pasta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "dono apaga fotos da própria pasta" on storage.objects
  for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Permissões explícitas da API ----------
-- (funciona mesmo se "Grant API access to new tables automatically" estiver desligado)
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.fotos to anon, authenticated;
grant delete on public.profiles to authenticated;
grant insert, delete on public.fotos to authenticated;
revoke all on public.votos, public.admins from anon, authenticated;
grant execute on function public.sortear_duelo(text, text, uuid) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.total_fotos(uuid) to authenticated;
