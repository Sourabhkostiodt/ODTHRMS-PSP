export type ThemeMode = "light" | "dark";

let themes: Record<string, ThemeMode> = {};

function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark";
}

export function snapshotUserThemes(): Record<string, ThemeMode> {
  return { ...themes };
}

export function restoreUserThemes(next: Record<string, unknown> | null | undefined) {
  const restored: Record<string, ThemeMode> = {};
  if (!next || typeof next !== "object") {
    themes = restored;
    return;
  }
  for (const [userId, value] of Object.entries(next)) {
    if (userId && isThemeMode(value)) restored[userId] = value;
  }
  themes = restored;
}

/** Saved mode for this login. Null means the person has not chosen yet. */
export function getUserTheme(userId: string): ThemeMode | null {
  return themes[userId] ?? null;
}

export function setUserTheme(userId: string, theme: ThemeMode): ThemeMode {
  themes = { ...themes, [userId]: theme };
  return theme;
}
