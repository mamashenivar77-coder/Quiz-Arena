begin;
create table if not exists public.qa_cups (
 id int primary key check(id=1),
 revision int not null default 0,
 state jsonb not null
);
alter table public.qa_cups enable row level security;
revoke all on table public.qa_cups from public,anon,authenticated;
grant select,update on public.qa_cups to service_role;
insert into public.qa_cups(id,state) values(1,'{"events":[],"teams":[]}') on conflict(id) do nothing;
commit;
