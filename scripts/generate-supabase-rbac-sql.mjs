const { ALL_ROLE_DEFINITIONS, MODULE_META, PERMISSION_ACTIONS } = await import(
  "../src/lib/permissions/catalog.ts"
);

const sqlString = (value) => `'${String(value).replaceAll("'", "''")}'`;
const moduleRows = Object.entries(MODULE_META).map(([id, meta]) =>
  `(${sqlString(id)}, ${sqlString(meta.label)}, ${sqlString(meta.description)}, ${sqlString(meta.href)}, ${sqlString(meta.group)})`,
);
const roleRows = ALL_ROLE_DEFINITIONS.map((role) =>
  `(${sqlString(role.id)}, ${sqlString(role.label)}, ${sqlString(role.blurb)}, ${sqlString(role.category)}, ${role.rank}, ${role.category === "system"})`,
);
const grants = ALL_ROLE_DEFINITIONS.flatMap((role) =>
  Object.entries(role.modules).flatMap(([moduleId, permission]) =>
    PERMISSION_ACTIONS.filter((action) => permission.actions[action] === true).map((action) =>
      `(${sqlString(role.id)}, ${sqlString(moduleId)}, ${sqlString(action)}, ${sqlString(permission.dataScope)}::public.hrms_data_scope)`,
    ),
  ),
);
const permissionRows = [...new Set(grants.map((grant) => {
  const match = grant.match(/^\([^,]+, ([^,]+), ([^,]+), (.+)\)$/);
  return `(${match[1]}, ${match[2]}, ${match[3]})`;
}))];

const sql = [
  "begin;",
  `insert into public.modules (id, label, description, route, module_group) values\n${moduleRows.join(",\n")}\non conflict (id) do update set label = excluded.label, description = excluded.description, route = excluded.route, module_group = excluded.module_group;`,
  `insert into public.roles (id, name, description, category, rank, is_system) values\n${roleRows.join(",\n")}\non conflict (id) do update set name = excluded.name, description = excluded.description, category = excluded.category, rank = excluded.rank, is_system = excluded.is_system;`,
  `insert into public.permissions (module_id, action, data_scope) values\n${permissionRows.join(",\n")}\non conflict (module_id, action, data_scope) do nothing;`,
  `insert into public.role_permissions (role_id, permission_id, allowed)\nselect grant_rows.role_id, permission.id, true\nfrom (values\n${grants.join(",\n")}\n) as grant_rows(role_id, module_id, action, data_scope)\njoin public.permissions permission on permission.module_id = grant_rows.module_id and permission.action = grant_rows.action and permission.data_scope = grant_rows.data_scope\non conflict (role_id, permission_id) do update set allowed = excluded.allowed;`,
  "commit;",
].join("\n\n");

process.stdout.write(sql);
