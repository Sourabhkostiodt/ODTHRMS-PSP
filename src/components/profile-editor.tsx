"use client";

import { FormEvent, useEffect, useState } from "react";
import { Pencil, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import type { AuthUser, Employee, EmployeeRecord } from "@/lib/types";

type ProfileForm = {
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup: string;
  maritalStatus: string;
  workMode: Employee["workMode"];
  emergencyName: string;
  emergencyRelation: string;
  emergencyPhone: string;
};

function toForm(employee: EmployeeRecord): ProfileForm {
  return {
    firstName: employee.firstName,
    lastName: employee.lastName,
    phone: employee.phone,
    address: employee.address,
    dateOfBirth: employee.dateOfBirth,
    gender: employee.gender,
    bloodGroup: employee.bloodGroup,
    maritalStatus: employee.maritalStatus,
    workMode: employee.workMode,
    emergencyName: employee.emergencyContact.name,
    emergencyRelation: employee.emergencyContact.relation,
    emergencyPhone: employee.emergencyContact.phone,
  };
}

const GENDERS = ["Male", "Female", "Non-binary", "Prefer not to say", "—"];
const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "—"];
const MARITAL = ["Single", "Married", "Divorced", "Widowed", "—"];
const WORK_MODES: Employee["workMode"][] = ["Office", "Hybrid", "Remote"];

export function ProfileEditor({
  employee,
  onSaved,
}: {
  employee: EmployeeRecord;
  onSaved: (next: EmployeeRecord, user?: AuthUser) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<ProfileForm>(() => toForm(employee));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!editing) setForm(toForm(employee));
  }, [employee, editing]);

  function setField<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function cancel() {
    setEditing(false);
    setError(null);
    setMessage(null);
    setForm(toForm(employee));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const response = await apiFetch<{
        data: EmployeeRecord;
        user?: AuthUser;
        message: string;
      }>(`/api/employees/${employee.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          firstName: form.firstName,
          lastName: form.lastName,
          phone: form.phone,
          address: form.address,
          dateOfBirth: form.dateOfBirth,
          gender: form.gender,
          bloodGroup: form.bloodGroup,
          maritalStatus: form.maritalStatus,
          workMode: form.workMode,
          emergencyContact: {
            name: form.emergencyName,
            relation: form.emergencyRelation,
            phone: form.emergencyPhone,
          },
        }),
      });
      onSaved(response.data, response.user);
      setMessage(response.message);
      setEditing(false);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-soft dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Edit your profile
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Update contact, personal, and emergency details. Job and pay stay with HR.
          </p>
          {message ? (
            <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">{message}</p>
          ) : null}
        </div>
        <Button type="button" onClick={() => setEditing(true)}>
          <Pencil className="h-4 w-4" />
          Edit details
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mb-5 space-y-4 rounded-2xl border border-orange-200/70 bg-white p-5 shadow-soft dark:border-orange-900/40 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Edit profile
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Changes apply immediately to your login name and mobile OTP number.
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={cancel} disabled={saving}>
            <X className="h-4 w-4" />
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>

      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </p>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2">
        <Field label="First name">
          <Input
            value={form.firstName}
            onChange={(e) => setField("firstName", e.target.value)}
            required
          />
        </Field>
        <Field label="Last name">
          <Input
            value={form.lastName}
            onChange={(e) => setField("lastName", e.target.value)}
            required
          />
        </Field>
        <Field label="Mobile number">
          <Input
            type="tel"
            inputMode="numeric"
            value={form.phone}
            onChange={(e) => setField("phone", e.target.value)}
            required
            placeholder="10-digit Indian mobile"
          />
        </Field>
        <Field label="Work mode">
          <select
            value={form.workMode}
            onChange={(e) => setField("workMode", e.target.value as Employee["workMode"])}
            className={selectClass}
          >
            {WORK_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {mode}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Date of birth">
          <Input
            type="date"
            value={form.dateOfBirth}
            onChange={(e) => setField("dateOfBirth", e.target.value)}
            required
          />
        </Field>
        <Field label="Gender">
          <select
            value={form.gender}
            onChange={(e) => setField("gender", e.target.value)}
            className={selectClass}
          >
            {!GENDERS.includes(form.gender) ? (
              <option value={form.gender}>{form.gender}</option>
            ) : null}
            {GENDERS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Blood group">
          <select
            value={form.bloodGroup}
            onChange={(e) => setField("bloodGroup", e.target.value)}
            className={selectClass}
          >
            {!BLOOD.includes(form.bloodGroup) ? (
              <option value={form.bloodGroup}>{form.bloodGroup}</option>
            ) : null}
            {BLOOD.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Marital status">
          <select
            value={form.maritalStatus}
            onChange={(e) => setField("maritalStatus", e.target.value)}
            className={selectClass}
          >
            {!MARITAL.includes(form.maritalStatus) ? (
              <option value={form.maritalStatus}>{form.maritalStatus}</option>
            ) : null}
            {MARITAL.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Address" className="sm:col-span-2">
          <textarea
            value={form.address}
            onChange={(e) => setField("address", e.target.value)}
            required
            rows={3}
            className={cn(
              selectClass,
              "h-auto min-h-[5.5rem] resize-y py-2",
            )}
          />
        </Field>
      </section>

      <section className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/50">
        <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
          Emergency contact
        </h4>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label="Name">
            <Input
              value={form.emergencyName}
              onChange={(e) => setField("emergencyName", e.target.value)}
              required
            />
          </Field>
          <Field label="Relation">
            <Input
              value={form.emergencyRelation}
              onChange={(e) => setField("emergencyRelation", e.target.value)}
              required
            />
          </Field>
          <Field label="Phone">
            <Input
              type="tel"
              value={form.emergencyPhone}
              onChange={(e) => setField("emergencyPhone", e.target.value)}
              required
            />
          </Field>
        </div>
      </section>

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Work email, department, designation, bank, and compensation are managed by HR and cannot
        be changed here.
      </p>
    </form>
  );
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <Label className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</Label>
      {children}
    </label>
  );
}

const selectClass =
  "h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-orange-700/25 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";
