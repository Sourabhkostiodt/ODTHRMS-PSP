import { NextRequest } from "next/server";
import { jsonOk } from "@/lib/api";
import { findCompany, listCompanies, portalBrand } from "@/lib/companies";
import { ensureDatabase } from "@/lib/db-sync";

/** Public portal branding for login — by slug or domain. */
export async function GET(request: NextRequest) {
  await ensureDatabase();
  const slug = request.nextUrl.searchParams.get("company")?.trim() || "";
  const company = slug ? findCompany(slug) : null;
  return jsonOk({
    company,
    brand: portalBrand(company),
    options: listCompanies().map((item) => ({
      id: item.id,
      slug: item.slug,
      legalName: item.legalName,
      hubName: item.hubName,
      shortName: item.shortName,
      domain: item.domain,
      location: item.location,
    })),
  });
}
