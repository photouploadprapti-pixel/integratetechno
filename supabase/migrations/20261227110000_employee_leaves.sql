-- Employee Leaves module
-- Accessible only to admin@integrate.com, bijoy@integratebd.com, service2@integratebd.com

create table if not exists public.employee_leaves (
  id uuid primary key default gen_random_uuid(),
  employee_email text not null,
  employee_name text not null,
  leave_date date not null,
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.users (id) on delete set null,
  unique (employee_email, leave_date)
);

create index if not exists employee_leaves_employee_email_idx
  on public.employee_leaves (employee_email);

create index if not exists employee_leaves_leave_date_idx
  on public.employee_leaves (leave_date);

drop trigger if exists set_updated_at on public.employee_leaves;
create trigger set_updated_at
  before update on public.employee_leaves
  for each row
  execute function public.set_updated_at();

alter table public.employee_leaves enable row level security;

drop policy if exists "employee_leaves_restricted" on public.employee_leaves;
create policy "employee_leaves_restricted"
  on public.employee_leaves for all
  to authenticated
  using (
    exists (
      select 1
      from public.users u
      where u.id = auth.uid()
        and lower(u.email) in (
          'admin@integrate.com',
          'bijoy@integratebd.com',
          'service2@integratebd.com'
        )
    )
  )
  with check (
    exists (
      select 1
      from public.users u
      where u.id = auth.uid()
        and lower(u.email) in (
          'admin@integrate.com',
          'bijoy@integratebd.com',
          'service2@integratebd.com'
        )
    )
  );
