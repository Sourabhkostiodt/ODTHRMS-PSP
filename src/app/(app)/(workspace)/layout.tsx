/**
 * Route group for Workspace self-service child pages.
 * The Attendance / Leave / Finances tab strip is rendered by `WorkspacePage`
 * only on these routes — not on Dashboard, Peoples, Org, Team, Performance, etc.
 */
export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
