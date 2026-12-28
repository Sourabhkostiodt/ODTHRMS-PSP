import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

/** Serves the generated application guide at /docs. Rebuild with npm run docs. */
export async function GET() {
  const file = path.join(process.cwd(), "public", "docs", "index.html");
  const html = await readFile(file, "utf8");
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
