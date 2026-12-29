"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiRequestError } from "@/lib/client-api";

type Payload = {
  manage: boolean;
  employeeId: string;
  canOpenPip: boolean;
  canIssueOffer: boolean;
  caps: {
    attendancePolicy: boolean;
    shifts: boolean;
    leavePolicy: boolean;
    verifyTax: boolean;
    loans: boolean;
    clearHr: boolean;
    clearIt: boolean;
    clearFinance: boolean;
    settleExit: boolean;
    offers: boolean;
    reviews: boolean;
    projects: boolean;
    returns: boolean;
    viewReturns: boolean;
    encash: boolean;
    device: boolean;
    letters: boolean;
    calibrate: boolean;
    rates: boolean;
  };
  checks: { scenario: string; role: string; login: string; steps: string; logins: { step: string; role: string; email: string }[] }[];
  policy: { latitude: number; longitude: number; radiusMeters: number; requireSelfie: boolean; requireGeofence: boolean };
  shifts: { id: string; name: string; start: string; end: string }[];
  shift: { name: string; start: string; end: string };
  overtime: { id: string; employeeName: string; date: string; hours: number; status: string; canDecide: boolean }[];
  leavePolicy: { group?: string; casual: number; sick: number; earned: number; maternity?: number; paternity?: number; compOff?: number; encashMax?: number; accrual: string } | null;
  leavePolicies: { group: string; casual: number; sick: number; earned: number; maternity: number; paternity: number; compOff: number; encashMax: number; accrual: string }[];
  rotations: { id: string; name: string; shiftIds: string[] }[];
  encashments: { id: string; employeeName: string; days: number; amount: number; status: string }[];
  letters: { id: string; employeeName: string; kind: string; body: string; status: string; employeeId: string }[];
  calibrations: { id: string; employeeName: string; performance: number; potential: number; box: string }[];
  pips: { id: string; employeeName: string; goal: string; status: string }[];
  fieldPings: { employeeId: string; latitude: number; longitude: number; at: string }[];
  form24q: { id: string; quarter: string; amount: number; status: string; csv: string }[];
  utilisation: Record<string, { hours: number; billed: number }>;
  tax: { id: string; employeeName: string; financialYear: string; section80c: number; status: string }[];
  loans: { id: string; employeeName: string; principal: number; emi: number; remaining: number; status: string }[];
  exits: {
    id: string;
    employeeName: string;
    lastDay: string;
    status: string;
    settlement: number | null;
    clearances: { hr: boolean; it: boolean; finance: boolean };
  }[];
  offers: { id: string; candidateName: string; jobTitle: string; status: string; annualCtc: number }[];
  candidates: { id: string; name: string; jobTitle: string; stage: string }[];
  cycles: { id: string; name: string; status: string }[];
  reviews: { id: string; employeeName: string; reviewerName: string; relation: string; status: string; score: number | null; reviewerId: string }[];
  projects: { id: string; name: string }[];
  entries: { id: string; employeeName: string; projectName: string; date: string; hours: number; status: string; canDecide: boolean }[];
  returns: { id: string; month: string; kind: string; amount: number; status: string; csv: string }[];
  evidence: { action: string; date: string; at?: string; distanceMeters: number | null; selfie: string | null }[];
  people: { id: string; name: string }[];
  message?: string;
};

const card = "rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900";

export default function WorkplacePage() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [question, setQuestion] = useState("What is my leave balance?");
  const [answer, setAnswer] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await apiFetch<Payload>("/api/workplace"));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not load workplace.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      const response = await apiFetch<Payload>("/api/workplace", { method: "POST", body: JSON.stringify(body) });
      setData(response);
      setNotice(response.message ?? "Saved.");
    } catch (err) {
      setNotice(err instanceof ApiRequestError ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function ask(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await apiFetch<{ answer: string }>("/api/ask", { method: "POST", body: JSON.stringify({ question }) });
      setAnswer(response.answer);
    } catch (err) {
      setAnswer(err instanceof ApiRequestError ? err.message : "Could not answer.");
    } finally {
      setBusy(false);
    }
  }

  async function downloadForm16() {
    const response = await apiFetch<{ text: string }>("/api/workplace?form16=1");
    const blob = new Blob([response.text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "form-16.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <LoadingState label="Loading workplace…" />;

  const openCycle = data.cycles.find((cycle) => cycle.status === "open");
  const submitted = data.reviews.filter((row) => row.status === "submitted" && row.score != null);
  const average =
    submitted.length === 0 ? null : Math.round((submitted.reduce((sum, row) => sum + (row.score ?? 0), 0) / submitted.length) * 10) / 10;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Workplace</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Shifts, overtime, leave policy, tax, loans, exit, offers, reviews, timesheets, and statutory returns.
          Your shift is {data.shift.name}, {data.shift.start}–{data.shift.end}.
        </p>
      </div>
      {notice ? <p className="rounded-xl bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:bg-orange-950/50 dark:text-orange-100">{notice}</p> : null}

      <section className={card}>
        <h2 className="text-sm font-semibold">Who checks each scenario</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Sign in with the login below. Password is password. Then follow the steps on this page or on Attendance.</p>
        <ol className="mt-3 space-y-3 text-sm">
          {data.checks.map((check, index) => (
            <li key={check.scenario} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="font-medium text-slate-900 dark:text-slate-100">{index + 1}. {check.scenario}</p>
              <p className="mt-1 text-slate-600 dark:text-slate-400">Role: {check.role}</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-slate-700 dark:text-slate-300">
                {check.logins.map((item) => (
                  <li key={`${check.scenario}-${item.step}`}>
                    {item.step}. Sign in as {item.role} with {item.email || "the company login for this role"}.
                  </li>
                ))}
              </ol>
              <p className="mt-1 text-slate-700 dark:text-slate-300">{check.steps}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">Ask HR</h2>
        <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={ask}>
          <Input value={question} onChange={(event) => setQuestion(event.target.value)} />
          <Button type="submit" disabled={busy}>Ask</Button>
        </form>
        {answer ? <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">{answer}</p> : null}
      </section>

      {data.leavePolicy ? (
        <section className={card}>
          <h2 className="text-sm font-semibold">Leave policy</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Casual {data.leavePolicy.casual}, sick {data.leavePolicy.sick}, earned {data.leavePolicy.earned}, maternity {data.leavePolicy.maternity ?? 0}, paternity {data.leavePolicy.paternity ?? 0}, comp off {data.leavePolicy.compOff ?? 0}. Accrual is {data.leavePolicy.accrual}. Encashment up to {data.leavePolicy.encashMax ?? 0} earned days.
          </p>
          {data.caps.leavePolicy ? (
            <form className="mt-3 grid gap-2 sm:grid-cols-4" onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void act({ action: "save_leave_policy", group: form.get("group"), casual: form.get("casual"), sick: form.get("sick"), earned: form.get("earned"), maternity: form.get("maternity"), paternity: form.get("paternity"), compOff: form.get("compOff"), encashMax: form.get("encashMax"), accrual: form.get("accrual") });
            }}>
              <select name="group" defaultValue="office" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
                <option value="office">Office and hybrid</option>
                <option value="field">Remote and field</option>
              </select>
              <Input name="casual" defaultValue={data.leavePolicy.casual} />
              <Input name="sick" defaultValue={data.leavePolicy.sick} />
              <Input name="earned" defaultValue={data.leavePolicy.earned} />
              <Input name="maternity" defaultValue={data.leavePolicy.maternity ?? 182} />
              <Input name="paternity" defaultValue={data.leavePolicy.paternity ?? 15} />
              <Input name="compOff" defaultValue={data.leavePolicy.compOff ?? 0} />
              <Input name="encashMax" defaultValue={data.leavePolicy.encashMax ?? 5} />
              <select name="accrual" defaultValue={data.leavePolicy.accrual} className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
                <option value="annual">Annual</option>
                <option value="monthly">Monthly</option>
              </select>
              <Button type="submit" disabled={busy}>Save leave policy</Button>
            </form>
          ) : null}
          <form className="mt-3 flex gap-2" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act({ action: "request_encash", days: form.get("days") });
          }}>
            <Input name="days" placeholder="Earned days to encash" />
            <Button type="submit" disabled={busy}>Request encashment</Button>
          </form>
          <ul className="mt-3 space-y-2 text-sm">
            {data.encashments.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-2">
                <span>{row.employeeName} · {row.days} days · {row.amount}</span>
                <span className="flex items-center gap-2">
                  <Badge>{row.status}</Badge>
                  {data.caps.encash && row.status === "pending" ? <Button size="sm" disabled={busy} onClick={() => void act({ action: "decide_encash", id: row.id, decision: "approved" })}>Approve</Button> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.caps.attendancePolicy ? (
        <section className={card}>
          <h2 className="text-sm font-semibold">Attendance policy</h2>
          <form
            className="mt-3 grid gap-2 sm:grid-cols-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void act({
                action: "save_policy",
                latitude: form.get("latitude"),
                longitude: form.get("longitude"),
                radiusMeters: form.get("radiusMeters"),
                requireSelfie: form.get("requireSelfie") === "on",
                requireGeofence: form.get("requireGeofence") === "on",
              });
            }}
          >
            <Input name="latitude" defaultValue={data.policy.latitude} />
            <Input name="longitude" defaultValue={data.policy.longitude} />
            <Input name="radiusMeters" defaultValue={data.policy.radiusMeters} />
            <label className="flex items-center gap-2 text-sm"><input name="requireSelfie" type="checkbox" defaultChecked={data.policy.requireSelfie} /> Selfie</label>
            <label className="flex items-center gap-2 text-sm"><input name="requireGeofence" type="checkbox" defaultChecked={data.policy.requireGeofence} /> Geofence</label>
            <Button type="submit" disabled={busy}>Save policy</Button>
          </form>
          <ul className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-400">
            {data.evidence.map((row, index) => (
              <li key={`${row.at ?? row.date}-${row.action}-${index}`}>
                {row.date} · {row.action.replace("_", " ")}
                {row.distanceMeters != null ? ` · ${row.distanceMeters} m from office` : ""}
                {row.selfie ? " · selfie saved" : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={card}>
        <h2 className="text-sm font-semibold">Shifts and overtime</h2>
        <ul className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {data.shifts.map((shift) => <li key={shift.id}>{shift.name}: {shift.start}–{shift.end}</li>)}
        </ul>
        {data.caps.shifts ? (
          <form className="mt-3 grid gap-2 sm:grid-cols-4" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act({ action: "add_shift", name: form.get("name"), start: form.get("start"), end: form.get("end") });
          }}>
            <Input name="name" placeholder="Shift name" />
            <Input name="start" placeholder="09:30" />
            <Input name="end" placeholder="18:30" />
            <Button type="submit" disabled={busy}>Add shift</Button>
          </form>
        ) : null}
        {data.caps.shifts ? (
          <form className="mt-3 grid gap-2 sm:grid-cols-3" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act({ action: "assign_shift", employeeId: form.get("employeeId"), shiftId: form.get("shiftId") });
          }}>
            <select name="employeeId" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
              {data.people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
            <select name="shiftId" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
              {data.shifts.map((shift) => <option key={shift.id} value={shift.id}>{shift.name}</option>)}
            </select>
            <Button type="submit" disabled={busy}>Assign shift</Button>
          </form>
        ) : null}
        <ul className="mt-3 space-y-2">
          {data.overtime.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>{row.employeeName} · {row.date} · {row.hours} h</span>
              <span className="flex items-center gap-2">
                <Badge>{row.status}</Badge>
                {row.status === "pending" && row.canDecide ? (
                  <>
                    <Button size="sm" disabled={busy} onClick={() => void act({ action: "decide_overtime", id: row.id, decision: "approved" })}>Approve</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void act({ action: "decide_overtime", id: row.id, decision: "rejected" })}>Reject</Button>
                  </>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">Tax declaration and Form 16</h2>
        <form className="mt-3 grid gap-2 sm:grid-cols-4" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void act({ action: "save_tax", section80c: form.get("section80c"), section80d: form.get("section80d"), hraRent: form.get("hraRent"), proofNote: form.get("proofNote"), submit: "yes" });
        }}>
          <Input name="section80c" placeholder="80C" />
          <Input name="section80d" placeholder="80D" />
          <Input name="hraRent" placeholder="HRA rent" />
          <Input name="proofNote" placeholder="Proof note" />
          <Button type="submit" disabled={busy}>Submit declaration</Button>
          <Button type="button" variant="outline" onClick={() => void downloadForm16()}>Download Form 16</Button>
        </form>
        <ul className="mt-3 space-y-2 text-sm">
          {data.tax.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-2">
              <span>{row.employeeName} · {row.financialYear} · 80C {row.section80c}</span>
              <span className="flex items-center gap-2">
                <Badge>{row.status}</Badge>
                {data.caps.verifyTax && row.status === "submitted" ? <Button size="sm" disabled={busy} onClick={() => void act({ action: "verify_tax", id: row.id })}>Verify</Button> : null}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">Loans and advances</h2>
        <form className="mt-3 grid gap-2 sm:grid-cols-3" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void act({ action: "request_loan", principal: form.get("principal"), months: form.get("months"), reason: form.get("reason") });
        }}>
          <Input name="principal" placeholder="Amount" />
          <Input name="months" placeholder="Months" defaultValue="6" />
          <Input name="reason" placeholder="Reason" />
          <Button type="submit" disabled={busy}>Request loan</Button>
        </form>
        <ul className="mt-3 space-y-2 text-sm">
          {data.loans.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>{row.employeeName} · {row.principal} · EMI {row.emi} · left {row.remaining}</span>
              <span className="flex items-center gap-2">
                <Badge>{row.status}</Badge>
                {data.caps.loans && row.status === "pending" ? (
                  <>
                    <Button size="sm" disabled={busy} onClick={() => void act({ action: "decide_loan", id: row.id, decision: "approved" })}>Approve</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void act({ action: "decide_loan", id: row.id, decision: "rejected" })}>Reject</Button>
                  </>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">Exit and full and final</h2>
        <form className="mt-3 grid gap-2 sm:grid-cols-3" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void act({ action: "request_exit", lastDay: form.get("lastDay"), reason: form.get("reason") });
        }}>
          <Input name="lastDay" type="date" />
          <Input name="reason" placeholder="Reason" />
          <Button type="submit" disabled={busy}>Request exit</Button>
        </form>
        <ul className="mt-3 space-y-2 text-sm">
          {data.exits.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {row.employeeName} · last day {row.lastDay}
                {row.settlement != null ? ` · settlement ${row.settlement}` : ""}
                {` · HR ${row.clearances.hr ? "done" : "open"}, IT ${row.clearances.it ? "done" : "open"}, finance ${row.clearances.finance ? "done" : "open"}`}
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <Badge>{row.status}</Badge>
                {data.caps.clearHr && row.status === "requested" && !row.clearances.hr ? <Button size="sm" disabled={busy} onClick={() => void act({ action: "clear_exit", id: row.id, area: "hr" })}>Clear HR</Button> : null}
                {data.caps.clearIt && row.status === "requested" && !row.clearances.it ? <Button size="sm" disabled={busy} onClick={() => void act({ action: "clear_exit", id: row.id, area: "it" })}>Clear IT</Button> : null}
                {data.caps.clearFinance && row.status === "requested" && !row.clearances.finance ? <Button size="sm" disabled={busy} onClick={() => void act({ action: "clear_exit", id: row.id, area: "finance" })}>Clear finance</Button> : null}
                {data.caps.settleExit && row.status === "cleared" ? <Button size="sm" disabled={busy} onClick={() => void act({ action: "settle_exit", id: row.id })}>Settle</Button> : null}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">Offers</h2>
        {data.canIssueOffer ? (
          <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act({
              action: "issue_offer",
              candidateId: form.get("candidateId"),
              candidateName: form.get("candidateName"),
              email: form.get("email"),
              jobTitle: form.get("jobTitle"),
              annualCtc: form.get("annualCtc"),
              joinDate: form.get("joinDate"),
            });
          }}>
            <select name="candidateId" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm sm:col-span-2" defaultValue="">
              <option value="">New candidate</option>
              {data.candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>{candidate.name} · {candidate.jobTitle} · {candidate.stage}</option>
              ))}
            </select>
            <Input name="candidateName" placeholder="Candidate name" />
            <Input name="email" placeholder="Email" />
            <Input name="jobTitle" placeholder="Job title" />
            <Input name="annualCtc" placeholder="Annual CTC" />
            <Input name="joinDate" type="date" />
            <Button type="submit" disabled={busy}>Issue offer</Button>
          </form>
        ) : null}
        <ul className="mt-3 space-y-2 text-sm">
          {data.offers.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>{row.candidateName} · {row.jobTitle} · {row.annualCtc}</span>
              <span className="flex items-center gap-2">
                <Badge>{row.status}</Badge>
                {data.caps.offers && row.status === "issued" ? <Button size="sm" disabled={busy} onClick={() => void act({ action: "accept_offer", id: row.id })}>Accept and join</Button> : null}
                {data.caps.offers && row.status === "issued" ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void act({ action: "decline_offer", id: row.id })}>Decline</Button> : null}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">360 reviews</h2>
        {average != null ? <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Average submitted score {average} from {submitted.length} reviews.</p> : null}
        {data.caps.reviews && !openCycle ? <Button className="mt-3" disabled={busy} onClick={() => void act({ action: "open_cycle", name: "Current cycle" })}>Open review cycle</Button> : null}
        {data.caps.reviews && openCycle ? <Button className="mt-3" variant="outline" disabled={busy} onClick={() => void act({ action: "close_cycle", id: openCycle.id })}>Close {openCycle.name}</Button> : null}
        <ul className="mt-3 space-y-2 text-sm">
          {data.reviews.filter((row) => row.status === "pending").map((row) => (
            <li key={row.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p>{row.relation} review for {row.employeeName}</p>
              <form className="mt-2 flex flex-wrap gap-2" onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void act({ action: "submit_review", id: row.id, score: form.get("score"), comment: form.get("comment") });
              }}>
                <Input name="score" placeholder="1 to 5" className="w-24" />
                <Input name="comment" placeholder="Comment" />
                <Button type="submit" size="sm" disabled={busy}>Submit</Button>
              </form>
            </li>
          ))}
          {data.reviews.filter((row) => row.status === "submitted").map((row) => (
            <li key={row.id}>{row.relation} review for {row.employeeName}: {row.score}</li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">Timesheets</h2>
        {data.caps.projects ? (
          <form className="mt-3 flex gap-2" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act({ action: "add_project", name: form.get("name"), rate: form.get("rate"), billable: true });
          }}>
            <Input name="name" placeholder="Project name" />
            <Input name="rate" placeholder="Hourly rate" />
            <Button type="submit" disabled={busy}>Add project</Button>
          </form>
        ) : null}
        <form className="mt-3 grid gap-2 sm:grid-cols-4" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void act({ action: "log_time", projectId: form.get("projectId"), date: form.get("date"), hours: form.get("hours"), note: form.get("note") });
        }}>
          <select name="projectId" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
            {data.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
          <Input name="date" type="date" />
          <Input name="hours" placeholder="Hours" />
          <Input name="note" placeholder="Note" />
          <Button type="submit" disabled={busy}>Log time</Button>
        </form>
        <ul className="mt-3 space-y-2 text-sm">
          {data.entries.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>{row.employeeName} · {row.projectName} · {row.date} · {row.hours} h</span>
              <span className="flex items-center gap-2">
                <Badge>{row.status}</Badge>
                {row.status === "pending" && row.canDecide ? <Button size="sm" disabled={busy} onClick={() => void act({ action: "decide_time", id: row.id, decision: "approved" })}>Approve</Button> : null}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">Shift rotation, device punch, and field location</h2>
        {data.caps.shifts ? (
          <form className="mt-3 grid gap-2 sm:grid-cols-3" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act({ action: "add_rotation", name: form.get("name"), shiftIds: form.get("shiftIds") });
          }}>
            <Input name="name" placeholder="Rotation name" />
            <Input name="shiftIds" placeholder={data.shifts.map((shift) => shift.id).join(",")} />
            <Button type="submit" disabled={busy}>Save rotation</Button>
          </form>
        ) : null}
        {data.caps.shifts ? (
          <form className="mt-3 grid gap-2 sm:grid-cols-3" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act({ action: "assign_rotation", employeeId: form.get("employeeId"), rotationId: form.get("rotationId") });
          }}>
            <select name="employeeId" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
              {data.people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
            <select name="rotationId" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
              {data.rotations.map((rotation) => <option key={rotation.id} value={rotation.id}>{rotation.name}</option>)}
            </select>
            <Button type="submit" disabled={busy}>Assign rotation</Button>
          </form>
        ) : null}
        {data.caps.device ? (
          <form className="mt-3 grid gap-2 sm:grid-cols-3" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act({ action: "device_punch", employeeId: form.get("employeeId"), punch: form.get("punch"), deviceId: form.get("deviceId") });
          }}>
            <select name="employeeId" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
              {data.people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
            <select name="punch" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
              <option value="clock_in">Clock in</option>
              <option value="clock_out">Clock out</option>
            </select>
            <Input name="deviceId" placeholder="Device id" defaultValue="BIO-1" />
            <Button type="submit" disabled={busy}>Record device punch</Button>
          </form>
        ) : null}
        <Button className="mt-3" variant="outline" disabled={busy} onClick={() => {
          navigator.geolocation.getCurrentPosition(
            (position) => void act({ action: "field_ping", latitude: position.coords.latitude, longitude: position.coords.longitude }),
            () => setNotice("Allow location to share the field ping."),
          );
        }}>Share field location</Button>
        <ul className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-400">
          {data.rotations.map((rotation) => <li key={rotation.id}>{rotation.name}: {rotation.shiftIds.join(" → ")}</li>)}
          {data.fieldPings.map((ping) => <li key={`${ping.employeeId}-${ping.at}`}>{ping.latitude.toFixed(4)}, {ping.longitude.toFixed(4)}</li>)}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">Letters, calibration, and PIP</h2>
        {data.caps.letters ? (
          <form className="mt-3 grid gap-2 sm:grid-cols-3" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act({ action: "issue_letter", employeeId: form.get("employeeId"), kind: form.get("kind") });
          }}>
            <select name="employeeId" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
              {data.people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
            <select name="kind" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
              <option value="experience">Experience letter</option>
              <option value="relieving">Relieving letter</option>
            </select>
            <Button type="submit" disabled={busy}>Issue letter</Button>
          </form>
        ) : null}
        <ul className="mt-3 space-y-2 text-sm">
          {data.letters.map((letter) => (
            <li key={letter.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p>{letter.kind} · {letter.employeeName} · {letter.status}</p>
              <pre className="mt-2 whitespace-pre-wrap text-xs">{letter.body}</pre>
              <Button size="sm" variant="outline" className="mt-2" onClick={() => {
                const blob = new Blob([letter.body], { type: "text/plain" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = `${letter.kind}-letter.txt`;
                link.click();
                URL.revokeObjectURL(url);
              }}>Download</Button>
              {letter.status === "issued" && letter.employeeId === data.employeeId ? (
                <form className="mt-2 flex gap-2" onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  void act({ action: "sign_letter", id: letter.id, signedName: form.get("signedName") });
                }}>
                  <Input name="signedName" placeholder="Type your name to sign" />
                  <Button type="submit" size="sm" disabled={busy}>Sign</Button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
        {data.caps.calibrate ? (
          <form className="mt-3 grid gap-2 sm:grid-cols-4" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act({ action: "calibrate", employeeId: form.get("employeeId"), performance: form.get("performance"), potential: form.get("potential") });
          }}>
            <select name="employeeId" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
              {data.people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
            <Input name="performance" placeholder="Performance 1 to 3" />
            <Input name="potential" placeholder="Potential 1 to 3" />
            <Button type="submit" disabled={busy}>Save 9-box</Button>
          </form>
        ) : null}
        {data.canOpenPip ? (
          <form className="mt-3 grid gap-2 sm:grid-cols-3" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act({ action: "open_pip", employeeId: form.get("employeeId"), goal: form.get("goal") });
          }}>
            <select name="employeeId" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
              {data.people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
            <Input name="goal" placeholder="PIP goal" />
            <Button type="submit" disabled={busy}>Open PIP</Button>
          </form>
        ) : null}
        <ul className="mt-3 space-y-2 text-sm">
          {data.calibrations.map((row) => <li key={row.id}>{row.employeeName}: {row.box} ({row.performance}/{row.potential})</li>)}
          {data.pips.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-2">
              <span>{row.employeeName}: {row.goal}</span>
              <span className="flex items-center gap-2">
                <Badge>{row.status}</Badge>
                {row.status === "open" && data.canOpenPip ? <Button size="sm" disabled={busy} onClick={() => void act({ action: "close_pip", id: row.id })}>Close PIP</Button> : null}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">Project utilisation</h2>
        <ul className="mt-3 space-y-1 text-sm">
          {Object.entries(data.utilisation).map(([name, row]) => (
            <li key={name}>{name}: {row.hours} approved hours, billed {row.billed}</li>
          ))}
        </ul>
        {data.caps.rates ? (
          <form className="mt-3 flex gap-2" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act({ action: "save_rate", id: form.get("id"), rate: form.get("rate") });
          }}>
            <select name="id" className="h-10 rounded-md border border-slate-300 bg-transparent px-2 text-sm">
              {data.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
            </select>
            <Input name="rate" placeholder="Hourly rate" />
            <Button type="submit" disabled={busy}>Save rate</Button>
          </form>
        ) : null}
      </section>

      {data.caps.viewReturns ? (
        <section className={card}>
          <h2 className="text-sm font-semibold">Statutory returns</h2>
          {data.caps.returns ? <Button className="mt-3" disabled={busy} onClick={() => void act({ action: "generate_returns" })}>Generate this month</Button> : null}
          {data.caps.returns ? <Button className="mt-3 ml-2" variant="outline" disabled={busy} onClick={() => void act({ action: "generate_24q" })}>Generate Form 24Q</Button> : null}
          <ul className="mt-3 space-y-2 text-sm">
            {data.form24q.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-2">
                <span>Form 24Q · {row.quarter} · {row.amount}</span>
                <span className="flex items-center gap-2">
                  <Badge>{row.status}</Badge>
                  <Button size="sm" variant="outline" onClick={() => {
                    const blob = new Blob([row.csv], { type: "text/csv" });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = `form-24q-${row.quarter}.csv`;
                    link.click();
                    URL.revokeObjectURL(url);
                  }}>CSV</Button>
                  {data.caps.returns && row.status === "ready" ? <Button size="sm" disabled={busy} onClick={() => void act({ action: "file_24q", id: row.id })}>Mark filed</Button> : null}
                </span>
              </li>
            ))}
          </ul>
          <ul className="mt-3 space-y-2 text-sm">
            {data.returns.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{row.kind} · {row.month} · {row.amount}</span>
                <span className="flex items-center gap-2">
                  <Badge>{row.status}</Badge>
                  <Button size="sm" variant="outline" onClick={() => {
                    const blob = new Blob([row.csv], { type: "text/csv" });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = `${row.kind}-${row.month}.csv`;
                    link.click();
                    URL.revokeObjectURL(url);
                  }}>CSV</Button>
                  {data.caps.returns && row.status === "ready" ? <Button size="sm" disabled={busy} onClick={() => void act({ action: "file_return", id: row.id })}>Mark filed</Button> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
