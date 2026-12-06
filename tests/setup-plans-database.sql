begin;
do $$ begin
 if not (select relrowsecurity from pg_class where oid='public.calvren_setup_plans'::regclass) then raise exception 'RLS missing'; end if;
 if has_table_privilege('anon','public.calvren_setup_plans','SELECT') or has_table_privilege('authenticated','public.calvren_setup_plans','INSERT') or has_table_privilege('authenticated','public.calvren_setup_plans','SELECT') then raise exception 'Unexpected public grant'; end if;
 if not has_table_privilege('service_role','public.calvren_setup_plans','UPDATE') then raise exception 'Missing service update grant'; end if;
end $$;
set local role service_role;
insert into public.calvren_setup_plans(id,scope) values('3d0be3a9-7897-4df7-9ef8-bce6ff45f957','{"business_name":"Synthetic fixture"}');
update public.calvren_setup_plans set revision=2,completed='["scope"]' where id='3d0be3a9-7897-4df7-9ef8-bce6ff45f957' and revision=1;
do $$ begin
 if not exists(select 1 from public.calvren_setup_plans where id='3d0be3a9-7897-4df7-9ef8-bce6ff45f957' and revision=2) then raise exception 'Revision write failed';end if;
end $$;
rollback;
