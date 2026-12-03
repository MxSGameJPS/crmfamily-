-- CRM Family - Gestão doméstica + comparação de fornecedores - 2026-12-03
-- Substitui a experiência operacional da antiga House Pet por controle pessoal/familiar
-- e adiciona ofertas de produtos por fornecedor para Sedux e Schemmer Cell.

-- ---------------------------------------------------------------------------
-- 1. Reclassifica a antiga House Pet como núcleo doméstico.
-- Mantém o registro/slug para não quebrar usuários e históricos existentes.
-- ---------------------------------------------------------------------------

update public.companies
set business_type = 'household'
where slug in ('house-pet', 'petshop');

-- ---------------------------------------------------------------------------
-- 2. Produto x fornecedor x preço.
-- ---------------------------------------------------------------------------

create table if not exists public.supplier_products (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  supplier_product_code text,
  price numeric(14,2) not null check (price >= 0),
  min_quantity numeric(14,3) not null default 1 check (min_quantity > 0),
  notes text,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id, supplier_id, product_id)
);

create index if not exists supplier_products_company_product_price_idx
  on public.supplier_products(company_id, product_id, price);

create index if not exists supplier_products_supplier_idx
  on public.supplier_products(supplier_id);

drop trigger if exists supplier_products_updated_at on public.supplier_products;
create trigger supplier_products_updated_at
before update on public.supplier_products
for each row execute function public.set_updated_at();

alter table public.supplier_products enable row level security;

drop policy if exists supplier_products_select on public.supplier_products;
create policy supplier_products_select on public.supplier_products
for select to authenticated
using (
  (auth.jwt()->'app_metadata'->>'role') = 'super_admin'
  or company_id = nullif(auth.jwt()->'app_metadata'->>'company_id','')::uuid
);

drop policy if exists supplier_products_insert on public.supplier_products;
create policy supplier_products_insert on public.supplier_products
for insert to authenticated
with check (
  (auth.jwt()->'app_metadata'->>'role') in ('store_admin','store_user')
  and company_id = nullif(auth.jwt()->'app_metadata'->>'company_id','')::uuid
);

drop policy if exists supplier_products_update on public.supplier_products;
create policy supplier_products_update on public.supplier_products
for update to authenticated
using (
  (auth.jwt()->'app_metadata'->>'role') in ('store_admin','store_user')
  and company_id = nullif(auth.jwt()->'app_metadata'->>'company_id','')::uuid
)
with check (
  (auth.jwt()->'app_metadata'->>'role') in ('store_admin','store_user')
  and company_id = nullif(auth.jwt()->'app_metadata'->>'company_id','')::uuid
);

drop policy if exists supplier_products_delete on public.supplier_products;
create policy supplier_products_delete on public.supplier_products
for delete to authenticated
using (
  (auth.jwt()->'app_metadata'->>'role') in ('store_admin','store_user')
  and company_id = nullif(auth.jwt()->'app_metadata'->>'company_id','')::uuid
);

grant select, insert, update, delete on public.supplier_products to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Gestão pessoal, familiar e da casa.
-- ---------------------------------------------------------------------------

create table if not exists public.household_members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  name text not null,
  relation text,
  phone text,
  birth_date date,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.household_shopping_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  item_name text not null,
  category text,
  quantity numeric(14,3) not null default 1 check (quantity > 0),
  unit text,
  estimated_price numeric(14,2) not null default 0 check (estimated_price >= 0),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  notes text,
  is_purchased boolean not null default false,
  purchased_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.household_tasks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  title text not null,
  assigned_member_id uuid references public.household_members(id) on delete set null,
  due_date date,
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  notes text,
  status text not null default 'pending' check (status in ('pending','done','cancelled')),
  completed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists household_members_company_idx
  on public.household_members(company_id, is_active, name);

create index if not exists household_shopping_company_status_idx
  on public.household_shopping_items(company_id, is_purchased, priority, created_at);

create index if not exists household_tasks_company_status_due_idx
  on public.household_tasks(company_id, status, due_date);

drop trigger if exists household_members_updated_at on public.household_members;
create trigger household_members_updated_at
before update on public.household_members
for each row execute function public.set_updated_at();

drop trigger if exists household_shopping_items_updated_at on public.household_shopping_items;
create trigger household_shopping_items_updated_at
before update on public.household_shopping_items
for each row execute function public.set_updated_at();

drop trigger if exists household_tasks_updated_at on public.household_tasks;
create trigger household_tasks_updated_at
before update on public.household_tasks
for each row execute function public.set_updated_at();

alter table public.household_members enable row level security;
alter table public.household_shopping_items enable row level security;
alter table public.household_tasks enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array[
    'household_members',
    'household_shopping_items',
    'household_tasks'
  ]
  loop
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((auth.jwt()->''app_metadata''->>''role'') = ''super_admin'' or company_id = nullif(auth.jwt()->''app_metadata''->>''company_id'','''')::uuid)',
      t || '_select', t
    );

    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((auth.jwt()->''app_metadata''->>''role'') in (''store_admin'',''store_user'') and company_id = nullif(auth.jwt()->''app_metadata''->>''company_id'','''')::uuid)',
      t || '_insert', t
    );

    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using ((auth.jwt()->''app_metadata''->>''role'') in (''store_admin'',''store_user'') and company_id = nullif(auth.jwt()->''app_metadata''->>''company_id'','''')::uuid) with check ((auth.jwt()->''app_metadata''->>''role'') in (''store_admin'',''store_user'') and company_id = nullif(auth.jwt()->''app_metadata''->>''company_id'','''')::uuid)',
      t || '_update', t
    );

    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((auth.jwt()->''app_metadata''->>''role'') in (''store_admin'',''store_user'') and company_id = nullif(auth.jwt()->''app_metadata''->>''company_id'','''')::uuid)',
      t || '_delete', t
    );
  end loop;
end
$$;

grant select, insert, update, delete on
  public.household_members,
  public.household_shopping_items,
  public.household_tasks
to authenticated;
