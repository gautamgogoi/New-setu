"use client";

import * as React from "react";
import { Download, FileStack, Upload } from "lucide-react";
import { toast } from "sonner";

import { apiDownload } from "@/lib/api";
import { partnerPortal } from "@/components/dashboard/partner-api";
import type { PartnerDocument } from "@/components/dashboard/partner-types";
import { formatDateTime } from "@/lib/format";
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
import {
  EmptyState,
  ErrorBanner,
  Field,
  InlineError,
  PageHeader,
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
  useResource,
} from "@/components/dashboard/shared";

type DocumentType = { doc_type: string; label: string };

function humanise(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatSize(bytes?: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function PartnerDocumentsPage() {
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [docType, setDocType] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);

  const documents = useResource<{ data: PartnerDocument[] }>("/partner/portal/documents");
  const types = useResource<{ data: DocumentType[] }>("/partner/portal/document-types");

  const rows = documents.data?.data ?? [];
  const options = types.data?.data ?? [];

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (!docType && options.length > 0) {
        setDocType(options[0].doc_type);
      }
    });
  }, [options, docType]);

  const upload = async () => {
    if (!file || !docType) return;

    setUploading(true);
    setUploadError(null);

    const formData = new FormData();
    formData.append("doc_type", docType);
    formData.append("file", file);

    try {
      await partnerPortal.uploadDocument(formData);
      toast.success("Document uploaded. It is now waiting for verification.");
      setUploadOpen(false);
      setFile(null);
      await documents.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not upload the document.";
      setUploadError(message);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  };

  const download = async (document: PartnerDocument) => {
    try {
      await apiDownload(
        `/partner/portal/documents/${document.id}/download`,
        document.original_name ?? `document-${document.id}`,
      );
      toast.success("Download started");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not download the document");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Document Centre"
        description="The KYC and bank documents you have uploaded for your centre."
        actions={
          <>
            <RefreshButton onClick={() => void documents.reload()} pending={documents.loading} />
            <Button
              onClick={() => {
                setUploadError(null);
                setFile(null);
                setUploadOpen(true);
              }}
            >
              <Upload className="size-4" aria-hidden />
              Upload document
            </Button>
          </>
        }
      />

      {documents.error ? (
        <ErrorBanner message={documents.error} onRetry={() => void documents.reload()} />
      ) : null}
      {types.error ? (
        <ErrorBanner message={types.error} onRetry={() => void types.reload()} />
      ) : null}

      <SectionCard
        title="Uploaded documents"
        description="Uploading a new document puts your KYC check back into review."
      >
        {documents.loading && !documents.data ? (
          <TableSkeleton rows={4} cols={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No documents uploaded yet"
            description="Upload your PAN, Aadhaar, address proof and bank statement so your centre can be verified."
            action={
              <Button
                onClick={() => {
                  setUploadError(null);
                  setFile(null);
                  setUploadOpen(true);
                }}
              >
                <Upload className="size-4" aria-hidden />
                Upload document
              </Button>
            }
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>File</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((document) => (
                  <TableRow key={document.id}>
                    <TableCell className="font-medium">
                      {humanise(document.doc_type ?? "Document")}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {document.original_name ?? "—"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatSize(document.size_bytes)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={document.status ?? undefined} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDateTime(document.created_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void download(document)}
                          aria-label={`Download ${document.original_name ?? "document"}`}
                        >
                          <Download className="size-4" aria-hidden />
                          Download
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload a document</DialogTitle>
            <DialogDescription>
              PDF, JPG or PNG up to 5 MB. Only the admin team can open your documents.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <Field label="Document type" htmlFor="doc-type" required>
              <Select value={docType} onValueChange={setDocType}>
                <SelectTrigger id="doc-type" className="h-11 w-full">
                  <SelectValue placeholder="Select a document type" />
                </SelectTrigger>
                <SelectContent>
                  {options.map((option) => (
                    <SelectItem key={option.doc_type} value={option.doc_type} className="min-h-11">
                      {option.label ?? humanise(option.doc_type)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field label="File" htmlFor="doc-file" required>
              <Input
                id="doc-file"
                type="file"
                accept=".jpg,.jpeg,.png,.pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="h-11 pt-2 text-base file:mr-3 file:rounded file:border-0 file:bg-transparent file:text-sm"
              />
            </Field>

            {uploadError ? <InlineError message={uploadError} /> : null}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadOpen(false)} disabled={uploading}>
              Cancel
            </Button>
            <Button onClick={() => void upload()} disabled={uploading || !file || !docType}>
              <Upload className="size-4" aria-hidden />
              {uploading ? "Uploading…" : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card>
        <CardContent className="flex items-start gap-3 p-4 text-sm text-muted-foreground">
          <FileStack className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            A document only becomes usable once the admin team has verified it. Uploading a
            replacement sends your centre back into KYC review.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
