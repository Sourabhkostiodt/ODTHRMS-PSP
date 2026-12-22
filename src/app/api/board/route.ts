import { addNote, listNotes } from "@/lib/board";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";

export async function GET() {
  await simulateLatency(40);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  return jsonOk({ data: listNotes(auth.user) });
}

export async function POST(request: Request) {
  await simulateLatency(40);
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const body = (await request.json().catch(() => null)) as { body?: string } | null;
  try {
    const note = addNote(auth.user, body?.body ?? "");
    return jsonOk({ data: listNotes(auth.user), note, message: "Announcement posted." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not post that.";
    return jsonError(400, "INVALID_NOTE", message);
  }
}
