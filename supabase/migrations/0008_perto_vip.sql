-- Estilo SSA: Perto de mim passa a ser só do VIP
-- Rode no Supabase DEPOIS do 0007_marcas.sql: SQL Editor > cole este arquivo inteiro > Run
-- Pode rodar mais de uma vez sem problema.
-- Regras:
--   * só VIP ativo liga a localização e vê quem está perto;
--   * na lista só aparece quem também é VIP ativo (se o VIP acabar, a pessoa some na hora);
--   * desligar continua liberado para todo mundo.

-- Guarda as funções originais com outro nome (só na primeira vez)
do $$
begin
  if to_regprocedure('public.ligar_localizacao_base(double precision, double precision, integer)') is null then
    alter function public.ligar_localizacao(double precision, double precision, integer) rename to ligar_localizacao_base;
  end if;
  if to_regprocedure('public.perto_de_mim_base(text)') is null then
    alter function public.perto_de_mim(text) rename to perto_de_mim_base;
  end if;
end $$;

-- Ninguém chama as originais pelo navegador
revoke execute on function public.ligar_localizacao_base(double precision, double precision, integer), public.perto_de_mim_base(text)
  from public, anon, authenticated;

create or replace function public.ligar_localizacao(p_lat double precision, p_lng double precision, p_horas integer default 3)
returns timestamptz language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta para usar Perto de mim'; end if;
  if not public.eh_vip(auth.uid()) then raise exception 'Perto de mim é do VIP'; end if;
  return public.ligar_localizacao_base(p_lat, p_lng, p_horas);
end;
$$;

create or replace function public.perto_de_mim(p_categoria text default null)
returns table (id uuid, nome text, instagram text, bairro text, categoria text, capa text, faixa text, ordem integer)
language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta para usar Perto de mim'; end if;
  if not public.eh_vip(auth.uid()) then return; end if;
  return query select b.* from public.perto_de_mim_base(p_categoria) b where public.eh_vip(b.id) order by b.ordem, b.nome;
end;
$$;

-- Quem não é mais VIP sai da lista de localizações
delete from public.localizacoes l where not public.eh_vip(l.user_id);

revoke execute on function public.ligar_localizacao(double precision, double precision, integer), public.perto_de_mim(text) from public, anon;
grant execute on function public.ligar_localizacao(double precision, double precision, integer), public.perto_de_mim(text) to authenticated;
