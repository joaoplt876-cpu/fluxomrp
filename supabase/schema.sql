-- FluxoMRP · banco de dados no Supabase
-- Cole este arquivo inteiro em Supabase → SQL Editor → New query → Run.
-- Cada tabela tem user_id e regras RLS: cada usuário (empresa) vê só os próprios dados (multi-tenant).

create table if not exists public.itens (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  codigo     text not null,
  nome       text not null,
  tipo       text not null check (tipo in ('produto final','subconjunto','componente')),
  origem     text not null check (origem in ('fabricado','comprado')),
  ei         numeric not null default 0 check (ei >= 0),          -- estoque inicial
  lt         integer not null default 1 check (lt >= 0),          -- lead time (semanas)
  es         numeric not null default 0 check (es >= 0),          -- estoque de segurança
  politica   text not null default 'L4L' check (politica in ('L4L','MINIMO','FIXO','MULTIPLO')),
  lote       numeric check (lote is null or lote > 0),            -- parâmetro da política de lote
  created_at timestamptz not null default now(),
  unique (user_id, codigo)
);

create table if not exists public.estrutura (            -- BOM: pai → filho → quantidade por pai
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pai     text not null,
  filho   text not null,
  qtd     numeric not null check (qtd > 0),
  unique (user_id, pai, filho),
  check (pai <> filho),
  foreign key (user_id, pai)   references public.itens(user_id, codigo) on update cascade on delete cascade,
  foreign key (user_id, filho) references public.itens(user_id, codigo) on update cascade on delete cascade
);

create table if not exists public.mps (                  -- demanda do produto final
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item    text not null,
  semana  integer not null check (semana >= 1),
  qtd     numeric not null check (qtd >= 0),
  unique (user_id, item, semana),
  foreign key (user_id, item) references public.itens(user_id, codigo) on update cascade on delete cascade
);

create table if not exists public.recebimentos (         -- recebimentos programados
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item    text not null,
  semana  integer not null check (semana >= 1),
  qtd     numeric not null check (qtd > 0),
  foreign key (user_id, item) references public.itens(user_id, codigo) on update cascade on delete cascade
);

create table if not exists public.config (               -- horizonte e nome da empresa
  user_id   uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  horizonte integer not null default 8 check (horizonte between 1 and 52),
  empresa   text
);

alter table public.itens        enable row level security;
alter table public.estrutura    enable row level security;
alter table public.mps          enable row level security;
alter table public.recebimentos enable row level security;
alter table public.config       enable row level security;

do $$
declare t text;
begin
  foreach t in array array['itens','estrutura','mps','recebimentos','config'] loop
    execute format('drop policy if exists "dono" on public.%I', t);
    execute format('create policy "dono" on public.%I for all to authenticated
                    using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
