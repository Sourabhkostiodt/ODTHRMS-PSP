"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EmployeeProfileView } from "@/components/employee-profile-view";
import { useSessionUser } from "@/components/session-user";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { WorkspacePage } from "@/components/workspace-page";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import type { AuthUser, EmployeeRecord } from "@/lib/types";

type ProfileResponse = {
  data: EmployeeRecord;
  manager: EmployeeRecord | null;
  reports: EmployeeRecord[];
  chain: EmployeeRecord[];
};

export default function ProfilePage() {
  const router = useRouter();
  const sessionUser = useSessionUser();
  const employeeId = sessionUser.employeeId;
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const me = await apiFetch<{ user: AuthUser }>("/api/auth/me");
      if (me.user.employeeId !== employeeId) {
        // The account changed in another tab; reload the whole app for it.
        window.location.reload();
        return;
      }
      const person = await apiFetch<ProfileResponse>(`/api/employees/${employeeId}`);
      setProfile(person);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load profile.");
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    void load();
  }, [load]);

  function handleSaved(next: EmployeeRecord) {
    setProfile((current) =>
      current
        ? {
            ...current,
            data: next,
            chain: current.chain.map((person) =>
              person.id === next.id ? { ...person, ...next } : person,
            ),
          }
        : current,
    );
    router.refresh();
  }

  return (
    <WorkspacePage
      title="My profile"
      description="Keka-style employee profile with section-wise editing for your personal details."
    >
      {loading ? <LoadingState label="Loading profile…" /> : null}
      {!loading && error ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && !error && !profile ? (
        <EmptyState
          title="Profile unavailable"
          description="Sign in again to restore your session."
        />
      ) : null}
      {!loading && !error && profile ? (
        <EmployeeProfileView
          key={profile.data.id}
          employee={profile.data}
          manager={profile.manager}
          editable
          onSaved={handleSaved}
        />
      ) : null}
    </WorkspacePage>
  );
}
