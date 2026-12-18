"use client";
import { isAdminRole } from "@/lib/roles";

import { useMemo, useState } from "react";
import Link from "next/link";
import { GripVertical } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn, fullName } from "@/lib/utils";
import type { EmployeeRecord, UserRole } from "@/lib/types";

export type OrgCard = {
  employee: EmployeeRecord;
  reports: OrgCard[];
};

export type OrgViewer = {
  employeeId: string;
  role: UserRole;
  roles?: UserRole[];
  canEdit?: boolean;
};

function findNode(nodes: OrgCard[], id: string): OrgCard | null {
  for (const node of nodes) {
    if (node.employee.id === id) return node;
    const nested = findNode(node.reports, id);
    if (nested) return nested;
  }
  return null;
}

function contains(node: OrgCard | null, id: string): boolean {
  if (!node) return false;
  if (node.employee.id === id) return true;
  return node.reports.some((child) => contains(child, id));
}

export function OrgTree({
  roots,
  viewer,
  busy,
  allowRootDrop,
  onMove,
}: {
  roots: OrgCard[];
  viewer: OrgViewer;
  busy: boolean;
  allowRootDrop: boolean;
  onMove: (employeeId: string, managerId: string | null) => void;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const viewerNode = useMemo(
    () => findNode(roots, viewer.employeeId),
    [roots, viewer.employeeId],
  );
  const dragNode = dragId ? findNode(roots, dragId) : null;
  const highlightId = viewer.employeeId;

  function canDrag(id: string) {
    if (busy || viewer.canEdit === false) return false;
    if (isAdminRole(viewer.role, viewer.roles)) return true;
    return id !== viewer.employeeId && contains(viewerNode, id);
  }

  function canDropOn(targetId: string) {
    if (viewer.canEdit === false) return false;
    if (!dragId || dragId === targetId) return false;
    if (dragNode && contains(dragNode, targetId)) return false;
    if (isAdminRole(viewer.role, viewer.roles)) return true;
    return contains(viewerNode, targetId);
  }

  function clearDrag() {
    setDragId(null);
    setOverId(null);
  }

  return (
    <div>
      {allowRootDrop ? (
        <div
          onDragOver={(event) => {
            if (!dragId) return;
            event.preventDefault();
            setOverId("root");
          }}
          onDragLeave={() => setOverId((current) => (current === "root" ? null : current))}
          onDrop={(event) => {
            event.preventDefault();
            const employeeId = event.dataTransfer.getData("text/plain") || dragId;
            clearDrag();
            if (employeeId) onMove(employeeId, null);
          }}
          className={cn(
            "mb-4 rounded-xl border border-dashed px-4 py-3 text-sm",
            overId === "root" && dragId
              ? "border-orange-600 bg-orange-50 text-orange-900 dark:border-orange-400 dark:bg-orange-950/50 dark:text-orange-100"
              : "border-slate-300 text-slate-500 dark:text-slate-400 dark:border-slate-700 dark:text-slate-400",
          )}
        >
          Drop a person here to place them at the top of the company chart.
        </div>
      ) : null}

      <div className="overflow-x-auto pb-6">
        <div className="flex min-w-max justify-start gap-6 px-2 py-2">
          {roots.map((node) => (
            <OrgBranch
              key={node.employee.id}
              node={node}
              dragId={dragId}
              overId={overId}
              highlightId={highlightId}
              busy={busy}
              canDrag={canDrag}
              canDropOn={canDropOn}
              onDragStart={setDragId}
              onDragOver={setOverId}
              onDragEnd={clearDrag}
              onDrop={(employeeId, managerId) => {
                clearDrag();
                onMove(employeeId, managerId);
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function OrgBranch({
  node,
  dragId,
  overId,
  highlightId,
  busy,
  canDrag,
  canDropOn,
  onDragStart,
  onDragOver,
  onDragEnd,
  onDrop,
}: {
  node: OrgCard;
  dragId: string | null;
  overId: string | null;
  highlightId: string;
  busy: boolean;
  canDrag: (id: string) => boolean;
  canDropOn: (id: string) => boolean;
  onDragStart: (id: string) => void;
  onDragOver: (id: string) => void;
  onDragEnd: () => void;
  onDrop: (employeeId: string, managerId: string) => void;
}) {
  const draggable = canDrag(node.employee.id);
  const dropOk = dragId ? canDropOn(node.employee.id) : false;
  const activeDrop = overId === node.employee.id && Boolean(dragId);
  const invalidDrop = activeDrop && !dropOk;
  const isYou = node.employee.id === highlightId;

  return (
    <div className="flex flex-col items-center">
      <div
        id={isYou ? "org-you" : undefined}
        draggable={draggable}
        onDragStart={(event) => {
          if (!draggable) {
            event.preventDefault();
            return;
          }
          event.dataTransfer.setData("text/plain", node.employee.id);
          event.dataTransfer.effectAllowed = "move";
          onDragStart(node.employee.id);
        }}
        onDragEnd={onDragEnd}
        onDragOver={(event) => {
          if (!dragId || dragId === node.employee.id) return;
          event.preventDefault();
          event.stopPropagation();
          onDragOver(node.employee.id);
        }}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          const employeeId = event.dataTransfer.getData("text/plain") || dragId;
          if (!employeeId || employeeId === node.employee.id) return;
          onDrop(employeeId, node.employee.id);
        }}
        className={cn(
          "relative flex w-56 items-center gap-2 rounded-xl border bg-white px-3 py-3 shadow-soft dark:bg-slate-900",
          draggable ? "cursor-grab active:cursor-grabbing" : "cursor-default",
          dragId === node.employee.id && "opacity-50",
          activeDrop && dropOk && "border-orange-600 ring-2 ring-orange-600/30 dark:border-orange-400",
          invalidDrop && "border-rose-400 ring-2 ring-rose-400/30",
          !activeDrop && !isYou && "border-slate-200 dark:border-slate-800",
          isYou &&
            !activeDrop &&
            "border-orange-600 bg-orange-50 ring-2 ring-orange-600/25 dark:border-orange-400 dark:bg-orange-950/40 dark:ring-orange-400/30",
          busy && "pointer-events-none opacity-70",
        )}
      >
        {isYou ? (
          <span className="absolute -top-2 right-3 rounded-full bg-orange-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white dark:bg-orange-600">
            You
          </span>
        ) : null}
        <GripVertical
          className={cn(
            "h-4 w-4 shrink-0",
            draggable ? "text-slate-400 dark:text-slate-500" : "text-slate-200 dark:text-slate-700",
          )}
        />
        <Avatar className={cn("h-9 w-9", isYou && "ring-2 ring-orange-700 dark:ring-orange-300")}>
          <AvatarFallback className="text-[11px]">
            {node.employee.avatarInitials}
          </AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
            {fullName(node.employee)}
          </span>
          <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
            {node.employee.designation}
          </span>
          <span className="mt-1 flex items-center justify-between gap-2">
            <span className="truncate text-[11px] text-slate-400 dark:text-slate-500">
              {node.employee.department}
            </span>
            <Link
              href={`/employees/${node.employee.id}`}
              draggable={false}
              className="shrink-0 text-[11px] font-medium text-orange-800 hover:text-orange-950 dark:text-orange-300 dark:hover:text-orange-100"
            >
              Profile
            </Link>
          </span>
        </span>
      </div>
      {node.reports.length > 0 ? (
        <>
          <div className="h-5 w-px bg-slate-300 dark:bg-slate-600" />
          <div className="flex items-start">
            {node.reports.map((child) => (
              <div
                key={child.employee.id}
                className="relative flex flex-col items-center px-2 before:absolute before:left-0 before:right-0 before:top-0 before:border-t before:border-slate-300 first:before:left-1/2 last:before:right-1/2 dark:before:border-slate-700"
              >
                <div className="h-5 w-px bg-slate-300 dark:bg-slate-600" />
                <OrgBranch
                  node={child}
                  dragId={dragId}
                  overId={overId}
                  highlightId={highlightId}
                  busy={busy}
                  canDrag={canDrag}
                  canDropOn={canDropOn}
                  onDragStart={onDragStart}
                  onDragOver={onDragOver}
                  onDragEnd={onDragEnd}
                  onDrop={onDrop}
                />
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
