"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiRequestError } from "@/lib/client-api";

type CareerPayload = {
  company: { slug: string; name: string; shortName: string };
  jobs: { id: string; title: string; department: string; openings: number; board: string }[];
};

export default function CareersPage() {
  const [company, setCompany] = useState("orange-data-tech");
  const [data, setData] = useState<CareerPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("company") || "orange-data-tech";
    setCompany(slug);
    void apiFetch<CareerPayload>(`/api/careers?company=${encodeURIComponent(slug)}`)
      .then(setData)
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Could not load open jobs."));
  }, []);

  async function apply(event: FormEvent<HTMLFormElement>, jobId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setNotice(null);
    try {
      const response = await apiFetch<{ message: string }>("/api/careers", {
        method: "POST",
        body: JSON.stringify({
          jobId,
          name: form.get("name"),
          email: form.get("email"),
          resume: form.get("resume"),
        }),
      });
      setNotice(response.message);
      event.currentTarget.reset();
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not apply.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-10">
      <p className="text-sm text-slate-500">{data?.company.shortName ?? "Careers"}</p>
      <h1 className="mt-1 text-3xl font-semibold">Open jobs</h1>
      <p className="mt-2 text-sm text-slate-600">Published roles for {data?.company.name ?? company}. Recruiter review happens in Recruitment.</p>
      {error ? <p className="mt-4 text-sm text-rose-700">{error}</p> : null}
      {notice ? <p className="mt-4 rounded-xl bg-orange-50 px-3 py-2 text-sm text-orange-900">{notice}</p> : null}
      <ul className="mt-6 space-y-4">
        {data?.jobs.map((job) => (
          <li key={job.id} className="rounded-2xl border border-slate-200 p-4">
            <h2 className="text-lg font-medium">{job.title}</h2>
            <p className="text-sm text-slate-500">{job.department} · {job.openings} openings · {job.board || "Career page"}</p>
            <form className="mt-3 grid gap-2" onSubmit={(event) => void apply(event, job.id)}>
              <Input name="name" placeholder="Full name" required />
              <Input name="email" type="email" placeholder="Email" required />
              <Input name="resume" placeholder="Paste resume text" />
              <Button type="submit" disabled={busy}>Apply</Button>
            </form>
          </li>
        ))}
      </ul>
      {data && data.jobs.length === 0 ? <p className="mt-6 text-sm text-slate-500">No published jobs right now.</p> : null}
      <p className="mt-8 text-sm">
        <Link href="/login" className="text-orange-700 underline">Employee sign in</Link>
      </p>
    </main>
  );
}
