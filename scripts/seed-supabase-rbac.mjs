import pg from "pg";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("Set DATABASE_URL to the Supabase Postgres connection string before running this script.");
}

const { ALL_ROLE_DEFINITIONS, MODULE_META, PERMISSION_ACTIONS } = await import(
  "../src/lib/permissions/catalog.ts"
);
const pool = new pg.Pool({ connectionString: databaseUrl, max: 1, ssl: { rejectUnauthorized: false } });
const client = await pool.connect();

try {
  await client.query("begin");

  await Promise.all(Object.entries(MODULE_META).map(([moduleId, meta]) => client.query(
      `insert into public.modules (id, label, description, route, module_group)
       values ($1, $2, $3, $4, $5)
       on conflict (id) do update set label = excluded.label, description = excluded.description,
         route = excluded.route, module_group = excluded.module_group`,
      [moduleId, meta.label, meta.description, meta.href, meta.group],
    )));

  await Promise.all(ALL_ROLE_DEFINITIONS.map((role) => client.query(
      `insert into public.roles (id, name, description, category, rank, is_system)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (id) do update set name = excluded.name, description = excluded.description,
         category = excluded.category, rank = excluded.rank, is_system = excluded.is_system`,
      [role.id, role.label, role.blurb, role.category, role.rank, role.category === "system"],
    )));

  const permissionRows = await Promise.all(ALL_ROLE_DEFINITIONS.flatMap((role) =>
    Object.entries(role.modules).flatMap(([moduleId, modulePermission]) =>
      PERMISSION_ACTIONS.map(async (action) => {
        const permission = await client.query(
          `insert into public.permissions (module_id, action, data_scope)
           values ($1, $2, $3)
           on conflict (module_id, action, data_scope) do update set module_id = excluded.module_id
           returning id`,
          [moduleId, action, modulePermission.dataScope],
        );
        return {
          roleId: role.id,
          permissionId: permission.rows[0].id,
          allowed: modulePermission.actions[action] === true,
        };
      }),
    ),
  ));

  await Promise.all(permissionRows.map(({ roleId, permissionId, allowed }) => client.query(
    `insert into public.role_permissions (role_id, permission_id, allowed)
     values ($1, $2, $3)
     on conflict (role_id, permission_id) do update set allowed = excluded.allowed`,
    [roleId, permissionId, allowed],
  )));

  await client.query("commit");
  console.info(`Seeded ${Object.keys(MODULE_META).length} modules and ${ALL_ROLE_DEFINITIONS.length} role permission matrices.`);
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  client.release();
  await pool.end();
}
