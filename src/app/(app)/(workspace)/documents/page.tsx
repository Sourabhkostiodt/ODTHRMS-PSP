"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  FolderOpen,
  Search,
  Trash2,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { ErrorState, LoadingState } from "@/components/states";
import { WorkspacePage } from "@/components/workspace-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError, refreshNotifications } from "@/lib/client-api";
import { formatDate } from "@/lib/utils";
import type {
  DocumentCategory,
  DocumentStatus,
  ManagedDocument,
} from "@/lib/documents";

type DocumentRow = Omit<ManagedDocument, "preview">;

type Payload = {
  role: string;
  viewerName: string;
  canManageAll: boolean;
  categories: DocumentCategory[];
  employees: { id: string; name: string; department: string }[];
  stats: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    employees: number;
  };
  data: DocumentRow[];
};

const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-700 dark:bg-slate-900";

const PAGE_SIZE = 8;

export default function DocumentsPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState({
    status: "all",
    category: "all",
    employeeId: "all",
    q: "",
  });
  const [form, setForm] = useState({
    title: "",
    category: "Identity" as DocumentCategory,
    fileName: "",
    employeeId: "",
  });
  const [viewer, setViewer] = useState<ManagedDocument | null>(null);
  const [viewLoading, setViewLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filters.status !== "all") params.set("status", filters.status);
      if (filters.category !== "all") params.set("category", filters.category);
      if (filters.employeeId !== "all") params.set("employeeId", filters.employeeId);
      if (filters.q.trim()) params.set("q", filters.q.trim());
      const response = await apiFetch<Payload>(`/api/documents?${params.toString()}`);
      setData(response);
      setForm((current) =>
        current.employeeId
          ? current
          : { ...current, employeeId: response.employees[0]?.id ?? "" },
      );
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load documents.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(0);
  }, [filters.status, filters.category, filters.employeeId, filters.q]);

  const pendingFirst = useMemo(() => {
    if (!data) return [];
    return [...data.data].sort((a, b) => {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (b.status === "pending" && a.status !== "pending") return 1;
      return b.uploadedAt.localeCompare(a.uploadedAt);
    });
  }, [data]);

  const pageCount = Math.max(1, Math.ceil(pendingFirst.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pagedDocs = pendingFirst.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE,
  );
  const rangeStart = pendingFirst.length === 0 ? 0 : safePage * PAGE_SIZE + 1;
  const rangeEnd = Math.min(pendingFirst.length, (safePage + 1) * PAGE_SIZE);

  async function upload(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const response = await apiFetch<{ message: string }>("/api/documents", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          category: form.category,
          fileName: form.fileName || undefined,
          employeeId: data?.canManageAll ? form.employeeId : undefined,
          fileSizeKb: 120 + Math.round(Math.random() * 600),
        }),
      });
      setForm((current) => ({ ...current, title: "", fileName: "" }));
      setShowUpload(false);
      setNotice(response.message);
      refreshNotifications();
      await load();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not upload document.");
    } finally {
      setBusy(false);
    }
  }

  async function review(id: string, status: "approved" | "rejected") {
    setBusy(true);
    setNotice(null);
    try {
      const response = await apiFetch<{ message: string }>("/api/documents", {
        method: "PATCH",
        body: JSON.stringify({ id, status }),
      });
      setNotice(response.message);
      refreshNotifications();
      await load();
      if (viewer?.id === id) {
        const refreshed = await apiFetch<{ data: ManagedDocument }>(`/api/documents/${id}`);
        setViewer(refreshed.data);
      }
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not update document.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setNotice(null);
    try {
      const response = await apiFetch<{ message: string }>(`/api/documents?id=${id}`, {
        method: "DELETE",
      });
      setNotice(response.message);
      if (viewer?.id === id) setViewer(null);
      await load();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not remove document.");
    } finally {
      setBusy(false);
    }
  }

  async function openDocument(id: string) {
    setViewLoading(true);
    setNotice(null);
    try {
      const response = await apiFetch<{ data: ManagedDocument }>(`/api/documents/${id}`);
      setViewer(response.data);
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not open document.");
    } finally {
      setViewLoading(false);
    }
  }

  if (loading && !data) return <LoadingState label="Loading documents…" />;
  if (error && !data) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  return (
    <WorkspacePage
      eyebrow={data.canManageAll ? "HR document vault" : "Workspace"}
      title="Documents"
      description={
        data.canManageAll
          ? "Review every file employees upload, approve or reject pending items, and keep the company document vault current."
          : "Upload identity, education, and payroll documents. HR reviews new uploads before they are marked approved."
      }
      hero={{
        variant: "documents",
        badge: data.canManageAll ? "HR vault" : "My files",
        kicker: "Secure store",
        title: data.canManageAll ? "Review the company vault" : "Keep your documents current",
        description: data.canManageAll
          ? "Approve or reject pending uploads and keep identity files organised."
          : "Upload identity, education, and payroll documents for HR review.",
        stats: [
          { label: "Files", value: data.stats.total },
          { label: "Pending", value: data.stats.pending },
          { label: "Approved", value: data.stats.approved },
        ],
      }}
      breadcrumbs={[
        { label: "Home", href: "/dashboard" },
        {
          label: data.canManageAll ? "HR" : "Workspace",
          href: data.canManageAll ? "/employees" : "/attendance",
        },
        { label: "Documents" },
      ]}
      action={
        <Button onClick={() => setShowUpload((value) => !value)} disabled={busy}>
          <Upload className="h-4 w-4" />
          {data.canManageAll ? "Add for employee" : "Upload document"}
        </Button>
      }
      className="space-y-4"
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total files" value={String(data.stats.total)} icon={<FolderOpen className="h-4 w-4" />} />
        <Stat label="Pending review" value={String(data.stats.pending)} icon={<FileText className="h-4 w-4" />} />
        <Stat label="Approved" value={String(data.stats.approved)} icon={<CheckCircle2 className="h-4 w-4" />} />
        <Stat
          label={data.canManageAll ? "Employees with files" : "Rejected"}
          value={String(data.canManageAll ? data.stats.employees : data.stats.rejected)}
          icon={<XCircle className="h-4 w-4" />}
        />
      </div>

      {notice ? (
        <p className="rounded-xl border border-orange-700/20 bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:border-orange-400/20 dark:bg-orange-950/40 dark:text-orange-100">
          {notice}
        </p>
      ) : null}

      {showUpload ? (
        <form onSubmit={upload} className={`${card} grid gap-3 md:grid-cols-2`}>
          {data.canManageAll ? (
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="employee">Employee</Label>
              <select
                id="employee"
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                value={form.employeeId}
                onChange={(event) =>
                  setForm((current) => ({ ...current, employeeId: event.target.value }))
                }
                required
              >
                {data.employees.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name} · {person.department}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="title">Document title</Label>
            <Input
              id="title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              placeholder="e.g. Aadhaar card copy"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <select
              id="category"
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              value={form.category}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  category: event.target.value as DocumentCategory,
                }))
              }
            >
              {data.categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="file">File name</Label>
            <Input
              id="file"
              value={form.fileName}
              onChange={(event) =>
                setForm((current) => ({ ...current, fileName: event.target.value }))
              }
              placeholder="optional · defaults from title.pdf"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              The file name and details are saved on the employee record.
            </p>
          </div>
          <div className="flex gap-2 md:col-span-2">
            <Button type="submit" disabled={busy}>
              Save document
            </Button>
            <Button type="button" variant="ghost" onClick={() => setShowUpload(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      <div className={`${card} grid gap-2 md:grid-cols-4`}>
        <select
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          value={filters.status}
          onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}
        >
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <select
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          value={filters.category}
          onChange={(event) =>
            setFilters((current) => ({ ...current, category: event.target.value }))
          }
        >
          <option value="all">All categories</option>
          {data.categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        {data.canManageAll ? (
          <select
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            value={filters.employeeId}
            onChange={(event) =>
              setFilters((current) => ({ ...current, employeeId: event.target.value }))
            }
          >
            <option value="all">All employees</option>
            {data.employees.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        ) : (
          <div />
        )}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <Input
            className="pl-9"
            value={filters.q}
            onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))}
            placeholder={data.canManageAll ? "Search employee or file" : "Search my files"}
          />
        </div>
      </div>

      <div className={`${card} overflow-x-auto p-0`}>
        <table className="w-full min-w-[920px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 dark:border-slate-800 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Document</th>
              {data.canManageAll ? <th className="px-4 py-3 font-medium">Employee</th> : null}
              <th className="px-4 py-3 font-medium">Uploaded by</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Updated</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {pendingFirst.length === 0 ? (
              <tr>
                <td
                  colSpan={data.canManageAll ? 6 : 5}
                  className="px-4 py-12 text-center text-slate-500 dark:text-slate-400"
                >
                  No documents match these filters.
                </td>
              </tr>
            ) : (
              pagedDocs.map((doc) => (
                <tr key={doc.id} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900 dark:text-slate-100">{doc.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {doc.category} · {doc.fileName} · {doc.fileSizeKb} KB
                    </p>
                  </td>
                  {data.canManageAll ? (
                    <td className="px-4 py-3">
                      <p className="text-slate-800 dark:text-slate-100">{doc.employeeName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {doc.employeeCode} · {doc.department}
                      </p>
                    </td>
                  ) : null}
                  <td className="px-4 py-3">
                    <p className="text-slate-800 dark:text-slate-100">{doc.uploadedByName}</p>
                    <p className="text-xs capitalize text-slate-500 dark:text-slate-400">
                      {doc.uploadedByRole}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={doc.status} />
                    {doc.reviewNote ? (
                      <p className="mt-1 max-w-[180px] text-xs text-slate-500 dark:text-slate-400">
                        {doc.reviewNote}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {formatDate(doc.uploadedAt)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={viewLoading || busy}
                        onClick={() => void openDocument(doc.id)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Button>
                      {data.canManageAll && doc.status === "pending" ? (
                        <>
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() => void review(doc.id, "approved")}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => void review(doc.id, "rejected")}
                          >
                            Reject
                          </Button>
                        </>
                      ) : null}
                      {(data.canManageAll || doc.status !== "approved") && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => void remove(doc.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {pendingFirst.length > PAGE_SIZE ? (
          <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing {rangeStart}–{rangeEnd} of {pendingFirst.length} documents
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={safePage <= 0}
                onClick={() => setPage(safePage - 1)}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </Button>
              <span className="min-w-[4.5rem] text-center text-xs tabular-nums text-slate-600 dark:text-slate-300">
                {safePage + 1} / {pageCount}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={safePage >= pageCount - 1}
                onClick={() => setPage(safePage + 1)}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ) : pendingFirst.length > 0 ? (
          <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500 dark:text-slate-400 dark:border-slate-800 dark:text-slate-400">
            {pendingFirst.length} document{pendingFirst.length === 1 ? "" : "s"}
          </div>
        ) : null}
      </div>

      {viewer ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            aria-label="Close document viewer"
            onClick={() => setViewer(null)}
          />
          <div className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-orange-800 dark:text-orange-300">
                  Document viewer
                </p>
                <h3 className="mt-1 truncate text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {viewer.title}
                </h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {viewer.employeeName} · {viewer.fileName}
                </p>
              </div>
              <Button size="icon" variant="ghost" onClick={() => setViewer(null)} aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="overflow-y-auto px-5 py-5">
              <div className="rounded-2xl border border-slate-200 bg-[linear-gradient(180deg,#f8faf9_0%,#ffffff_40%)] p-5 dark:border-slate-700 dark:bg-[linear-gradient(180deg,#0f1715_0%,#111827_45%)]">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-dashed border-slate-300 pb-4 dark:border-slate-600">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-800 dark:text-orange-300">
                      Orange Star HRMS
                    </p>
                    <h4 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-50">
                      {viewer.preview.heading}
                    </h4>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {viewer.preview.subtitle}
                    </p>
                  </div>
                  <StatusBadge status={viewer.status} />
                </div>

                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  {viewer.preview.sections.map((section) => (
                    <div
                      key={section.label}
                      className="rounded-xl bg-white/80 px-3 py-2.5 dark:bg-slate-950/50"
                    >
                      <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                        {section.label}
                      </dt>
                      <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {section.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-5 space-y-2 rounded-xl border border-slate-200 bg-white px-4 py-4 dark:border-slate-700 dark:bg-slate-950/40">
                  {viewer.preview.body.map((line) => (
                    <p key={line} className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                      {line}
                    </p>
                  ))}
                </div>

                <p className="mt-5 text-center text-xs uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
                  {viewer.preview.footer}
                </p>
              </div>

              {viewer.reviewNote ? (
                <p className="mt-4 rounded-xl border border-orange-700/20 bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:border-orange-400/20 dark:bg-orange-950/40 dark:text-orange-100">
                  HR note: {viewer.reviewNote}
                  {viewer.reviewedByName ? ` · ${viewer.reviewedByName}` : ""}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
              {data.canManageAll && viewer.status === "pending" ? (
                <>
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => void review(viewer.id, "approved")}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void review(viewer.id, "rejected")}
                  >
                    Reject
                  </Button>
                </>
              ) : null}
              <Button size="sm" variant="secondary" onClick={() => setViewer(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </WorkspacePage>
  );
}

function StatusBadge({ status }: { status: DocumentStatus }) {
  const variant =
    status === "approved" ? "success" : status === "pending" ? "warning" : "danger";
  return <Badge variant={variant}>{status}</Badge>;
}

function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: ReactNode;
}) {
  return (
    <div className={card}>
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
        <span className="text-orange-700 dark:text-orange-300">{icon}</span>
        {label}
      </div>
      <p className="mt-3 text-2xl font-semibold text-slate-900 dark:text-slate-100">{value}</p>
    </div>
  );
}
