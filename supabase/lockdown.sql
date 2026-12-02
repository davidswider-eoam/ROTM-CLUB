-- ROTM Club: lock database to logged-in staff only.
-- Run once in Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Safe to re-run.

do $$
declare t text;
begin
  foreach t in array array['subscribers','catalog','history','app_config'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "staff_only" on public.%I', t);
    execute format(
      'create policy "staff_only" on public.%I for all to authenticated using (true) with check (true)', t);
    -- Remove any access for logged-out (anon) visitors
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- Check: every table should show rowsecurity = true
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename in ('subscribers','catalog','history','app_config');
