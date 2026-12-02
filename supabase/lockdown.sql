-- ROTM Club: database setup. Safe to re-run any time.
-- Applied to production on 2026-12-02.

-- 1) Remove ALL old policies (some allowed logged-out access) and
--    replace with a single "logged-in staff only" policy per table.
do $$
declare t text; p record;
begin
  foreach t in array array['subscribers','catalog','history','app_config'] loop
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "staff_only" on public.%I for all to authenticated using (true) with check (true)', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- 2) Columns for tracking numbers and address overrides
alter table public.subscribers add column if not exists tracking jsonb default '{}'::jsonb;
alter table public.subscribers add column if not exists address_override jsonb;

-- Check: each table should list only "staff_only [authenticated]"
select tablename, policyname, roles from pg_policies
where schemaname = 'public' order by 1;
