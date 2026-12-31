import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";
import { getUserTheme, setUserTheme, type ThemeMode } from "@/lib/user-theme";

export async function GET() {
  await simulateLatency(40);
  const auth = await requireUser();
  if (auth.error) return auth.error;

  return jsonOk({
    data: {
      userId: auth.user.id,
      theme: getUserTheme(auth.user.id),
    },
  });
}

export async function PATCH(request: Request) {
  await simulateLatency(40);
  const auth = await requireUser();
  if (auth.error) return auth.error;

  let body: { theme?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be JSON.");
  }

  if (body.theme !== "light" && body.theme !== "dark") {
    return jsonError(400, "VALIDATION_ERROR", "Theme must be light or dark.");
  }

  const theme = setUserTheme(auth.user.id, body.theme as ThemeMode);
  return jsonOk({
    data: { userId: auth.user.id, theme },
    message: "Theme saved for this account.",
  });
}
