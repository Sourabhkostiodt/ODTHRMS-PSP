import { isAdminRole } from "@/lib/roles";
import {
  deleteDocument,
  documentCategories,
  documentStats,
  employeeOptionsForUpload,
  listDocumentsFor,
  reviewDocument,
  summarizeDocument,
  uploadDocument,
  type DocumentCategory,
} from "@/lib/documents";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";

export async function GET(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const category = searchParams.get("category");
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const employeeId = searchParams.get("employeeId");

  let rows = listDocumentsFor(auth.user);

  if (status && status !== "all") {
    rows = rows.filter((doc) => doc.status === status);
  }
  if (category && category !== "all") {
    rows = rows.filter((doc) => doc.category === category);
  }
  if (employeeId && isAdminRole(auth.user.role, auth.user.roles)) {
    rows = rows.filter((doc) => doc.employeeId === employeeId);
  }
  if (q) {
    rows = rows.filter((doc) => {
      const haystack = [
        doc.title,
        doc.fileName,
        doc.employeeName,
        doc.employeeCode,
        doc.department,
        doc.uploadedByName,
        doc.category,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  const allForStats = listDocumentsFor(auth.user);

  return jsonOk({
    role: auth.user.role,
    viewerName: auth.user.name,
    canManageAll: isAdminRole(auth.user.role, auth.user.roles),
    categories: documentCategories,
    employees: isAdminRole(auth.user.role, auth.user.roles) ? employeeOptionsForUpload(auth.user) : [],
    stats: documentStats(allForStats),
    data: rows.map(summarizeDocument),
  });
}

export async function POST(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  try {
    const row = uploadDocument(auth.user, {
      title: String(body.title ?? ""),
      category: body.category as DocumentCategory | undefined,
      fileName: body.fileName ? String(body.fileName) : undefined,
      fileSizeKb: body.fileSizeKb ? Number(body.fileSizeKb) : undefined,
      employeeId: body.employeeId ? String(body.employeeId) : undefined,
    });
    return jsonOk({
      message:
        isAdminRole(auth.user.role, auth.user.roles)
          ? "Document saved to the employee file."
          : "Document uploaded. HR will review it.",
      data: row,
    });
  } catch (err) {
    return jsonError(400, "VALIDATION_ERROR", err instanceof Error ? err.message : "Upload failed.");
  }
}

export async function PATCH(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  try {
    const row = reviewDocument(auth.user, {
      id: String(body.id ?? ""),
      status: body.status as "approved" | "rejected",
      note: body.note ? String(body.note) : undefined,
    });
    return jsonOk({
      message: row.status === "approved" ? "Document approved." : "Document rejected.",
      data: row,
    });
  } catch (err) {
    return jsonError(400, "VALIDATION_ERROR", err instanceof Error ? err.message : "Review failed.");
  }
}

export async function DELETE(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";

  try {
    const row = deleteDocument(auth.user, id);
    return jsonOk({ message: "Document removed.", data: row });
  } catch (err) {
    return jsonError(400, "VALIDATION_ERROR", err instanceof Error ? err.message : "Delete failed.");
  }
}
