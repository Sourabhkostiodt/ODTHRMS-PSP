"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Building2,
  Hash,
  IdCard,
  Mail,
  MapPin,
  Phone,
  Plus,
  Save,
  UserRound,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiRequestError } from "@/lib/client-api";
import { cn, formatDate, fullName } from "@/lib/utils";
import type {
  AuthUser,
  Employee,
  EmployeeRecord,
  ProfileEducation,
  ProfileExperience,
  ProfileRelation,
} from "@/lib/types";

type TabId = "about" | "profile" | "job" | "documents" | "assets";

const TABS: { id: TabId; label: string }[] = [
  { id: "about", label: "About" },
  { id: "profile", label: "Profile" },
  { id: "job", label: "Job" },
  { id: "documents", label: "Documents" },
  { id: "assets", label: "Assets" },
];

type SectionId =
  | "primary"
  | "contact"
  | "addresses"
  | "relations"
  | "experience"
  | "education"
  | "summary"
  | "guardian"
  | "local";

const GENDERS = ["Male", "Female", "Non-binary", "Prefer not to say", "—"];
const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "—"];
const MARITAL = ["Single", "Married", "Divorced", "Widowed", "—"];
const WORK_MODES: Employee["workMode"][] = ["Office", "Hybrid", "Remote"];

function display(value: string | null | undefined) {
  const text = (value ?? "").trim();
  return text && text !== "—" ? text : "Not set";
}

function statusLabel(status: Employee["status"]) {
  if (status === "on_leave") return "On leave";
  if (status === "probation") return "Probation";
  if (status === "exited") return "Exited";
  return "Active";
}

export function EmployeeProfileView({
  employee,
  manager,
  editable = false,
  onSaved,
}: {
  employee: EmployeeRecord;
  manager: EmployeeRecord | null;
  editable?: boolean;
  onSaved?: (next: EmployeeRecord, user?: AuthUser) => void;
}) {
  const [tab, setTab] = useState<TabId>("profile");
  const [editing, setEditing] = useState<SectionId | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [primary, setPrimary] = useState({
    firstName: employee.firstName,
    middleName: employee.middleName ?? "",
    lastName: employee.lastName,
    displayName: employee.displayName || fullName(employee),
    gender: employee.gender,
    dateOfBirth: employee.dateOfBirth,
    maritalStatus: employee.maritalStatus,
    bloodGroup: employee.bloodGroup,
    marriageDate: employee.marriageDate ?? "",
    physicallyHandicapped: employee.physicallyHandicapped,
    nationality: employee.nationality || "India",
    officialDateOfBirth: employee.officialDateOfBirth || employee.dateOfBirth,
  });

  const [contact, setContact] = useState({
    personalEmail: employee.personalEmail || "",
    phone: employee.phone,
    workPhone: employee.workPhone || "",
    residencePhone: employee.residencePhone || "",
  });

  const [addresses, setAddresses] = useState({
    address: employee.address,
    permanentAddress: employee.permanentAddress || employee.address,
  });

  const [summary, setSummary] = useState(employee.professionalSummary || "");
  const [guardian, setGuardian] = useState({ ...employee.emergencyContact });
  const [local, setLocal] = useState({ ...employee.localEmergencyContact });
  const [relations, setRelations] = useState<ProfileRelation[]>(employee.relations ?? []);
  const [experience, setExperience] = useState<ProfileExperience[]>(employee.experience ?? []);
  const [education, setEducation] = useState<ProfileEducation[]>(employee.education ?? []);
  const [workMode, setWorkMode] = useState(employee.workMode);

  const titleName = employee.displayName || fullName(employee);

  async function saveSection(section: SectionId, event: FormEvent) {
    event.preventDefault();
    if (!editable) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      let body: Record<string, unknown> = {};
      if (section === "primary") {
        body = {
          ...primary,
          marriageDate: primary.marriageDate || null,
          workMode,
        };
      } else if (section === "contact") {
        body = contact;
      } else if (section === "addresses") {
        body = addresses;
      } else if (section === "summary") {
        body = { professionalSummary: summary };
      } else if (section === "guardian") {
        body = { emergencyContact: guardian };
      } else if (section === "local") {
        body = { localEmergencyContact: local };
      } else if (section === "relations") {
        body = { relations };
      } else if (section === "experience") {
        body = { experience };
      } else if (section === "education") {
        body = { education };
      }

      const response = await apiFetch<{
        data: EmployeeRecord;
        user?: AuthUser;
        message: string;
      }>(`/api/employees/${employee.id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });

      onSaved?.(response.data, response.user);
      setMessage(response.message);
      setEditing(null);
      // refresh local drafts from saved payload
      const next = response.data;
      setPrimary({
        firstName: next.firstName,
        middleName: next.middleName ?? "",
        lastName: next.lastName,
        displayName: next.displayName || fullName(next),
        gender: next.gender,
        dateOfBirth: next.dateOfBirth,
        maritalStatus: next.maritalStatus,
        bloodGroup: next.bloodGroup,
        marriageDate: next.marriageDate ?? "",
        physicallyHandicapped: next.physicallyHandicapped,
        nationality: next.nationality || "India",
        officialDateOfBirth: next.officialDateOfBirth || next.dateOfBirth,
      });
      setContact({
        personalEmail: next.personalEmail || "",
        phone: next.phone,
        workPhone: next.workPhone || "",
        residencePhone: next.residencePhone || "",
      });
      setAddresses({
        address: next.address,
        permanentAddress: next.permanentAddress || next.address,
      });
      setSummary(next.professionalSummary || "");
      setGuardian({ ...next.emergencyContact });
      setLocal({ ...next.localEmergencyContact });
      setRelations(next.relations ?? []);
      setExperience(next.experience ?? []);
      setEducation(next.education ?? []);
      setWorkMode(next.workMode);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not save section.");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(section: SectionId) {
    setError(null);
    setMessage(null);
    setEditing(section);
  }

  function cancelEdit() {
    setEditing(null);
    setError(null);
    setPrimary({
      firstName: employee.firstName,
      middleName: employee.middleName ?? "",
      lastName: employee.lastName,
      displayName: employee.displayName || fullName(employee),
      gender: employee.gender,
      dateOfBirth: employee.dateOfBirth,
      maritalStatus: employee.maritalStatus,
      bloodGroup: employee.bloodGroup,
      marriageDate: employee.marriageDate ?? "",
      physicallyHandicapped: employee.physicallyHandicapped,
      nationality: employee.nationality || "India",
      officialDateOfBirth: employee.officialDateOfBirth || employee.dateOfBirth,
    });
    setContact({
      personalEmail: employee.personalEmail || "",
      phone: employee.phone,
      workPhone: employee.workPhone || "",
      residencePhone: employee.residencePhone || "",
    });
    setAddresses({
      address: employee.address,
      permanentAddress: employee.permanentAddress || employee.address,
    });
    setSummary(employee.professionalSummary || "");
    setGuardian({ ...employee.emergencyContact });
    setLocal({ ...employee.localEmergencyContact });
    setRelations(employee.relations ?? []);
    setExperience(employee.experience ?? []);
    setEducation(employee.education ?? []);
    setWorkMode(employee.workMode);
  }

  const identityGroups = useMemo(() => {
    const docs = employee.identityDocs ?? [];
    return {
      photo: docs.filter((d) => d.category === "photo_id"),
      address: docs.filter((d) => d.category === "address_proof"),
      payroll: docs.filter((d) => d.category === "payroll"),
    };
  }, [employee.identityDocs]);

  return (
    <div className="space-y-4">
      {/* Header card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft dark:border-slate-800 dark:bg-slate-900">
        <div className="relative h-28 bg-[linear-gradient(120deg,#0f172a_0%,#1e3a5f_42%,#ea580c_100%)] sm:h-32">
          <div
            aria-hidden
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "radial-gradient(circle at 20% 30%, rgba(255,255,255,0.25), transparent 40%), radial-gradient(circle at 80% 20%, rgba(251,146,60,0.45), transparent 35%)",
            }}
          />
        </div>
        <div className="relative px-5 pb-5 pt-0 sm:px-6">
          <div className="-mt-10 flex flex-col gap-4 sm:-mt-12 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <Avatar className="h-20 w-20 border-4 border-white shadow-md dark:border-slate-900 sm:h-24 sm:w-24">
                <AvatarFallback className="text-xl">{employee.avatarInitials}</AvatarFallback>
              </Avatar>
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-white sm:text-2xl">
                    {titleName}
                  </h2>
                  <Badge
                    variant={
                      employee.status === "active"
                        ? "success"
                        : employee.status === "on_leave"
                          ? "warning"
                          : "secondary"
                    }
                  >
                    {statusLabel(employee.status)}
                  </Badge>
                </div>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                  {employee.designation}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-slate-400" />
              {employee.email}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              {employee.phone}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              {employee.location}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Hash className="h-3.5 w-3.5 text-slate-400" />
              {employee.employeeCode}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <p className="text-slate-600 dark:text-slate-300">
              <span className="text-slate-400">Department:</span>{" "}
              <span className="font-medium text-slate-800 dark:text-slate-100">
                {employee.department}
              </span>
            </p>
            <p className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="text-slate-400">Reporting manager:</span>
              {manager ? (
                <Link
                  href={`/employees/${manager.id}`}
                  className="inline-flex items-center gap-1.5 font-medium text-orange-700 hover:underline dark:text-orange-300"
                >
                  <Avatar className="h-5 w-5">
                    <AvatarFallback className="text-[9px]">
                      {manager.avatarInitials}
                    </AvatarFallback>
                  </Avatar>
                  {fullName(manager)}
                </Link>
              ) : (
                <span className="font-medium text-slate-800 dark:text-slate-100">—</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex gap-1 overflow-x-auto border-t border-slate-200 px-3 dark:border-slate-800 sm:px-5">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "relative px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] transition",
                tab === item.id
                  ? "text-orange-700 dark:text-orange-300"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100",
              )}
            >
              {item.label}
              {tab === item.id ? (
                <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-orange-600 dark:bg-orange-400" />
              ) : null}
            </button>
          ))}
        </div>
      </section>

      {message ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </p>
      ) : null}

      {tab === "about" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Snapshot">
            <dl className="grid gap-3 sm:grid-cols-2">
              <ReadField label="Display name" value={titleName} />
              <ReadField label="Employee code" value={employee.employeeCode} />
              <ReadField label="Department" value={employee.department} />
              <ReadField label="Designation" value={employee.designation} />
              <ReadField label="Location" value={employee.location} />
              <ReadField label="Work mode" value={employee.workMode} />
              <ReadField label="Joined" value={formatDate(employee.joinDate)} />
              <ReadField
                label="Manager"
                value={manager ? fullName(manager) : "—"}
              />
            </dl>
          </Card>
          <Card title="Professional summary">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {display(employee.professionalSummary)}
            </p>
          </Card>
        </div>
      ) : null}

      {tab === "profile" ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="space-y-4">
            <SectionCard
              title="Primary details"
              editable={editable}
              editing={editing === "primary"}
              onEdit={() => startEdit("primary")}
              onCancel={cancelEdit}
              saving={saving}
              onSubmit={(e) => void saveSection("primary", e)}
            >
              {editing === "primary" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="First name">
                    <Input
                      value={primary.firstName}
                      onChange={(e) => setPrimary({ ...primary, firstName: e.target.value })}
                      required
                    />
                  </Field>
                  <Field label="Middle name">
                    <Input
                      value={primary.middleName}
                      onChange={(e) => setPrimary({ ...primary, middleName: e.target.value })}
                    />
                  </Field>
                  <Field label="Last name">
                    <Input
                      value={primary.lastName}
                      onChange={(e) => setPrimary({ ...primary, lastName: e.target.value })}
                      required
                    />
                  </Field>
                  <Field label="Display name">
                    <Input
                      value={primary.displayName}
                      onChange={(e) => setPrimary({ ...primary, displayName: e.target.value })}
                    />
                  </Field>
                  <Field label="Gender">
                    <select
                      className={selectClass}
                      value={primary.gender}
                      onChange={(e) => setPrimary({ ...primary, gender: e.target.value })}
                    >
                      {GENDERS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Date of birth">
                    <Input
                      type="date"
                      value={primary.dateOfBirth}
                      onChange={(e) => setPrimary({ ...primary, dateOfBirth: e.target.value })}
                      required
                    />
                  </Field>
                  <Field label="Marital status">
                    <select
                      className={selectClass}
                      value={primary.maritalStatus}
                      onChange={(e) => setPrimary({ ...primary, maritalStatus: e.target.value })}
                    >
                      {MARITAL.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Blood group">
                    <select
                      className={selectClass}
                      value={primary.bloodGroup}
                      onChange={(e) => setPrimary({ ...primary, bloodGroup: e.target.value })}
                    >
                      {BLOOD.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Marriage date">
                    <Input
                      type="date"
                      value={primary.marriageDate}
                      onChange={(e) => setPrimary({ ...primary, marriageDate: e.target.value })}
                    />
                  </Field>
                  <Field label="Nationality">
                    <Input
                      value={primary.nationality}
                      onChange={(e) => setPrimary({ ...primary, nationality: e.target.value })}
                    />
                  </Field>
                  <Field label="Official DOB">
                    <Input
                      type="date"
                      value={primary.officialDateOfBirth}
                      onChange={(e) =>
                        setPrimary({ ...primary, officialDateOfBirth: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Work mode">
                    <select
                      className={selectClass}
                      value={workMode}
                      onChange={(e) => setWorkMode(e.target.value as Employee["workMode"])}
                    >
                      {WORK_MODES.map((mode) => (
                        <option key={mode} value={mode}>
                          {mode}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <label className="flex items-center gap-2 sm:col-span-2 text-sm text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={primary.physicallyHandicapped}
                      onChange={(e) =>
                        setPrimary({ ...primary, physicallyHandicapped: e.target.checked })
                      }
                      className="rounded border-slate-300"
                    />
                    Physically handicapped
                  </label>
                </div>
              ) : (
                <dl className="grid gap-3 sm:grid-cols-2">
                  <ReadField label="First name" value={employee.firstName} />
                  <ReadField label="Middle name" value={display(employee.middleName)} />
                  <ReadField label="Last name" value={employee.lastName} />
                  <ReadField label="Display name" value={display(employee.displayName)} />
                  <ReadField label="Gender" value={employee.gender} />
                  <ReadField label="Date of birth" value={formatDate(employee.dateOfBirth)} />
                  <ReadField label="Marital status" value={employee.maritalStatus} />
                  <ReadField label="Blood group" value={employee.bloodGroup} />
                  <ReadField
                    label="Marriage date"
                    value={
                      employee.marriageDate ? formatDate(employee.marriageDate) : "Not set"
                    }
                  />
                  <ReadField
                    label="Physically handicapped"
                    value={employee.physicallyHandicapped ? "Yes" : "No"}
                  />
                  <ReadField label="Nationality" value={display(employee.nationality)} />
                  <ReadField
                    label="Official DOB"
                    value={formatDate(employee.officialDateOfBirth || employee.dateOfBirth)}
                  />
                  <ReadField label="Appointment date" value={formatDate(employee.joinDate)} />
                </dl>
              )}
            </SectionCard>

            <SectionCard
              title="Addresses"
              editable={editable}
              editing={editing === "addresses"}
              onEdit={() => startEdit("addresses")}
              onCancel={cancelEdit}
              saving={saving}
              onSubmit={(e) => void saveSection("addresses", e)}
            >
              {editing === "addresses" ? (
                <div className="grid gap-3">
                  <Field label="Current address">
                    <textarea
                      className={cn(selectClass, "h-auto min-h-[5rem] py-2")}
                      value={addresses.address}
                      onChange={(e) => setAddresses({ ...addresses, address: e.target.value })}
                      required
                    />
                  </Field>
                  <Field label="Permanent address">
                    <textarea
                      className={cn(selectClass, "h-auto min-h-[5rem] py-2")}
                      value={addresses.permanentAddress}
                      onChange={(e) =>
                        setAddresses({ ...addresses, permanentAddress: e.target.value })
                      }
                    />
                  </Field>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                      Current address
                    </p>
                    <p className="mt-1 text-sm text-slate-800 dark:text-slate-100">
                      {employee.address}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                      Permanent address
                    </p>
                    <p className="mt-1 text-sm text-slate-800 dark:text-slate-100">
                      {display(employee.permanentAddress)}
                    </p>
                  </div>
                </div>
              )}
            </SectionCard>

            <ListSection
              title="Experience"
              editable={editable}
              editing={editing === "experience"}
              empty="No data available."
              items={experience}
              onEdit={() => startEdit("experience")}
              onCancel={cancelEdit}
              saving={saving}
              onSubmit={(e) => void saveSection("experience", e)}
              onAdd={() =>
                setExperience((rows) => [
                  ...rows,
                  {
                    id: `exp-${Date.now()}`,
                    company: "",
                    title: "",
                    from: "",
                    to: null,
                  },
                ])
              }
              renderView={(row) => (
                <div key={row.id} className="rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {row.title || "Role"} · {row.company || "Company"}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {row.from || "—"} – {row.to || "Present"}
                  </p>
                </div>
              )}
              renderEdit={() =>
                experience.map((row, index) => (
                  <div key={row.id} className="grid gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700 sm:grid-cols-2">
                    <Field label="Company">
                      <Input
                        value={row.company}
                        onChange={(e) => {
                          const next = [...experience];
                          next[index] = { ...row, company: e.target.value };
                          setExperience(next);
                        }}
                      />
                    </Field>
                    <Field label="Title">
                      <Input
                        value={row.title}
                        onChange={(e) => {
                          const next = [...experience];
                          next[index] = { ...row, title: e.target.value };
                          setExperience(next);
                        }}
                      />
                    </Field>
                    <Field label="From">
                      <Input
                        type="month"
                        value={row.from}
                        onChange={(e) => {
                          const next = [...experience];
                          next[index] = { ...row, from: e.target.value };
                          setExperience(next);
                        }}
                      />
                    </Field>
                    <Field label="To">
                      <Input
                        type="month"
                        value={row.to ?? ""}
                        onChange={(e) => {
                          const next = [...experience];
                          next[index] = { ...row, to: e.target.value || null };
                          setExperience(next);
                        }}
                      />
                    </Field>
                    <button
                      type="button"
                      className="text-left text-xs text-rose-600 sm:col-span-2"
                      onClick={() => setExperience(experience.filter((item) => item.id !== row.id))}
                    >
                      Remove
                    </button>
                  </div>
                ))
              }
            />

            <SectionCard
              title="Professional summary"
              editable={editable}
              editing={editing === "summary"}
              onEdit={() => startEdit("summary")}
              onCancel={cancelEdit}
              saving={saving}
              onSubmit={(e) => void saveSection("summary", e)}
            >
              {editing === "summary" ? (
                <textarea
                  className={cn(selectClass, "h-auto min-h-[7rem] py-2")}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Write a short professional summary…"
                />
              ) : (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {display(employee.professionalSummary)}
                </p>
              )}
            </SectionCard>

            <SectionCard
              title="Guardian / emergency contact"
              editable={editable}
              editing={editing === "guardian"}
              onEdit={() => startEdit("guardian")}
              onCancel={cancelEdit}
              saving={saving}
              onSubmit={(e) => void saveSection("guardian", e)}
            >
              {editing === "guardian" ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Guardian name">
                    <Input
                      value={guardian.name}
                      onChange={(e) => setGuardian({ ...guardian, name: e.target.value })}
                      required
                    />
                  </Field>
                  <Field label="Relationship">
                    <Input
                      value={guardian.relation}
                      onChange={(e) => setGuardian({ ...guardian, relation: e.target.value })}
                      required
                    />
                  </Field>
                  <Field label="Contact number">
                    <Input
                      value={guardian.phone}
                      onChange={(e) => setGuardian({ ...guardian, phone: e.target.value })}
                      required
                    />
                  </Field>
                </div>
              ) : (
                <dl className="grid gap-3 sm:grid-cols-3">
                  <ReadField label="Guardian name" value={employee.emergencyContact.name} />
                  <ReadField label="Relationship" value={employee.emergencyContact.relation} />
                  <ReadField label="Contact number" value={employee.emergencyContact.phone} />
                </dl>
              )}
            </SectionCard>
          </div>

          <div className="space-y-4">
            <SectionCard
              title="Contact details"
              editable={editable}
              editing={editing === "contact"}
              onEdit={() => startEdit("contact")}
              onCancel={cancelEdit}
              saving={saving}
              onSubmit={(e) => void saveSection("contact", e)}
            >
              {editing === "contact" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Work email">
                    <Input value={employee.email} disabled />
                  </Field>
                  <Field label="Personal email">
                    <Input
                      type="email"
                      value={contact.personalEmail}
                      onChange={(e) => setContact({ ...contact, personalEmail: e.target.value })}
                    />
                  </Field>
                  <Field label="Mobile number">
                    <Input
                      value={contact.phone}
                      onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                      required
                    />
                  </Field>
                  <Field label="Work number">
                    <Input
                      value={contact.workPhone}
                      onChange={(e) => setContact({ ...contact, workPhone: e.target.value })}
                    />
                  </Field>
                  <Field label="Residence number" className="sm:col-span-2">
                    <Input
                      value={contact.residencePhone}
                      onChange={(e) =>
                        setContact({ ...contact, residencePhone: e.target.value })
                      }
                    />
                  </Field>
                </div>
              ) : (
                <dl className="grid gap-3 sm:grid-cols-2">
                  <ReadField label="Work email" value={employee.email} />
                  <ReadField label="Personal email" value={display(employee.personalEmail)} />
                  <ReadField label="Mobile number" value={employee.phone} />
                  <ReadField label="Work number" value={display(employee.workPhone)} />
                  <ReadField label="Residence number" value={display(employee.residencePhone)} />
                </dl>
              )}
            </SectionCard>

            <ListSection
              title="Relations"
              editable={editable}
              editing={editing === "relations"}
              empty="No data available."
              items={relations}
              onEdit={() => startEdit("relations")}
              onCancel={cancelEdit}
              saving={saving}
              onSubmit={(e) => void saveSection("relations", e)}
              onAdd={() =>
                setRelations((rows) => [
                  ...rows,
                  { id: `rel-${Date.now()}`, name: "", relation: "", dateOfBirth: "" },
                ])
              }
              renderView={(row) => (
                <div key={row.id} className="rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {row.name || "Name"} · {row.relation || "Relation"}
                  </p>
                  {row.dateOfBirth ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      DOB {formatDate(row.dateOfBirth)}
                    </p>
                  ) : null}
                </div>
              )}
              renderEdit={() =>
                relations.map((row, index) => (
                  <div key={row.id} className="grid gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700 sm:grid-cols-3">
                    <Field label="Name">
                      <Input
                        value={row.name}
                        onChange={(e) => {
                          const next = [...relations];
                          next[index] = { ...row, name: e.target.value };
                          setRelations(next);
                        }}
                      />
                    </Field>
                    <Field label="Relation">
                      <Input
                        value={row.relation}
                        onChange={(e) => {
                          const next = [...relations];
                          next[index] = { ...row, relation: e.target.value };
                          setRelations(next);
                        }}
                      />
                    </Field>
                    <Field label="Date of birth">
                      <Input
                        type="date"
                        value={row.dateOfBirth ?? ""}
                        onChange={(e) => {
                          const next = [...relations];
                          next[index] = { ...row, dateOfBirth: e.target.value };
                          setRelations(next);
                        }}
                      />
                    </Field>
                    <button
                      type="button"
                      className="text-left text-xs text-rose-600 sm:col-span-3"
                      onClick={() => setRelations(relations.filter((item) => item.id !== row.id))}
                    >
                      Remove
                    </button>
                  </div>
                ))
              }
            />

            <ListSection
              title="Education"
              editable={editable}
              editing={editing === "education"}
              empty="No data available."
              items={education}
              onEdit={() => startEdit("education")}
              onCancel={cancelEdit}
              saving={saving}
              onSubmit={(e) => void saveSection("education", e)}
              onAdd={() =>
                setEducation((rows) => [
                  ...rows,
                  {
                    id: `edu-${Date.now()}`,
                    school: "",
                    degree: "",
                    field: "",
                    year: "",
                  },
                ])
              }
              renderView={(row) => (
                <div key={row.id} className="rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {row.degree || "Degree"} · {row.school || "School"}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {row.field || "Field"} · {row.year || "Year"}
                  </p>
                </div>
              )}
              renderEdit={() =>
                education.map((row, index) => (
                  <div key={row.id} className="grid gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700 sm:grid-cols-2">
                    <Field label="School / college">
                      <Input
                        value={row.school}
                        onChange={(e) => {
                          const next = [...education];
                          next[index] = { ...row, school: e.target.value };
                          setEducation(next);
                        }}
                      />
                    </Field>
                    <Field label="Degree">
                      <Input
                        value={row.degree}
                        onChange={(e) => {
                          const next = [...education];
                          next[index] = { ...row, degree: e.target.value };
                          setEducation(next);
                        }}
                      />
                    </Field>
                    <Field label="Field">
                      <Input
                        value={row.field}
                        onChange={(e) => {
                          const next = [...education];
                          next[index] = { ...row, field: e.target.value };
                          setEducation(next);
                        }}
                      />
                    </Field>
                    <Field label="Year">
                      <Input
                        value={row.year}
                        onChange={(e) => {
                          const next = [...education];
                          next[index] = { ...row, year: e.target.value };
                          setEducation(next);
                        }}
                      />
                    </Field>
                    <button
                      type="button"
                      className="text-left text-xs text-rose-600 sm:col-span-2"
                      onClick={() => setEducation(education.filter((item) => item.id !== row.id))}
                    >
                      Remove
                    </button>
                  </div>
                ))
              }
            />

            <Card title="Identity information">
              <IdentityBlock title="Photo ID" items={identityGroups.photo} />
              <IdentityBlock title="Address proof" items={identityGroups.address} />
              <IdentityBlock title="Payroll" items={identityGroups.payroll} />
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Identity documents are verified by HR. Contact HR to upload or correct them.
              </p>
            </Card>

            <SectionCard
              title="Local guardian / emergency contact"
              editable={editable}
              editing={editing === "local"}
              onEdit={() => startEdit("local")}
              onCancel={cancelEdit}
              saving={saving}
              onSubmit={(e) => void saveSection("local", e)}
            >
              {editing === "local" ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Local contact name">
                    <Input
                      value={local.name}
                      onChange={(e) => setLocal({ ...local, name: e.target.value })}
                    />
                  </Field>
                  <Field label="Relationship">
                    <Input
                      value={local.relation}
                      onChange={(e) => setLocal({ ...local, relation: e.target.value })}
                    />
                  </Field>
                  <Field label="Phone">
                    <Input
                      value={local.phone}
                      onChange={(e) => setLocal({ ...local, phone: e.target.value })}
                    />
                  </Field>
                </div>
              ) : (
                <dl className="grid gap-3 sm:grid-cols-3">
                  <ReadField
                    label="Local contact name"
                    value={display(employee.localEmergencyContact?.name)}
                  />
                  <ReadField
                    label="Relationship"
                    value={display(employee.localEmergencyContact?.relation)}
                  />
                  <ReadField
                    label="Phone"
                    value={display(employee.localEmergencyContact?.phone)}
                  />
                </dl>
              )}
            </SectionCard>
          </div>
        </div>
      ) : null}

      {tab === "job" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Job details" icon={<Briefcase className="h-4 w-4" />}>
            <dl className="grid gap-3 sm:grid-cols-2">
              <ReadField label="Department" value={employee.department} />
              <ReadField label="Designation" value={employee.designation} />
              <ReadField label="Grade" value={employee.grade} />
              <ReadField label="Employment" value={employee.employmentType} />
              <ReadField label="Work mode" value={employee.workMode} />
              <ReadField label="Shift" value={employee.shift} />
              <ReadField label="Cost center" value={employee.costCenter} />
              <ReadField label="Location" value={employee.location} />
              <ReadField label="Joined" value={formatDate(employee.joinDate)} />
              <ReadField label="Notice period" value={`${employee.noticePeriodDays} days`} />
              <ReadField
                label="Probation ends"
                value={employee.probationEnd ? formatDate(employee.probationEnd) : "Confirmed"}
              />
              <ReadField label="Manager" value={manager ? fullName(manager) : "—"} />
            </dl>
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              Job fields are managed by HR and cannot be edited here.
            </p>
          </Card>
          {employee.canViewPrivate && employee.compensation ? (
            <Card title="Compensation snapshot" icon={<Building2 className="h-4 w-4" />}>
              <dl className="grid gap-3 sm:grid-cols-2">
                <ReadField
                  label="Annual CTC"
                  value={employee.compensation.annualCtc.toLocaleString("en-IN", {
                    style: "currency",
                    currency: "INR",
                    maximumFractionDigits: 0,
                  })}
                />
                <ReadField
                  label="Monthly take-home"
                  value={employee.compensation.monthlyNet.toLocaleString("en-IN", {
                    style: "currency",
                    currency: "INR",
                    maximumFractionDigits: 0,
                  })}
                />
              </dl>
              <Link href="/finance" className="mt-3 inline-block text-sm font-medium text-orange-700 dark:text-orange-300">
                Open My Finances
              </Link>
            </Card>
          ) : null}
        </div>
      ) : null}

      {tab === "documents" ? (
        <Card title="Documents" icon={<IdCard className="h-4 w-4" />}>
          {employee.documents.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No documents on file.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {employee.documents.map((doc) => (
                <li key={doc.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">{doc.name}</span>
                    <span className="ml-2 text-xs uppercase tracking-[0.12em] text-slate-400">
                      {doc.category}
                    </span>
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(doc.updatedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/documents" className="mt-3 inline-block text-sm font-medium text-orange-700 dark:text-orange-300">
            Manage documents
          </Link>
        </Card>
      ) : null}

      {tab === "assets" ? (
        <Card title="Assets" icon={<UserRound className="h-4 w-4" />}>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No assets assigned yet. When IT allocates a laptop or phone, it will appear here.
          </p>
        </Card>
      ) : null}
    </div>
  );
}

function Card({
  title,
  children,
  icon,
}: {
  title: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center gap-2">
        {icon ? <span className="text-orange-600 dark:text-orange-400">{icon}</span> : null}
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function SectionCard({
  title,
  children,
  editable,
  editing,
  onEdit,
  onCancel,
  onSubmit,
  saving,
}: {
  title: string;
  children: React.ReactNode;
  editable?: boolean;
  editing: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSubmit: (event: FormEvent) => void;
  saving: boolean;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
      <form onSubmit={onSubmit}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          {editable ? (
            editing ? (
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={onCancel} disabled={saving}>
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "Saving…" : "Save"}
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onEdit}
                className="text-sm font-medium text-orange-700 hover:underline dark:text-orange-300"
              >
                Edit
              </button>
            )
          ) : null}
        </div>
        {children}
      </form>
    </section>
  );
}

function ListSection<T extends { id: string }>({
  title,
  items,
  empty,
  editable,
  editing,
  onEdit,
  onCancel,
  onSubmit,
  onAdd,
  saving,
  renderView,
  renderEdit,
}: {
  title: string;
  items: T[];
  empty: string;
  editable?: boolean;
  editing: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSubmit: (event: FormEvent) => void;
  onAdd: () => void;
  saving: boolean;
  renderView: (item: T) => React.ReactNode;
  renderEdit: () => React.ReactNode;
}) {
  return (
    <SectionCard
      title={title}
      editable={editable}
      editing={editing}
      onEdit={onEdit}
      onCancel={onCancel}
      onSubmit={onSubmit}
      saving={saving}
    >
      {editing ? (
        <div className="space-y-3">
          {renderEdit()}
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1 text-sm font-medium text-orange-700 dark:text-orange-300"
          >
            <Plus className="h-3.5 w-3.5" />
            Add details
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">{empty}</p>
      ) : (
        <div className="space-y-2">{items.map(renderView)}</div>
      )}
    </SectionCard>
  );
}

function IdentityBlock({
  title,
  items,
}: {
  title: string;
  items: NonNullable<EmployeeRecord["identityDocs"]>;
}) {
  return (
    <div className="mb-4 last:mb-0">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
        {title}
      </p>
      {items.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Not set</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-slate-100 px-3 py-2 dark:border-slate-800"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {item.type}
                </p>
                <Badge variant={item.status === "verified" ? "success" : "secondary"}>
                  {item.status === "verified" ? "Verified" : "Pending verification"}
                </Badge>
              </div>
              {item.numberMasked || item.nameOnDoc ? (
                <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                  {item.numberMasked ? (
                    <ReadField label="Account number" value={item.numberMasked} />
                  ) : null}
                  {item.nameOnDoc ? <ReadField label="Name" value={item.nameOnDoc} /> : null}
                  {item.dateOfBirth ? (
                    <ReadField label="Date of birth" value={formatDate(item.dateOfBirth)} />
                  ) : null}
                  {item.fatherName ? (
                    <ReadField label="Father's name" value={item.fatherName} />
                  ) : null}
                </dl>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReadField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm font-medium text-slate-900 dark:text-slate-100">
        {value}
      </dd>
    </div>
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
