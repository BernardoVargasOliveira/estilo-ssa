-- Estilo SSA: regras do membro grátis (decididas pelo Bernardo em 18/12)
-- Rode no Supabase DEPOIS do 0007_marcas.sql: SQL Editor > cole este arquivo inteiro > Run
-- Pode rodar mais de uma vez sem problema.
-- Regras:
--   * chat entre membros é do VIP: só VIP pede conversa, aceita pedido e manda mensagem
--     (o grátis ainda pode recusar um pedido; propostas de marcas não mudam);
--   * Perto de mim funciona no grátis, mas a lista vem sem o Instagram, então o grátis não abre o perfil;
--   * o top 5 do ranking para o grátis fica no site (src/lib/vip.ts).

-- Funções originais guardadas com outro nome (só na primeira vez)
do $$
begin
  if to_regprocedure('public.pedir_conexao_base(uuid)') is null then
    alter function public.pedir_conexao(uuid) rename to pedir_conexao_base;
  end if;
  if to_regprocedure('public.responder_conexao_base(uuid, boolean)') is null then
    alter function public.responder_conexao(uuid, boolean) rename to responder_conexao_base;
  end if;
  if to_regprocedure('public.enviar_mensagem_base(uuid, text)') is null then
    alter function public.enviar_mensagem(uuid, text) rename to enviar_mensagem_base;
  end if;
  if to_regprocedure('public.perto_de_mim_base(text)') is null then
    alter function public.perto_de_mim(text) rename to perto_de_mim_base;
  end if;
end $$;

revoke execute on function
  public.pedir_conexao_base(uuid), public.responder_conexao_base(uuid, boolean),
  public.enviar_mensagem_base(uuid, text), public.perto_de_mim_base(text)
  from public, anon, authenticated;

create or replace function public.pedir_conexao(p_para uuid)
returns text language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre para pedir uma conversa'; end if;
  if not public.eh_vip(auth.uid()) then raise exception 'Conversar no chat é do VIP'; end if;
  return public.pedir_conexao_base(p_para);
end;
$$;

create or replace function public.responder_conexao(p_conexao uuid, p_aceitar boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if p_aceitar and not public.eh_vip(auth.uid()) then raise exception 'Para aceitar e conversar, vire VIP'; end if;
  perform public.responder_conexao_base(p_conexao, p_aceitar);
end;
$$;

create or replace function public.enviar_mensagem(p_conexao uuid, p_texto text)
returns bigint language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre de novo para conversar'; end if;
  if not public.eh_vip(auth.uid()) then raise exception 'Mandar mensagens é do VIP'; end if;
  return public.enviar_mensagem_base(p_conexao, p_texto);
end;
$$;

-- Grátis vê a lista, mas sem o Instagram (sem link para o perfil)
create or replace function public.perto_de_mim(p_categoria text default null)
returns table (id uuid, nome text, instagram text, bairro text, categoria text, capa text, faixa text, ordem integer)
language plpgsql volatile security definer set search_path = public as $$
declare
  v_vip boolean := public.eh_vip(auth.uid());
begin
  return query
    select b.id, b.nome, case when v_vip then b.instagram end, b.bairro, b.categoria, b.capa, b.faixa, b.ordem
    from public.perto_de_mim_base(p_categoria) b
    order by b.ordem, b.nome;
end;
$$;

revoke execute on function
  public.pedir_conexao(uuid), public.responder_conexao(uuid, boolean),
  public.enviar_mensagem(uuid, text), public.perto_de_mim(text)
  from public, anon;
grant execute on function
  public.pedir_conexao(uuid), public.responder_conexao(uuid, boolean),
  public.enviar_mensagem(uuid, text), public.perto_de_mim(text)
  to authenticated;
