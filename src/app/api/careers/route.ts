import { jsonError, jsonOk, simulateLatency } from "@/lib/api";
import { findCompany } from "@/lib/companies";
import { ensureDatabase } from "@/lib/db-sync";
import { applyFromCareerPage, publishedJobs } from "@/lib/modules";

export async function GET(request: Request) {
  await simulateLatency(40);
  await ensureDatabase();
  const url = new URL(request.url);
  const company = findCompany(url.searchParams.get("company") || "orange-data-tech");
  if (!company || company.status === "suspended") {
    return jsonError(404, "NOT_FOUND", "Company career page not found.");
  }
  return jsonOk({
    company: { slug: company.slug, name: company.legalName, shortName: company.shortName },
    jobs: publishedJobs(company.id),
  });
}

export async function POST(request: Request) {
  await simulateLatency(40);
  await ensureDatabase();
  const body = (await request.json().catch(() => null)) as {
    jobId?: string;
    name?: string;
    email?: string;
    resume?: string;
  } | null;
  try {
    applyFromCareerPage({
      jobId: body?.jobId ?? "",
      name: body?.name ?? "",
      email: body?.email ?? "",
      resume: body?.resume ?? "",
    });
    return jsonOk({ message: "Application received." });
  } catch (error) {
    return jsonError(400, "CAREER_APPLY_FAILED", error instanceof Error ? error.message : "Could not apply.");
  }
}
