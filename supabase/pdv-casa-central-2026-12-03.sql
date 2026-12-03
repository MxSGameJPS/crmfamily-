-- CRM Family - Casa & Família no PDV Central - 2026-12-03
-- Permite que o operador autenticado pela Schemmer use o /caixa como central
-- para o núcleo doméstico, sem transformar Casa & Família em empresa de venda.

-- Leituras do núcleo doméstico pelo operador do PDV Central.
drop policy if exists household_members_pos_hub_select on public.household_members;
create policy household_members_pos_hub_select
on public.household_members
for select to authenticated
using (
  (select public.pos_hub_operator())
  and exists (
    select 1 from public.companies c
    where c.id = household_members.company_id
      and c.is_active = true
      and c.business_type = 'household'
  )
);

drop policy if exists household_shopping_pos_hub_select on public.household_shopping_items;
create policy household_shopping_pos_hub_select
on public.household_shopping_items
for select to authenticated
using (
  (select public.pos_hub_operator())
  and exists (
    select 1 from public.companies c
    where c.id = household_shopping_items.company_id
      and c.is_active = true
      and c.business_type = 'household'
  )
);

drop policy if exists household_shopping_pos_hub_insert on public.household_shopping_items;
create policy household_shopping_pos_hub_insert
on public.household_shopping_items
for insert to authenticated
with check (
  (select public.pos_hub_operator())
  and exists (
    select 1 from public.companies c
    where c.id = household_shopping_items.company_id
      and c.is_active = true
      and c.business_type = 'household'
  )
);

drop policy if exists household_shopping_pos_hub_update on public.household_shopping_items;
create policy household_shopping_pos_hub_update
on public.household_shopping_items
for update to authenticated
using (
  (select public.pos_hub_operator())
  and exists (
    select 1 from public.companies c
    where c.id = household_shopping_items.company_id
      and c.is_active = true
      and c.business_type = 'household'
  )
)
with check (
  (select public.pos_hub_operator())
  and exists (
    select 1 from public.companies c
    where c.id = household_shopping_items.company_id
      and c.is_active = true
      and c.business_type = 'household'
  )
);

drop policy if exists household_tasks_pos_hub_select on public.household_tasks;
create policy household_tasks_pos_hub_select
on public.household_tasks
for select to authenticated
using (
  (select public.pos_hub_operator())
  and exists (
    select 1 from public.companies c
    where c.id = household_tasks.company_id
      and c.is_active = true
      and c.business_type = 'household'
  )
);

drop policy if exists household_tasks_pos_hub_insert on public.household_tasks;
create policy household_tasks_pos_hub_insert
on public.household_tasks
for insert to authenticated
with check (
  (select public.pos_hub_operator())
  and exists (
    select 1 from public.companies c
    where c.id = household_tasks.company_id
      and c.is_active = true
      and c.business_type = 'household'
  )
);

drop policy if exists household_tasks_pos_hub_update on public.household_tasks;
create policy household_tasks_pos_hub_update
on public.household_tasks
for update to authenticated
using (
  (select public.pos_hub_operator())
  and exists (
    select 1 from public.companies c
    where c.id = household_tasks.company_id
      and c.is_active = true
      and c.business_type = 'household'
  )
)
with check (
  (select public.pos_hub_operator())
  and exists (
    select 1 from public.companies c
    where c.id = household_tasks.company_id
      and c.is_active = true
      and c.business_type = 'household'
  )
);

drop policy if exists financial_pos_hub_household_select on public.financial_transactions;
create policy financial_pos_hub_household_select
on public.financial_transactions
for select to authenticated
using (
  (select public.pos_hub_operator())
  and exists (
    select 1 from public.companies c
    where c.id = financial_transactions.company_id
      and c.is_active = true
      and c.business_type = 'household'
  )
);

drop policy if exists financial_pos_hub_household_insert on public.financial_transactions;
create policy financial_pos_hub_household_insert
on public.financial_transactions
for insert to authenticated
with check (
  (select public.pos_hub_operator())
  and exists (
    select 1 from public.companies c
    where c.id = financial_transactions.company_id
      and c.is_active = true
      and c.business_type = 'household'
  )
);

-- Segurança: as RPCs comerciais do PDV Central não podem operar no núcleo doméstico.
create or replace function public.pos_hub_apply_company(p_company_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claims jsonb;
  v_app_metadata jsonb;
begin
  if not public.pos_hub_operator() then
    raise exception 'Este operador não possui acesso ao PDV Central';
  end if;

  if not exists (
    select 1
    from public.companies
    where id = p_company_id
      and is_active = true
      and coalesce(business_type, '') <> 'household'
  ) then
    raise exception 'Empresa inválida para operação comercial';
  end if;

  v_claims := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb,
    '{}'::jsonb
  );

  v_app_metadata :=
    coalesce(v_claims -> 'app_metadata', '{}'::jsonb)
    || jsonb_build_object('company_id', p_company_id::text);

  v_claims := v_claims || jsonb_build_object('app_metadata', v_app_metadata);

  perform set_config('request.jwt.claims', v_claims::text, true);
end;
$$;

revoke all on function public.pos_hub_apply_company(uuid) from public, anon, authenticated;
