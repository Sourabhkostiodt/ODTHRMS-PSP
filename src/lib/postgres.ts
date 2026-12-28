import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";

let pool: Pool | null = null;

function connectionOptions(raw: string) {
  try {
    const url = new URL(raw);
    const sslMode = url.searchParams.get("sslmode");
    const local = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
    if (sslMode === "disable" || (local && !sslMode)) return { connectionString: raw };
    // Supabase's pooler certificate is not in Node's default trust store, and pg
    // treats sslmode=require as full verification.
    url.searchParams.delete("sslmode");
    return { connectionString: url.toString(), ssl: { rejectUnauthorized: false } };
  } catch {
    return { connectionString: raw };
  }
}

function getPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured. Set it in local environment and Vercel project settings.");
  }

  if (!pool) {
    pool = new Pool({
      ...connectionOptions(connectionString.trim()),
      max: Number(process.env.DB_POOL_MAX ?? 1),
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      allowExitOnIdle: true,
    });
    pool.on("error", (error) => {
      console.error("Unexpected idle Postgres connection error", error);
    });
  }

  return pool;
}

export async function query<Row extends QueryResultRow = QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<QueryResult<Row>> {
  return getPool().query<Row>(text, values);
}

export async function withTransaction<T>(
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const result = await operation(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
