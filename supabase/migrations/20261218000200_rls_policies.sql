-- Tenant-scoped access policies. Server-side application code must still check
-- business rules; these policies protect direct Supabase/PostgREST access too.

create or replace function public.is_company_member(target_company text)
returns boolean
language sql stable security definer set search_path = public, auth
as $$
  select exists (
    select 1
    from public.profiles profile
    join public.user_roles ur on ur.account_id = profile.account_id
    where profile.id = auth.uid()
      and profile.is_active
      and (ur.company_id = target_company or ur.company_id is null)
  );
$$;

create or replace function public.has_record_permission(
  target_company text,
  target_employee text,
  target_module text,
  target_action text
)
returns boolean
language sql stable security definer set search_path = public, auth
as $$
  with actor as (
    select profile.account_id, account.employee_id, account.company_id,
           employee.department, employee.location
    from public.profiles profile
    join public.user_accounts account on account.id = profile.account_id
    left join public.employees employee on employee.id = account.employee_id
    where profile.id = auth.uid() and profile.is_active
  ), target as (
    select employee.id, employee.company_id, employee.manager_id,
           employee.department, employee.location
    from public.employees employee
    where employee.id = target_employee
  )
  select exists (
    select 1
    from actor
    join public.user_roles ur on ur.account_id = actor.account_id
    join public.role_permissions rp on rp.role_id = ur.role_id and rp.allowed
    join public.permissions permission on permission.id = rp.permission_id
    where (ur.company_id = target_company or ur.company_id is null)
      and permission.module_id = target_module
      and permission.action = target_action
      and (
        permission.data_scope in ('entity', 'organization')
        or (permission.data_scope = 'own' and target_employee = actor.employee_id)
        or (permission.data_scope in ('reporting', 'team') and exists (
          select 1 from target where target.manager_id = actor.employee_id
        ))
        or (permission.data_scope = 'department' and exists (
          select 1 from target where target.department = actor.department
        ))
        or (permission.data_scope = 'location' and exists (
          select 1 from target where target.location = actor.location
        ))
      )
  ) or public.has_company_role(target_company, array['super_admin']);
$$;

-- Company and account administration.
create policy companies_select on public.companies for select to authenticated
  using (public.is_company_member(id) or public.has_company_role(null, array['super_admin']));
create policy companies_admin_write on public.companies for all to authenticated
  using (public.has_company_role(id, array['super_admin']) or public.has_permission(id, 'administration', 'configure'))
  with check (public.has_company_role(id, array['super_admin']) or public.has_permission(id, 'administration', 'configure'));

create policy employees_select on public.employees for select to authenticated
  using (public.has_record_permission(company_id, id, 'people', 'view'));
create policy employees_insert on public.employees for insert to authenticated
  with check (public.has_record_permission(company_id, id, 'people', 'create'));
create policy employees_update on public.employees for update to authenticated
  using (public.has_record_permission(company_id, id, 'people', 'edit'))
  with check (public.has_record_permission(company_id, id, 'people', 'edit'));
create policy employees_delete on public.employees for delete to authenticated
  using (public.has_record_permission(company_id, id, 'people', 'delete'));

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_record_permission(company_id, employee_id, 'administration', 'view'));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.has_record_permission(company_id, employee_id, 'administration', 'edit'))
  with check (id = auth.uid() or public.has_record_permission(company_id, employee_id, 'administration', 'edit'));

create policy user_accounts_select on public.user_accounts for select to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_id = user_accounts.id)
    or public.has_record_permission(company_id, employee_id, 'administration', 'view')
    or public.has_record_permission(company_id, employee_id, 'people', 'view')
  );
create policy user_accounts_admin_write on public.user_accounts for all to authenticated
  using (public.has_record_permission(company_id, employee_id, 'administration', 'configure'))
  with check (public.has_record_permission(company_id, employee_id, 'administration', 'configure'));

-- RBAC catalog can be read by signed-in users; assignment changes are admin-only.
create policy roles_read on public.roles for select to authenticated
  using (company_id is null or public.is_company_member(company_id));
create policy modules_read on public.modules for select to authenticated using (true);
create policy permissions_read on public.permissions for select to authenticated using (true);
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);
create policy user_roles_read on public.user_roles for select to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_id = user_roles.account_id)
    or public.has_permission(company_id, 'administration', 'view')
  );
create policy user_roles_admin_write on public.user_roles for all to authenticated
  using (public.has_permission(company_id, 'administration', 'configure'))
  with check (public.has_permission(company_id, 'administration', 'configure'));

-- Leave and attendance.
create policy leave_types_read on public.leave_types for select to authenticated
  using (public.is_company_member(company_id));
create policy leave_types_admin_write on public.leave_types for all to authenticated
  using (public.has_permission(company_id, 'leave', 'configure'))
  with check (public.has_permission(company_id, 'leave', 'configure'));
create policy leave_balances_read on public.leave_balances for select to authenticated
  using (public.has_record_permission(company_id, employee_id, 'leave', 'view'));
create policy leave_balances_admin_write on public.leave_balances for all to authenticated
  using (public.has_record_permission(company_id, employee_id, 'leave', 'configure'))
  with check (public.has_record_permission(company_id, employee_id, 'leave', 'configure'));
create policy leave_requests_read on public.leave_requests for select to authenticated
  using (public.has_record_permission(company_id, employee_id, 'leave', 'view'));
create policy leave_requests_create on public.leave_requests for insert to authenticated
  with check (public.has_record_permission(company_id, employee_id, 'leave', 'create'));
create policy leave_requests_update on public.leave_requests for update to authenticated
  using (public.has_record_permission(company_id, employee_id, 'leave', 'edit') or public.has_record_permission(company_id, employee_id, 'leave', 'approve'))
  with check (public.has_record_permission(company_id, employee_id, 'leave', 'edit') or public.has_record_permission(company_id, employee_id, 'leave', 'approve'));
create policy holidays_read on public.holidays for select to authenticated using (public.is_company_member(company_id));
create policy holidays_admin_write on public.holidays for all to authenticated
  using (public.has_permission(company_id, 'attendance', 'configure'))
  with check (public.has_permission(company_id, 'attendance', 'configure'));

create policy attendance_records_read on public.attendance_records for select to authenticated
  using (public.has_record_permission(company_id, employee_id, 'attendance', 'view'));
create policy attendance_records_create on public.attendance_records for insert to authenticated
  with check (public.has_record_permission(company_id, employee_id, 'attendance', 'create'));
create policy attendance_records_update on public.attendance_records for update to authenticated
  using (public.has_record_permission(company_id, employee_id, 'attendance', 'edit') or public.has_record_permission(company_id, employee_id, 'attendance', 'approve'))
  with check (public.has_record_permission(company_id, employee_id, 'attendance', 'edit') or public.has_record_permission(company_id, employee_id, 'attendance', 'approve'));
create policy attendance_requests_read on public.attendance_requests for select to authenticated
  using (public.has_record_permission(company_id, employee_id, 'attendance', 'view'));
create policy attendance_requests_create on public.attendance_requests for insert to authenticated
  with check (public.has_record_permission(company_id, employee_id, 'attendance', 'create'));
create policy attendance_requests_update on public.attendance_requests for update to authenticated
  using (public.has_record_permission(company_id, employee_id, 'attendance', 'edit') or public.has_record_permission(company_id, employee_id, 'attendance', 'approve'))
  with check (public.has_record_permission(company_id, employee_id, 'attendance', 'edit') or public.has_record_permission(company_id, employee_id, 'attendance', 'approve'));
create policy attendance_clock_read on public.attendance_clock_sessions for select to authenticated
  using (public.has_record_permission(company_id, employee_id, 'attendance', 'view'));
create policy attendance_clock_write on public.attendance_clock_sessions for all to authenticated
  using (public.has_record_permission(company_id, employee_id, 'attendance', 'edit'))
  with check (public.has_record_permission(company_id, employee_id, 'attendance', 'edit'));

-- Payroll and employee documents.
create policy payroll_runs_read on public.payroll_runs for select to authenticated
  using (public.has_permission(company_id, 'payroll', 'view'));
create policy payroll_runs_write on public.payroll_runs for all to authenticated
  using (public.has_permission(company_id, 'payroll', 'edit') or public.has_permission(company_id, 'payroll', 'approve'))
  with check (public.has_permission(company_id, 'payroll', 'edit') or public.has_permission(company_id, 'payroll', 'approve'));
create policy payslips_read on public.payslips for select to authenticated
  using (public.has_record_permission(company_id, employee_id, 'payroll', 'view'));
create policy payslips_write on public.payslips for all to authenticated
  using (public.has_permission(company_id, 'payroll', 'edit'))
  with check (public.has_permission(company_id, 'payroll', 'edit'));
create policy documents_read on public.documents for select to authenticated
  using (public.has_record_permission(company_id, employee_id, 'people', 'view'));
create policy documents_write on public.documents for all to authenticated
  using (public.has_record_permission(company_id, employee_id, 'people', 'edit'))
  with check (public.has_record_permission(company_id, employee_id, 'people', 'edit'));

-- Company collaboration and notifications.
create policy notifications_read on public.notifications for select to authenticated
  using (
    (user_id = auth.uid())
    or (employee_id is not null and public.has_record_permission(company_id, employee_id, 'engagement', 'view'))
  );
create policy notifications_write on public.notifications for all to authenticated
  using (public.has_permission(company_id, 'engagement', 'configure'))
  with check (public.has_permission(company_id, 'engagement', 'configure'));
create policy notification_reads_own on public.notification_reads for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy board_notes_read on public.board_notes for select to authenticated using (public.is_company_member(company_id));
create policy board_notes_write on public.board_notes for all to authenticated
  using (public.is_company_member(company_id) and (author_id = auth.uid() or public.has_permission(company_id, 'engagement', 'configure')))
  with check (public.is_company_member(company_id) and author_id = auth.uid());
create policy praise_posts_read on public.praise_posts for select to authenticated using (public.is_company_member(company_id));
create policy praise_posts_write on public.praise_posts for all to authenticated
  using (public.is_company_member(company_id) and (author_id = auth.uid() or public.has_permission(company_id, 'engagement', 'configure')))
  with check (public.is_company_member(company_id) and author_id = auth.uid());
create policy praise_comments_read on public.praise_comments for select to authenticated
  using (exists (select 1 from public.praise_posts p where p.id = post_id));
create policy praise_comments_write on public.praise_comments for all to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy praise_likes_own on public.praise_likes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Performance records inherit employee-level scope.
create policy performance_cycles_read on public.performance_cycles for select to authenticated
  using (public.is_company_member(company_id));
create policy performance_cycles_write on public.performance_cycles for all to authenticated
  using (public.has_permission(company_id, 'performance', 'configure'))
  with check (public.has_permission(company_id, 'performance', 'configure'));
create policy performance_goals_read on public.performance_goals for select to authenticated
  using (public.has_record_permission(company_id, employee_id, 'performance', 'view'));
create policy performance_goals_write on public.performance_goals for all to authenticated
  using (public.has_record_permission(company_id, employee_id, 'performance', 'edit'))
  with check (public.has_record_permission(company_id, employee_id, 'performance', 'edit'));
create policy performance_meetings_read on public.performance_meetings for select to authenticated
  using (public.has_record_permission(company_id, employee_id, 'performance', 'view'));
create policy performance_meetings_write on public.performance_meetings for all to authenticated
  using (public.has_record_permission(company_id, employee_id, 'performance', 'edit'))
  with check (public.has_record_permission(company_id, employee_id, 'performance', 'edit'));
create policy performance_actions_read on public.performance_action_items for select to authenticated
  using (public.has_record_permission(company_id, employee_id, 'performance', 'view'));
create policy performance_actions_write on public.performance_action_items for all to authenticated
  using (public.has_record_permission(company_id, employee_id, 'performance', 'edit'))
  with check (public.has_record_permission(company_id, employee_id, 'performance', 'edit'));
create policy employee_skills_read on public.employee_skills for select to authenticated
  using (public.has_record_permission(company_id, employee_id, 'performance', 'view'));
create policy employee_skills_write on public.employee_skills for all to authenticated
  using (public.has_record_permission(company_id, employee_id, 'performance', 'edit'))
  with check (public.has_record_permission(company_id, employee_id, 'performance', 'edit'));
create policy growth_plans_read on public.growth_plans for select to authenticated
  using (public.has_record_permission(company_id, employee_id, 'performance', 'view'));
create policy growth_plans_write on public.growth_plans for all to authenticated
  using (public.has_record_permission(company_id, employee_id, 'performance', 'edit'))
  with check (public.has_record_permission(company_id, employee_id, 'performance', 'edit'));
create policy achievements_read on public.achievements for select to authenticated
  using (public.has_record_permission(company_id, employee_id, 'performance', 'view'));
create policy achievements_write on public.achievements for all to authenticated
  using (public.has_record_permission(company_id, employee_id, 'performance', 'edit'))
  with check (public.has_record_permission(company_id, employee_id, 'performance', 'edit'));

-- Platform configuration, display settings and audit trail.
create policy platform_services_admin on public.platform_services for all to authenticated
  using (company_id is not null and public.has_permission(company_id, 'administration', 'configure'))
  with check (company_id is not null and public.has_permission(company_id, 'administration', 'configure'));
create policy platform_settings_admin on public.platform_settings for all to authenticated
  using (company_id is not null and public.has_permission(company_id, 'administration', 'configure'))
  with check (company_id is not null and public.has_permission(company_id, 'administration', 'configure'));
create policy display_settings_read on public.display_settings for select to authenticated using (public.is_company_member(company_id));
create policy display_settings_write on public.display_settings for all to authenticated
  using (public.has_permission(company_id, 'administration', 'configure'))
  with check (public.has_permission(company_id, 'administration', 'configure'));
create policy audit_events_read on public.audit_events for select to authenticated
  using (public.has_permission(company_id, 'audit', 'view') or public.has_permission(company_id, 'administration', 'view'));
create policy audit_events_insert on public.audit_events for insert to authenticated
  with check (actor_id = auth.uid() and public.is_company_member(company_id));

-- Generic extension data is server-only until a typed module and policy are added.
