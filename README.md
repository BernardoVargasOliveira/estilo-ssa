# Estilo SSA

Ranking de estilo de Salvador: duelos de looks, rankings de mulheres, homens e misto, filtro por bairro e link de voto para os stories. Nome provisório.

Stack: Next.js 16 (App Router) + Tailwind + Supabase (Auth, Postgres, Storage), deploy na Vercel.

## O que tem nesta versão

- Login sem senha (link por e-mail).
- Cadastro de perfil: nome, Instagram, categoria, bairro, data de nascimento (18+ obrigatório no banco), aceite de termos.
- Até 6 fotos por perfil.
- Todo perfil entra como **pendente** e só aparece depois que um admin aprova em `/admin`.
- Duelos em `/votar` (categoria e bairro), pontuação Elo, limite de 50 votos por dia e 1 voto por duelo por dia. Só vota quem está logado.
- Rankings em `/ranking`.
- Página pública `/p/<instagram>` com botão de votar e de seguir. Esse é o link para os stories.
- Botão para apagar perfil e fotos.

Fica para depois: pagamento, prêmios, chat, verificação automática de idade, integração oficial com o Instagram.

## Como colocar no ar

1. **Supabase**: crie um projeto em supabase.com (região São Paulo).
   - SQL Editor: cole e rode `supabase/migrations/0001_inicial.sql`.
   - Authentication > URL Configuration: em *Site URL* coloque a URL do site (ex.: `https://estilo-ssa.vercel.app`) e em *Redirect URLs* adicione `https://estilo-ssa.vercel.app/auth/confirm` e `http://localhost:3000/auth/confirm`.
   - Project Settings > API: copie a *Project URL* e a *publishable key*.
2. **Vercel**: importe este repositório e configure as variáveis:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` (a URL final do site, sem barra no fim)
3. **Virar admin**: entre no site uma vez com seu e-mail, depois rode no SQL Editor:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'SEU_EMAIL';
   ```
   e acesse `/admin`.

## Rodar no computador

```bash
cp .env.example .env.local   # preencha com os dados do Supabase
npm install
npm run dev
```

## Antes de cobrar ou dar prêmio

- Verificação real de idade e identidade (documento + selfie).
- Regulamento do prêmio e checagem da Lei 5.768/1971 com advogado.
- Termos e política de privacidade revisados (a página `/termos` é provisória).
- Trocar o e-mail de denúncia em `src/app/p/[instagram]/page.tsx`.
- E-mail próprio para o login (o envio padrão do Supabase tem limite baixo por hora): configure um SMTP como Resend em Authentication > SMTP.
