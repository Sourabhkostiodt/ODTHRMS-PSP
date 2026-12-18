import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import {
  listNotificationsForUser,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications";

export async function GET() {
  await simulateLatency(80);
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const items = listNotificationsForUser(auth.user);
  const unreadCount = items.filter((item) => item.unread).length;

  return jsonOk({
    data: items,
    meta: { unreadCount, total: items.length },
  });
}

export async function PATCH(request: Request) {
  await simulateLatency(60);
  const auth = await requireUser();
  if (auth.error) return auth.error;

  let body: { notificationId?: string; markAll?: boolean };
  try {
    body = (await request.json()) as { notificationId?: string; markAll?: boolean };
  } catch {
    return jsonError(400, "BAD_REQUEST", "Invalid JSON body.");
  }

  if (body.markAll) {
    markAllNotificationsRead(auth.user);
  } else if (body.notificationId) {
    markNotificationRead(auth.user.id, body.notificationId);
  } else {
    return jsonError(400, "BAD_REQUEST", "Provide notificationId or markAll.");
  }

  const items = listNotificationsForUser(auth.user);
  const unreadCount = items.filter((item) => item.unread).length;

  return jsonOk({
    data: items,
    meta: { unreadCount, total: items.length },
  });
}
