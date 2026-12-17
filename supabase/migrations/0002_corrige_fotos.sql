-- Corrige o limite de 6 fotos (a regra antiga consultava a própria tabela e dava erro de recursão)
create or replace function public.total_fotos(p_profile uuid)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.fotos where profile_id = p_profile;
$$;
grant execute on function public.total_fotos(uuid) to authenticated;

drop policy if exists "dono adiciona fotos" on public.fotos;
create policy "dono adiciona fotos" on public.fotos
  for insert to authenticated
  with check (profile_id = auth.uid() and public.total_fotos(auth.uid()) < 6);
