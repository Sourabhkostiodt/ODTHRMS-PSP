"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EmployeeDossier } from "@/components/employee-dossier";
import { PageHeader } from "@/components/page-header";
import { ErrorState, LoadingState } from "@/components/states";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { fullName } from "@/lib/utils";
import type { AttendanceSummary, EmployeeRecord } from "@/lib/types";

type ProfileResponse = {
  data: EmployeeRecord;
  manager: EmployeeRecord | null;
  reports: EmployeeRecord[];
  chain: EmployeeRecord[];
};

export default function EmployeeDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [attendance, setAttendance] = useState<AttendanceSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [person, timesheet] = await Promise.all([
        apiFetch<ProfileResponse>(`/api/employees/${id}`),
        apiFetch<{ data: AttendanceSummary }>(`/api/attendance?employeeId=${id}`),
      ]);
      setProfile(person);
      setAttendance(timesheet.data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load employee.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <>
        <PageHeader
          eyebrow="Peoples"
          title="Employee"
          description="Loading the job record."
          breadcrumbs={[
            { label: "Home", href: "/dashboard" },
            { label: "Peoples", href: "/employees" },
            { label: "Profile" },
          ]}
        />
        <LoadingState label="Loading employee…" />
      </>
    );
  }

  if (error || !profile) {
    return (
      <>
        <PageHeader
          eyebrow="Peoples"
          title="Employee"
          description="This record could not be opened."
          breadcrumbs={[
            { label: "Home", href: "/dashboard" },
            { label: "Peoples", href: "/employees" },
            { label: "Profile" },
          ]}
        />
        <ErrorState message={error ?? "Employee not found."} onRetry={load} />
      </>
    );
  }

  const employee = profile.data;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Peoples"
        title={fullName(employee)}
        description={`${employee.designation} · ${employee.department} · ${employee.location}`}
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Peoples", href: "/employees" },
          { label: fullName(employee) },
        ]}
        action={
          <Link href="/employees" className="text-sm font-medium text-orange-800 dark:text-orange-300">
            Back to directory
          </Link>
        }
      />
      <EmployeeDossier
        employee={employee}
        manager={profile.manager}
        reports={profile.reports}
        chain={profile.chain}
        attendance={attendance}
      />
    </div>
  );
}
