-- Números da home, "Em alta na semana" e contador de votos do dia

create or replace function public.estatisticas()
returns table (perfis integer, votos_hoje integer)
language sql stable security definer set search_path = public as $$
  select
    (select count(*)::integer from public.profiles where status = 'aprovado'),
    (select count(*)::integer from public.votos where criado_em > now() - interval '1 day');
$$;

create or replace function public.em_alta_semana(p_limite integer default 8)
returns table (id uuid, nome text, instagram text, bairro text, categoria text, vitorias_semana integer)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome, p.instagram, p.bairro, p.categoria, count(v.id)::integer
  from public.votos v
  join public.profiles p on p.id = v.vencedor_id and p.status = 'aprovado'
  where v.criado_em > now() - interval '7 days'
  group by p.id
  order by count(v.id) desc
  limit least(p_limite, 20);
$$;

create or replace function public.meus_votos_hoje()
returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.votos
  where eleitor_id = auth.uid() and criado_em > now() - interval '1 day';
$$;

grant execute on function public.estatisticas() to anon, authenticated;
grant execute on function public.em_alta_semana(integer) to anon, authenticated;
revoke execute on function public.meus_votos_hoje() from public, anon;
grant execute on function public.meus_votos_hoje() to authenticated;
