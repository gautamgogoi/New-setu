"use client";

import * as React from "react";
import { FileUp } from "lucide-react";
import { toast } from "sonner";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import type {
  MdOnboardingApplication,
  MdOnboardingDocument,
} from "@/components/dashboard/master-distributor-types";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  RefreshButton,
  SearchInput,
  SectionCard,
  StatCard,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  TableWrap,
  errorMessage,
} from "@/components/dashboard/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTime } from "@/lib/format";

export default function MasterDistributorOnboardingPage() {
  const [search, setSearch] = React.useState("");
  const [applicantType, setApplicantType] = React.useState("");
  const [status, setStatus] = React.useState("");

  const [rows, setRows] = React.useState<MdOnboardingApplication[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [selected, setSelected] = React.useState<MdOnboardingApplication | null>(null);
  const [documents, setDocuments] = React.useState<MdOnboardingDocument[]>([]);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [docType, setDocType] = React.useState("");
  const [docFile, setDocFile] = React.useState<File | null>(null);
  const [uploading, setUploading] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await masterDistributor.onboarding({
        search,
        applicant_type: applicantType,
        status,
      });
      setRows(data);
    } catch (err) {
      setError(errorMessage(err, "Could not load onboarding applications."));
    } finally {
      setLoading(false);
    }
  }, [search, applicantType, status]);

  React.useEffect(() => {
    const timer = setTimeout(() => void load(), search ? 350 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  const openDetail = async (id: number) => {
    setDetailLoading(true);
    try {
      const result = await masterDistributor.onboardingShow(id);
      setSelected(result.application);
      setDocuments(result.documents);
    } catch (err) {
      toast.error(errorMessage(err, "Could not load the application."));
    } finally {
      setDetailLoading(false);
    }
  };

  const upload = async () => {
    if (!selected || !docFile || !docType) {
      toast.error("Choose a document type and a file first.");
      return;
    }
    setUploading(true);
    try {
      const payload = new FormData();
      payload.append("doc_type", docType);
      payload.append("file", docFile);
      const created = await masterDistributor.uploadOnboardingDocument(selected.id, payload);
      setDocuments((current) => [...current, created]);
      setDocFile(null);
      setDocType("");
      toast.success("Document uploaded.");
    } catch (err) {
      toast.error(errorMessage(err, "Could not upload the document."));
    } finally {
      setUploading(false);
    }
  };

  const counts = React.useMemo(() => {
    const list = rows ?? [];
    return {
      total: list.length,
      pending: list.filter((row) => (row.approval_status ?? "").toLowerCase() === "pending").length,
      approved: list.filter((row) => (row.approval_status ?? "").toLowerCase() === "approved").length,
      rejected: list.filter((row) => (row.approval_status ?? "").toLowerCase() === "rejected").length,
    };
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Onboarding Applications"
        description="Distributors and direct retail partners submitted under your account."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Applications" value={counts.total} />
        <StatCard label="Pending approval" value={counts.pending} />
        <StatCard label="Approved" value={counts.approved} />
        <StatCard label="Rejected" value={counts.rejected} />
      </div>

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <SectionCard
        title="Applications"
        description="Select an application to view its KYC documents."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by applicant type"
              value={applicantType}
              onChange={(event) => setApplicantType(event.target.value)}
              className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">All types</option>
              <option value="distributor">Distributor</option>
              <option value="direct_partner">Direct retail partner</option>
            </select>
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="submitted">Submitted</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search applications…"
              id="md-onboarding-search"
            />
          </div>
        }
      >
        {loading && !rows ? (
          <TableSkeleton rows={6} cols={6} />
        ) : (rows?.length ?? 0) === 0 ? (
          <EmptyState
            title="No onboarding applications"
            description="Submit a distributor or direct retail partner to get started."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Applicant</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Documents</TableHead>
                  <TableHead>Approval</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows?.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">{row.reference_no}</TableCell>
                    <TableCell className="font-medium">
                      {row.business_name ?? row.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-sm">
                      {row.applicant_type === "direct_partner"
                        ? "Direct retail partner"
                        : "Distributor"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {[row.state, row.district].filter(Boolean).join(", ") || "—"}
                    </TableCell>
                    <TableCell>{row.documents_count}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.approval_status ?? row.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDateTime(row.submitted_at)}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={detailLoading}
                        onClick={() => void openDetail(row.id)}
                      >
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      {selected ? (
        <SectionCard
          title={`Application ${selected.reference_no}`}
          description="Applicant details and the KYC documents stored for this application."
        >
          <div className="space-y-4">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Contact</dt>
                <dd className="text-sm">{selected.name ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Business</dt>
                <dd className="text-sm">{selected.business_name ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Mobile</dt>
                <dd className="text-sm">{selected.mobile ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Email</dt>
                <dd className="text-sm">{selected.email ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">PAN</dt>
                <dd className="text-sm">{selected.pan_number ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Bank</dt>
                <dd className="text-sm">
                  {selected.bank_name ?? "—"}
                  {selected.bank_ifsc ? (
                    <span className="block text-xs text-muted-foreground">
                      {selected.bank_ifsc}
                    </span>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">KYC status</dt>
                <dd className="text-sm">
                  <StatusBadge status={selected.kyc_status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Approval</dt>
                <dd className="text-sm">
                  <StatusBadge status={selected.approval_status ?? selected.status} />
                </dd>
              </div>
            </dl>

            {selected.rejection_reason ? (
              <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                Rejection reason: {selected.rejection_reason}
              </p>
            ) : null}

            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Documents</h3>
              {documents.length === 0 ? (
                <p className="text-sm text-muted-foreground">No documents uploaded yet.</p>
              ) : (
                <TableWrap>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead>File</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Uploaded</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {documents.map((doc) => (
                        <TableRow key={doc.id}>
                          <TableCell className="text-sm">{doc.doc_type}</TableCell>
                          <TableCell className="text-sm">{doc.original_name ?? "—"}</TableCell>
                          <TableCell>
                            <StatusBadge status={doc.status} />
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDateTime(doc.uploaded_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableWrap>
              )}
            </div>

            <div className="grid grid-cols-1 items-end gap-3 rounded-lg border p-4 sm:grid-cols-[180px_1fr_auto]">
              <div className="space-y-2">
                <Label htmlFor="md-doc-type">Document type</Label>
                <Input
                  id="md-doc-type"
                  value={docType}
                  onChange={(event) => setDocType(event.target.value)}
                  placeholder="e.g. PAN card"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="md-doc-file">File</Label>
                <Input
                  id="md-doc-file"
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  onChange={(event) => setDocFile(event.target.files?.[0] ?? null)}
                />
              </div>
              <Button variant="outline" onClick={() => void upload()} disabled={uploading}>
                <FileUp className="size-4" aria-hidden />
                {uploading ? "Uploading…" : "Upload"}
              </Button>
            </div>
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
}
