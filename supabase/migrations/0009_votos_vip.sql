-- Estilo SSA: votos extras do VIP passam a contar no ranking (decisão do Bernardo em 18/12)
-- Rode no Supabase depois dos outros: SQL Editor > cole este arquivo inteiro > Run
-- Pode rodar mais de uma vez sem problema.
-- Grátis: 30 votos por dia. VIP: sem limite (teto de 1000/dia só contra robôs).
-- Todos os votos mexem no ranking.

create or replace function public.votar(p_vencedor uuid, p_perdedor uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_eleitor uuid := auth.uid();
  v_rv integer; v_rp integer; v_esperado numeric; v_delta integer;
  v_hoje integer;
  gratis_por_dia constant integer := 30;
  teto_vip constant integer := 1000;
begin
  if v_eleitor is null then raise exception 'Entre para votar'; end if;
  if p_vencedor = p_perdedor then raise exception 'Duelo inválido'; end if;
  if v_eleitor in (p_vencedor, p_perdedor) then raise exception 'Você não pode votar no seu próprio duelo'; end if;

  select count(*) into v_hoje from public.votos
    where eleitor_id = v_eleitor and criado_em > now() - interval '1 day';

  if v_hoje >= gratis_por_dia and not public.eh_vip(v_eleitor) then
    raise exception 'Você usou seus % votos de hoje. Com o VIP você vota sem limite.', gratis_por_dia;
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

  v_esperado := 1 / (1 + power(10, (v_rp - v_rv) / 400.0));
  v_delta := greatest(1, round(32 * (1 - v_esperado)));

  insert into public.votos (eleitor_id, vencedor_id, perdedor_id, oficial) values (v_eleitor, p_vencedor, p_perdedor, true);
  update public.profiles set rating = rating + v_delta, vitorias = vitorias + 1, popularidade = popularidade + 1 where id = p_vencedor;
  update public.profiles set rating = rating - v_delta, derrotas = derrotas + 1 where id = p_perdedor;
end;
$$;

revoke execute on function public.votar(uuid, uuid) from public, anon;
grant execute on function public.votar(uuid, uuid) to authenticated;
