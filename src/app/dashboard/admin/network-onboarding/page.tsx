"use client";

import * as React from "react";
import {
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { api, apiDownload, qs, type Paginated } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  EmptyState,
  ErrorBanner,
  Field,
  InlineError,
  PageHeader,
  Pager,
  RefreshButton,
  SectionCard,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  TableWrap,
  useAction,
  useResource,
} from "@/components/dashboard/shared";

type OnboardingApplication = {
  id: number;
  reference_no: string;
  applicant_type: string;
  master_distributor_id: number;
  master_distributor: { id: number; name: string; code: string | null } | null;
  name: string;
  business_name: string | null;
  owner_name: string | null;
  mobile: string;
  email: string | null;
  state: string | null;
  district: string | null;
  pincode: string | null;
  address: string | null;
  business_type: string | null;
  pan_number: string | null;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_ifsc: string | null;
  kyc_status: string | null;
  status: string | null;
  approval_status: string | null;
  rejection_reason: string | null;
  documents_count: number;
  submitted_at: string | null;
  approved_at: string | null;
};

type OnboardingDocument = {
  id: number;
  doc_type: string;
  original_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  status: string | null;
  remarks: string | null;
  verified_at: string | null;
  uploaded_at: string | null;
};

type DetailPayload = {
  application: OnboardingApplication;
  documents: OnboardingDocument[];
};

type MasterDistributorRow = {
  id: number;
  business_name: string | null;
  name: string | null;
  master_distributor_code: string | null;
};

const STATUS_OPTIONS = ["pending", "approved", "rejected"];
const APPLICANT_OPTIONS = [
  { value: "distributor", label: "Distributor" },
  { value: "retail_partner", label: "Retail Partner" },
];

export default function AdminNetworkOnboardingPage() {
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("ALL");
  const [applicantType, setApplicantType] = React.useState("ALL");
  const [masterId, setMasterId] = React.useState("ALL");
  const [page, setPage] = React.useState(1);
  const [detailId, setDetailId] = React.useState<number | null>(null);
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [reasonError, setReasonError] = React.useState<string | null>(null);
  const [approveOpen, setApproveOpen] = React.useState(false);
  const [result, setResult] = React.useState<{
    type: string;
    id: number;
    code: string | null;
    login: { email: string; uid: string; temporary_password?: string | null } | null;
  } | null>(null);
  const { pending, run } = useAction();

  const path = `/network/master-distributor-onboarding${qs({
    search: search.trim(),
    approval_status: status === "ALL" ? "" : status,
    applicant_type: applicantType === "ALL" ? "" : applicantType,
    master_distributor_id: masterId === "ALL" ? "" : masterId,
    page,
  })}`;

  const list = useResource<Paginated<OnboardingApplication>>(path);
  const detail = useResource<{ data: DetailPayload }>(detailId ? `/network/master-distributor-onboarding/${detailId}` : null);
  const masters = useResource<Paginated<MasterDistributorRow>>("/network/master-distributors");

  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  const reloadAll = React.useCallback(async () => {
    await Promise.all([list.reload(), detail.reload()]);
  }, [list, detail]);

  const approve = React.useCallback(async () => {
    if (!detailId) return;
    const payload = await run(() =>
      api<{ data: { account: typeof result } }>(`/network/master-distributor-onboarding/${detailId}/approve`, {
        method: "POST",
      }),
    );
    if (payload) {
      setResult(payload.data.account);
      setApproveOpen(false);
      await reloadAll();
    }
  }, [detailId, run, reloadAll]);

  const reject = React.useCallback(async () => {
    if (!detailId) return;
    if (reason.trim().length < 5) {
      setReasonError("Please give a reason of at least 5 characters.");
      return;
    }
    setReasonError(null);
    const ok = await run(() =>
      api(`/network/master-distributor-onboarding/${detailId}/reject`, {
        method: "POST",
        body: { reason: reason.trim() },
      }),
    );
    if (ok !== undefined) {
      setRejectOpen(false);
      setReason("");
      await reloadAll();
    }
  }, [detailId, reason, run, reloadAll]);

  const reviewDocuments = React.useCallback(
    async (documentStatus: "pending" | "verified" | "rejected") => {
      if (!detailId) return;
      const done = await run(() =>
        api(`/network/master-distributor-onboarding/${detailId}/documents`, {
          method: "POST",
          body: { status: documentStatus },
        }),
      );
      if (done !== undefined) {
        await reloadAll();
      }
    },
    [detailId, run, reloadAll],
  );

  const download = React.useCallback(
    async (documentId: number, name: string | null) => {
      if (!detailId) return;
      try {
        await apiDownload(
          `/network/master-distributor-onboarding/${detailId}/documents/${documentId}`,
          name ?? `document-${documentId}`,
        );
      } catch {
        toast.error("The document could not be downloaded.");
      }
    },
    [detailId],
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Network Onboarding"
        description="Review the Distributor and Retail Partner applications a Master Distributor raised. An account is created only when you approve it."
        actions={<RefreshButton onClick={() => void reloadAll()} pending={list.loading} />}
      />

      {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

      <SectionCard
        title="Applications"
        description="Newest applications first. Approving creates the account and activates its login."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-[150px]" aria-label="Approval status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All statuses</SelectItem>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option.charAt(0).toUpperCase() + option.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={applicantType}
              onValueChange={(value) => {
                setApplicantType(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-[170px]" aria-label="Applicant type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All applicant types</SelectItem>
                {APPLICANT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={masterId}
              onValueChange={(value) => {
                setMasterId(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-[190px]" aria-label="Master Distributor">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Master Distributors</SelectItem>
                {(masters.data?.data ?? []).map((row) => (
                  <SelectItem key={row.id} value={String(row.id)}>
                    {row.business_name ?? row.name ?? `MD ${row.id}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Reference, name or mobile"
                className="h-9 w-[220px] pl-9"
                aria-label="Search applications"
              />
            </div>
          </div>
        }
      >
        <TableWrap>
          {list.loading && !list.data ? (
            <TableSkeleton rows={5} cols={6} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No applications"
              description="Applications raised by Master Distributors will appear here for approval."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Applicant</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Master Distributor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.reference_no}</TableCell>
                    <TableCell>
                      <div className="font-medium">{row.business_name ?? row.name}</div>
                      <div className="text-xs text-muted-foreground">{row.mobile}</div>
                    </TableCell>
                    <TableCell>
                      {row.applicant_type === "retail_partner" ? "Retail Partner" : "Distributor"}
                    </TableCell>
                    <TableCell>{row.master_distributor?.name ?? "—"}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.approval_status} label={row.approval_status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => setDetailId(row.id)}>
                        <Eye className="size-4" aria-hidden />
                        Review
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableWrap>

        {meta ? (
          <div className="mt-4">
            <Pager
              currentPage={meta.current_page}
              lastPage={meta.last_page}
              total={meta.total}
              onPageChange={setPage}
            />
          </div>
        ) : null}
      </SectionCard>

      <Sheet open={detailId !== null} onOpenChange={(open) => !open && setDetailId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Application review</SheetTitle>
          </SheetHeader>

          {detail.loading && !detail.data ? (
            <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
              <RefreshCw className="size-4 animate-spin" aria-hidden />
              Loading…
            </div>
          ) : detail.data?.data ? (
            <div className="mt-6 flex flex-col gap-6">
              <SectionCard title="Applicant">
                <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Reference</dt>
                    <dd className="font-medium">{detail.data.data.application.reference_no}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Applicant type</dt>
                    <dd>
                      {detail.data.data.application.applicant_type === "retail_partner"
                        ? "Retail Partner"
                        : "Distributor"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Business</dt>
                    <dd>{detail.data.data.application.business_name ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Owner</dt>
                    <dd>{detail.data.data.application.owner_name ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Mobile</dt>
                    <dd>{detail.data.data.application.mobile}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Email</dt>
                    <dd>{detail.data.data.application.email ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">PAN</dt>
                    <dd>{detail.data.data.application.pan_number ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Bank</dt>
                    <dd>
                      {detail.data.data.application.bank_name ?? "—"}{" "}
                      {detail.data.data.application.bank_ifsc ?? ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Account</dt>
                    <dd>{detail.data.data.application.bank_account_number ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Location</dt>
                    <dd>
                      {detail.data.data.application.district ?? "—"},{" "}
                      {detail.data.data.application.state ?? ""} {detail.data.data.application.pincode ?? ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Submitted</dt>
                    <dd>
                      {detail.data.data.application.submitted_at
                        ? formatDate(detail.data.data.application.submitted_at)
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Status</dt>
                    <dd>
                      <StatusBadge
                        status={detail.data.data.application.approval_status}
                        label={detail.data.data.application.approval_status}
                      />
                    </dd>
                  </div>
                </dl>

                {detail.data.data.application.rejection_reason ? (
                  <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                    Rejected: {detail.data.data.application.rejection_reason}
                  </div>
                ) : null}
              </SectionCard>

              <SectionCard
                title="KYC documents"
                description="Documents are stored privately and are streamed through the API."
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pending}
                      onClick={() => void reviewDocuments("verified")}
                    >
                      <CheckCircle2 className="size-4" aria-hidden />
                      Mark verified
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pending}
                      onClick={() => void reviewDocuments("rejected")}
                    >
                      <XCircle className="size-4" aria-hidden />
                      Mark rejected
                    </Button>
                  </div>
                }
              >
                {detail.data.data.documents.length === 0 ? (
                  <EmptyState title="No documents" description="This application has no KYC document attached." />
                ) : (
                  <ul className="flex flex-col gap-3">
                    {detail.data.data.documents.map((document) => (
                      <li
                        key={document.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <FileCheck2 className="size-4 text-muted-foreground" aria-hidden />
                            <span className="font-medium">{document.doc_type}</span>
                            <StatusBadge status={document.status} label={document.status} />
                          </div>
                          <p className="mt-1 truncate text-xs text-muted-foreground">
                            {document.original_name ?? "document"}
                            {document.size_bytes ? ` · ${Math.round(document.size_bytes / 1024)} KB` : ""}
                          </p>
                          {document.remarks ? (
                            <p className="mt-1 text-xs text-muted-foreground">{document.remarks}</p>
                          ) : null}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void download(document.id, document.original_name)}
                        >
                          <Download className="size-4" aria-hidden />
                          Download
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCard>

              {detail.data.data.application.approval_status === "pending" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button disabled={pending} onClick={() => setApproveOpen(true)}>
                    <CheckCircle2 className="size-4" aria-hidden />
                    Approve and create account
                  </Button>
                  <Button variant="destructive" disabled={pending} onClick={() => setRejectOpen(true)}>
                    <XCircle className="size-4" aria-hidden />
                    Reject application
                  </Button>
                </div>
              ) : null}
            </div>
          ) : detail.error ? (
            <div className="mt-6">
              <ErrorBanner message={detail.error} onRetry={() => void detail.reload()} />
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject application</DialogTitle>
            <DialogDescription>
              The Master Distributor will read this reason. No account is created.
            </DialogDescription>
          </DialogHeader>
          <Field label="Reason" htmlFor="reject-reason" required error={reasonError ?? undefined}>
            <Textarea
              id="reject-reason"
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setReasonError(null);
              }}
              rows={4}
              placeholder="Explain why the application cannot be approved"
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void reject()} disabled={pending}>
              {pending ? "Working…" : "Reject application"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={approveOpen} onOpenChange={setApproveOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Approve application</DialogTitle>
            <DialogDescription>
              This creates the account with its own code and activates its login immediately.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={() => void approve()} disabled={pending}>
              {pending ? "Working…" : "Approve and create account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={result !== null} onOpenChange={(open) => !open && setResult(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Account created</DialogTitle>
            <DialogDescription>
              Share these credentials with the applicant. The temporary password is shown only once.
            </DialogDescription>
          </DialogHeader>
          {result ? (
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Account type</dt>
                <dd className="font-medium">{result.type}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Code</dt>
                <dd className="font-medium">{result.code ?? "—"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="font-medium">{result.login?.email ?? "—"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">UID</dt>
                <dd className="font-medium">{result.login?.uid ?? "—"}</dd>
              </div>
              {result.login?.temporary_password ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Temporary password</dt>
                  <dd className="font-mono font-medium">{result.login.temporary_password}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}
          <DialogFooter>
            <Button onClick={() => setResult(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
