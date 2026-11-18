import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { findEmployee } from "@/lib/data";
import { getSessionUser } from "@/lib/session";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const employee = findEmployee(user.employeeId);

  return (
    <AppShell user={user} employee={employee}>
      {children}
    </AppShell>
  );
}