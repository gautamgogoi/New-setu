"use client";

import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

export const PERMISSION_OPTIONS: { value: string; label: string }[] = [
  { value: "dashboard.view", label: "View dashboard" },
  { value: "partners.view", label: "View partners" },
  { value: "partners.create", label: "Register partners" },
  { value: "partners.approve", label: "Approve partners" },
  { value: "partners.suspend", label: "Suspend partners" },
  { value: "employees.manage", label: "Manage employees" },
  { value: "rms.manage", label: "Manage relationship managers" },
  { value: "applications.view", label: "View applications" },
  { value: "applications.review", label: "Review full application details" },
  {
    value: "applications.communicate",
    label: "Send application details to partner or customer",
  },
  { value: "applications.create", label: "Create applications" },
  { value: "applications.status", label: "Update application status" },
  { value: "applications.assign", label: "Assign applications" },
  { value: "applications.disbursement", label: "Record disbursements" },
  { value: "customers.view", label: "View customers" },
  { value: "services.manage", label: "Manage services" },
  { value: "forms.manage", label: "Manage forms" },
  { value: "wallet.view", label: "View wallet" },
  { value: "wallet.recharge", label: "Recharge wallet" },
  { value: "commission.view", label: "View commission" },
  { value: "commission.approve", label: "Approve commission" },
  { value: "commission.reverse", label: "Reverse commission" },
  { value: "payouts.approve", label: "Approve payouts" },
  { value: "upi.view", label: "View UPI payment manager" },
  { value: "upi.configure", label: "Configure UPI collection settings" },
  { value: "upi.create", label: "Create UPI collection orders" },
  { value: "upi.import", label: "Import bank statements" },
  { value: "upi.reconcile", label: "Run payment reconciliation" },
  { value: "upi.refund", label: "Refund verified UPI payments" },
  { value: "upi.audit", label: "View UPI audit logs" },
  { value: "blog.manage", label: "Manage blog" },
  { value: "blog.publish", label: "Publish blog posts" },
  { value: "tickets.manage", label: "Manage support tickets" },
  { value: "reports.view", label: "View reports" },
  { value: "settings.manage", label: "Manage settings" },
];

export function PermissionPicker({
  value,
  onChange,
  idPrefix = "perm",
}: {
  value: string[];
  onChange: (next: string[]) => void;
  idPrefix?: string;
}) {
  const toggle = (perm: string, checked: boolean) => {
    onChange(checked ? [...new Set([...value, perm])] : value.filter((p) => p !== perm));
  };

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium">Permissions</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {PERMISSION_OPTIONS.map((option) => {
          const id = `${idPrefix}-${option.value.replace(/\./g, "-")}`;
          return (
            <div key={option.value} className="flex items-center gap-2">
              <Checkbox
                id={id}
                checked={value.includes(option.value)}
                onCheckedChange={(checked) => toggle(option.value, checked === true)}
              />
              <Label htmlFor={id} className="font-normal">
                {option.label}
              </Label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
