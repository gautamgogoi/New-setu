"use client";

import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { api, qs, type Paginated } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Field,
  InlineError,
  PageHeader,
  Pager,
  RefreshButton,
  SearchInput,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  TableWrap,
  useResource,
} from "@/components/dashboard/shared";
import { PermissionPicker } from "@/components/dashboard/permissions";
import type { Employee, RelationshipManager, ServiceCategory } from "@/components/dashboard/types";

type Kind = "employees" | "rms";

type EmployeeForm = {
  name: string;
  email: string;
  mobile: string;
  department: string;
  designation: string;
  state: string;
  district: string;
  joining_date: string;
  salary: string;
  status: string;
  reporting_manager_id: string;
  permissions: string[];
};

type RmForm = {
  name: string;
  email: string;
  mobile: string;
  service_category_ids: string[];
  states: string[];
  districts: string[];
  workload_limit: string;
  status: string;
};

const EMPLOYEE_EMPTY: EmployeeForm = {
  name: "",
  email: "",
  mobile: "",
  department: "",
  designation: "",
  state: "",
  district: "",
  joining_date: "",
  salary: "",
  status: "active",
  reporting_manager_id: "",
  permissions: [],
};

const RM_EMPTY: RmForm = {
  name: "",
  email: "",
  mobile: "",
  service_category_ids: [],
  states: [],
  districts: [],
  workload_limit: "25",
  status: "active",
};

function TagInput({
  id,
  label,
  values,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = React.useState("");
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              const value = draft.trim();
              if (value && !values.includes(value)) onChange([...values, value]);
              setDraft("");
            }
          }}
          className="h-11 text-base"
        />
        <Button
          type="button"
          variant="outline"
          className="h-11"
          onClick={() => {
            const value = draft.trim();
            if (value && !values.includes(value)) onChange([...values, value]);
            setDraft("");
          }}
        >
          Add
        </Button>
      </div>
      {values.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {values.map((value) => (
            <li
              key={value}
              className="flex items-center gap-1 rounded-full border bg-brand-surface px-2 py-1 text-xs"
            >
              {value}
              <button
                type="button"
                aria-label={`Remove ${value}`}
                className="text-muted-foreground hover:text-destructive"
                onClick={() => onChange(values.filter((v) => v !== value))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function StaffManager({ kind }: { kind: Kind }) {
  const isEmployee = kind === "employees";
  const endpoint = isEmployee ? "/employees" : "/rms";
  const title = isEmployee ? "Employees" : "Relationship Managers";
  const description = isEmployee
    ? "Internal staff, roles and access permissions."
    : "Relationship managers, territory coverage and workload limits.";

  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("ALL");
  const [page, setPage] = React.useState(1);
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Employee | RelationshipManager | null>(null);
  const [employeeForm, setEmployeeForm] = React.useState<EmployeeForm>(EMPLOYEE_EMPTY);
  const [rmForm, setRmForm] = React.useState<RmForm>(RM_EMPTY);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState<Employee | RelationshipManager | null>(null);

  const list = useResource<Paginated<Employee | RelationshipManager>>(
    `${endpoint}${qs({ search: search.trim(), status: status === "ALL" ? "" : status.toLowerCase(), page })}`,
  );
  const categories = useResource<Paginated<ServiceCategory>>(
    isEmployee ? null : "/services/categories?per_page=100",
  );

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      setPage(1);
    });
  }, [search, status]);

  const openCreate = () => {
    setEditing(null);
    setEmployeeForm(EMPLOYEE_EMPTY);
    setRmForm(RM_EMPTY);
    setFormError(null);
    setFieldErrors({});
    setOpen(true);
  };

  const openEdit = (row: Employee | RelationshipManager) => {
    setEditing(row);
    setFormError(null);
    setFieldErrors({});
    if (isEmployee) {
      const emp = row as Employee;
      setEmployeeForm({
        name: emp.name ?? "",
        email: emp.email ?? "",
        mobile: emp.mobile ?? "",
        department: emp.department ?? "",
        designation: emp.designation ?? "",
        state: emp.state ?? "",
        district: emp.district ?? "",
        joining_date: emp.joining_date ? String(emp.joining_date).slice(0, 10) : "",
        salary: emp.salary != null ? String(emp.salary) : "",
        status: (emp.status ?? "active").toLowerCase(),
        reporting_manager_id: emp.reporting_manager_id ? String(emp.reporting_manager_id) : "",
        permissions: emp.permissions ?? [],
      });
    } else {
      const rm = row as RelationshipManager;
      setRmForm({
        name: rm.name ?? "",
        email: rm.email ?? "",
        mobile: rm.mobile ?? "",
        service_category_ids: (rm.service_category_ids ?? []).map(String),
        states: rm.states ?? [],
        districts: rm.districts ?? [],
        workload_limit: rm.workload_limit != null ? String(rm.workload_limit) : "25",
        status: (rm.status ?? "active").toLowerCase(),
      });
    }
    setOpen(true);
  };

  const submit = async () => {
    setSaving(true);
    setFormError(null);
    setFieldErrors({});
    try {
      if (isEmployee) {
        const body = {
          ...employeeForm,
          salary: employeeForm.salary ? Number(employeeForm.salary) : null,
          reporting_manager_id: employeeForm.reporting_manager_id
            ? Number(employeeForm.reporting_manager_id)
            : null,
          joining_date: employeeForm.joining_date || null,
        };
        if (editing) {
          await api(`/employees/${editing.id}`, { method: "PATCH", body });
          toast.success("Employee updated");
        } else {
          await api("/employees", { method: "POST", body });
          toast.success("Employee created");
        }
      } else {
        const body = {
          ...rmForm,
          service_category_ids: rmForm.service_category_ids.map(Number),
          workload_limit: rmForm.workload_limit ? Number(rmForm.workload_limit) : null,
        };
        if (editing) {
          await api(`/rms/${editing.id}`, { method: "PATCH", body });
          toast.success("Relationship manager updated");
        } else {
          await api("/rms", { method: "POST", body });
          toast.success("Relationship manager created");
        }
      }
      setOpen(false);
      await list.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save";
      setFormError(message);
      if (err && typeof err === "object" && "fieldErrors" in err) {
        const fe = (err as { fieldErrors?: Record<string, string[]> }).fieldErrors ?? {};
        const mapped: Record<string, string> = {};
        Object.entries(fe).forEach(([k, v]) => {
          if (v && v.length) mapped[k] = v[0];
        });
        setFieldErrors(mapped);
      }
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await api(`${endpoint}/${deleting.id}`, { method: "DELETE" });
      toast.success("Deleted successfully");
      setDeleting(null);
      await list.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete");
    } finally {
      setSaving(false);
    }
  };

  const rows = (list.data?.data ?? []).map((record) => {
    const raw = record as Employee & RelationshipManager & {
      user?: { name?: string; email?: string; mobile?: string | null };
    };
    const asStringArray = (value: unknown): string[] => {
      if (Array.isArray(value)) return value.map(String);
      if (typeof value === "string") {
        try {
          const parsed: unknown = JSON.parse(value);
          return Array.isArray(parsed) ? parsed.map(String) : [];
        } catch {
          return value.trim() ? [value] : [];
        }
      }
      return [];
    };
    return {
      ...record,
      name: raw.name ?? raw.user?.name ?? "",
      email: raw.email ?? raw.user?.email ?? "",
      mobile: raw.mobile ?? raw.user?.mobile ?? "",
      ...(isEmployee
        ? {}
        : {
            service_category_ids: asStringArray(raw.service_category_ids),
            states: asStringArray(raw.states),
            districts: asStringArray(raw.districts),
          }),
    } as Employee | RelationshipManager;
  });
  const meta = list.data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          <>
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden />
              {isEmployee ? "Add employee" : "Add manager"}
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${kind}-search`}>Search</Label>
              <SearchInput
                id={`${kind}-search`}
                value={search}
                onChange={setSearch}
                placeholder="Search by name or email…"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${kind}-status`}>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger id={`${kind}-status`} className="h-11 w-full">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

          {list.loading && rows.length === 0 ? (
            <TableSkeleton cols={6} />
          ) : rows.length === 0 ? (
            <EmptyState
              title={isEmployee ? "No employees yet" : "No relationship managers yet"}
              description="Add a record to get started."
            />
          ) : (
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Contact</TableHead>
                    {isEmployee ? (
                      <>
                        <TableHead>Department</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Joined</TableHead>
                      </>
                    ) : (
                      <>
                        <TableHead>Coverage</TableHead>
                        <TableHead>Workload</TableHead>
                        <TableHead>Categories</TableHead>
                      </>
                    )}
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => {
                    const emp = row as Employee;
                    const rm = row as RelationshipManager;
                    return (
                      <TableRow key={row.id}>
                        <TableCell className="font-medium">{emp.name ?? rm.name ?? "—"}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {emp.email ?? rm.email ?? "—"}
                        </TableCell>
                        {isEmployee ? (
                          <>
                            <TableCell className="text-sm">
                              {[emp.department, emp.designation].filter(Boolean).join(" · ") || "—"}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {[emp.state, emp.district].filter(Boolean).join(", ") || "—"}
                            </TableCell>
                            <TableCell className="text-sm">{formatDate(emp.joining_date)}</TableCell>
                          </>
                        ) : (
                          <>
                            <TableCell className="text-sm text-muted-foreground">
                              {(rm.states ?? []).join(", ") || "—"}
                            </TableCell>
                            <TableCell className="text-sm">
                              {rm.workload_count ?? 0}/{rm.workload_limit ?? "—"}
                            </TableCell>
                            <TableCell className="text-sm">
                              {(rm.service_category_ids ?? []).length} categor
                              {(rm.service_category_ids ?? []).length === 1 ? "y" : "ies"}
                            </TableCell>
                          </>
                        )}
                        <TableCell>
                          <StatusBadge status={emp.status ?? rm.status} />
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEdit(row)}
                              aria-label={`Edit ${emp.name ?? rm.name ?? "record"}`}
                            >
                              <Pencil className="size-4" aria-hidden />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => setDeleting(row)}
                              aria-label={`Delete ${emp.name ?? rm.name ?? "record"}`}
                            >
                              <Trash2 className="size-4" aria-hidden />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableWrap>
          )}

          <Pager
            currentPage={meta?.current_page ?? 1}
            lastPage={meta?.last_page ?? 1}
            total={meta?.total ?? 0}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit" : "Add"} {isEmployee ? "employee" : "relationship manager"}
            </DialogTitle>
            <DialogDescription>
              {isEmployee
                ? "Employee details and access permissions."
                : "Territory coverage, service categories and workload."}
            </DialogDescription>
          </DialogHeader>

          {formError ? <InlineError message={formError} /> : null}

          <form
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {isEmployee ? (
              <>
                <Field label="Full name" htmlFor="emp-name" required error={fieldErrors.name}>
                  <Input
                    id="emp-name"
                    value={employeeForm.name}
                    onChange={(e) => setEmployeeForm((f) => ({ ...f, name: e.target.value }))}
                    className="h-11 text-base"
                    required
                  />
                </Field>
                <Field label="Email" htmlFor="emp-email" required error={fieldErrors.email}>
                  <Input
                    id="emp-email"
                    type="email"
                    value={employeeForm.email}
                    onChange={(e) => setEmployeeForm((f) => ({ ...f, email: e.target.value }))}
                    className="h-11 text-base"
                    required
                  />
                </Field>
                <Field label="Mobile" htmlFor="emp-mobile" error={fieldErrors.mobile}>
                  <Input
                    id="emp-mobile"
                    inputMode="tel"
                    value={employeeForm.mobile}
                    onChange={(e) => setEmployeeForm((f) => ({ ...f, mobile: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>
                <Field label="Department" htmlFor="emp-dept" error={fieldErrors.department}>
                  <Input
                    id="emp-dept"
                    value={employeeForm.department}
                    onChange={(e) => setEmployeeForm((f) => ({ ...f, department: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>
                <Field label="Designation" htmlFor="emp-desig" error={fieldErrors.designation}>
                  <Input
                    id="emp-desig"
                    value={employeeForm.designation}
                    onChange={(e) => setEmployeeForm((f) => ({ ...f, designation: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>
                <Field label="State" htmlFor="emp-state" error={fieldErrors.state}>
                  <Input
                    id="emp-state"
                    value={employeeForm.state}
                    onChange={(e) => setEmployeeForm((f) => ({ ...f, state: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>
                <Field label="District" htmlFor="emp-district" error={fieldErrors.district}>
                  <Input
                    id="emp-district"
                    value={employeeForm.district}
                    onChange={(e) => setEmployeeForm((f) => ({ ...f, district: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>
                <Field label="Joining date" htmlFor="emp-joined" error={fieldErrors.joining_date}>
                  <Input
                    id="emp-joined"
                    type="date"
                    value={employeeForm.joining_date}
                    onChange={(e) => setEmployeeForm((f) => ({ ...f, joining_date: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>
                <Field label="Salary (INR)" htmlFor="emp-salary" error={fieldErrors.salary}>
                  <Input
                    id="emp-salary"
                    inputMode="numeric"
                    value={employeeForm.salary}
                    onChange={(e) => setEmployeeForm((f) => ({ ...f, salary: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>
                <Field label="Status" htmlFor="emp-status" error={fieldErrors.status}>
                  <Select
                    value={employeeForm.status}
                    onValueChange={(v) => setEmployeeForm((f) => ({ ...f, status: v }))}
                  >
                    <SelectTrigger id="emp-status" className="h-11 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field
                  label="Reporting manager ID"
                  htmlFor="emp-manager"
                  error={fieldErrors.reporting_manager_id}
                  className="sm:col-span-2"
                >
                  <Input
                    id="emp-manager"
                    inputMode="numeric"
                    value={employeeForm.reporting_manager_id}
                    onChange={(e) =>
                      setEmployeeForm((f) => ({ ...f, reporting_manager_id: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>
                <div className="sm:col-span-2">
                  <PermissionPicker
                    idPrefix="emp"
                    value={employeeForm.permissions}
                    onChange={(permissions) => setEmployeeForm((f) => ({ ...f, permissions }))}
                  />
                </div>
              </>
            ) : (
              <>
                <Field label="Full name" htmlFor="rm-name" required error={fieldErrors.name}>
                  <Input
                    id="rm-name"
                    value={rmForm.name}
                    onChange={(e) => setRmForm((f) => ({ ...f, name: e.target.value }))}
                    className="h-11 text-base"
                    required
                  />
                </Field>
                <Field label="Email" htmlFor="rm-email" required error={fieldErrors.email}>
                  <Input
                    id="rm-email"
                    type="email"
                    value={rmForm.email}
                    onChange={(e) => setRmForm((f) => ({ ...f, email: e.target.value }))}
                    className="h-11 text-base"
                    required
                  />
                </Field>
                <Field label="Mobile" htmlFor="rm-mobile" error={fieldErrors.mobile}>
                  <Input
                    id="rm-mobile"
                    inputMode="tel"
                    value={rmForm.mobile}
                    onChange={(e) => setRmForm((f) => ({ ...f, mobile: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>
                <Field label="Workload limit" htmlFor="rm-limit" error={fieldErrors.workload_limit}>
                  <Input
                    id="rm-limit"
                    inputMode="numeric"
                    value={rmForm.workload_limit}
                    onChange={(e) => setRmForm((f) => ({ ...f, workload_limit: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>
                <Field label="Status" htmlFor="rm-status" error={fieldErrors.status}>
                  <Select value={rmForm.status} onValueChange={(v) => setRmForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger id="rm-status" className="h-11 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <div className="flex flex-col gap-2">
                  <Label>Service categories</Label>
                  <div className="grid grid-cols-1 gap-2 rounded-lg border p-3 sm:grid-cols-2">
                    {(categories.data?.data ?? []).length === 0 ? (
                      <p className="text-sm text-muted-foreground">No categories available.</p>
                    ) : (
                      categories.data?.data.map((cat) => {
                        const id = `rm-cat-${cat.id}`;
                        const checked = rmForm.service_category_ids.includes(String(cat.id));
                        return (
                          <div key={cat.id} className="flex items-center gap-2">
                            <input
                              id={id}
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setRmForm((f) => ({
                                  ...f,
                                  service_category_ids: e.target.checked
                                    ? [...f.service_category_ids, String(cat.id)]
                                    : f.service_category_ids.filter((v) => v !== String(cat.id)),
                                }))
                              }
                              className="size-4"
                            />
                            <Label htmlFor={id} className="font-normal">
                              {cat.name ?? `Category ${cat.id}`}
                            </Label>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
                <TagInput
                  id="rm-states"
                  label="States"
                  values={rmForm.states}
                  onChange={(states) => setRmForm((f) => ({ ...f, states }))}
                  placeholder="e.g. Maharashtra"
                />
                <TagInput
                  id="rm-districts"
                  label="Districts"
                  values={rmForm.districts}
                  onChange={(districts) => setRmForm((f) => ({ ...f, districts }))}
                  placeholder="e.g. Pune"
                />
              </>
            )}

            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : editing ? "Save changes" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete record"
        description={
          deleting
            ? `You are about to delete “${deleting.name ?? "this record"}”. This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        pending={saving}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
