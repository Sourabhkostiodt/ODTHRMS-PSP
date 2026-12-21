import { NextResponse } from "next/server";
import { schedulePersist } from "@/lib/db-sync";
import { payrollErrorResponse, requirePayrollUser } from "@/lib/payroll-access";
import { achDownload } from "@/lib/payroll-runs";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePayrollUser((access) => access.canExport);
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const file = achDownload(auth.user, id);
    await schedulePersist();
    return new NextResponse(file.content, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=us-ascii",
        "Content-Disposition": `attachment; filename="${file.fileName}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return payrollErrorResponse(error);
  }
}
