"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Ban,
  Copy,
  Download,
  FileText,
  Headset,
  Link2,
  MoreVertical,
  Pencil,
  Receipt,
  RotateCcw,
  Search,
  Upload,
  Wallet,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  cancelPartnerApplication,
  createPartnerApplicationTicket,
  downloadPartnerApplicationReceipt,
  downloadPartnerApplicationSummary,
  uploadPartnerApplicationDocument,
} from "@/components/dashboard/partner-api";
import type {
  PartnerApplication,
  PartnerApplicationAction,
} from "@/components/dashboard/partner-types";
import { ConfirmDialog, errorMessage } from "@/components/dashboard/shared";

/**
 * The partner facing application actions.
 *
 * The list of actions is decided by the backend, which reads the admin
 * managed action matrix, the service type capabilities and the state of the
 * record. This component only renders what it is handed and wires each button
 * to the matching Laravel endpoint — a button that is shown always works.
 */

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  view_details: Search,
  track_application: RotateCcw,
  upload_documents: Upload,
  edit_application: Pencil,
  continue_application: FileText,
  confirm_payment: Wallet,
  download_receipt: Receipt,
  download_summary: Download,
  copy_application_id: Copy,
  contact_support: Headset,
  cancel_application: Ban,
  copy_referral_link: Link2,
  track_referral: Search,
};

/** The action that opens the full detail page. */
const DETAIL_ACTION = "view_details";

function actionIcon(key: string) {
  return ICONS[key] ?? MoreVertical;
}

/** Where the partner goes to continue a draft. */
function actionHref(action: PartnerApplicationAction, application: PartnerApplication) {
  if (action.key === "continue_application") {
    return `/dashboard/partner/new-application?draft=${application.id}`;
  }

  return `/dashboard/partner/applications/${application.id}`;
}

/**
 * Copies text to the clipboard, with a fallback for browsers that block the
 * async clipboard API.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy path below.
  }

  try {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    return copied;
  } catch {
    return false;
  }
}

/**
 * The three-dot menu with every permitted secondary action.
 */
export function ApplicationActionMenu({
  application,
  actions,
  onDone,
  align = "end",
}: {
  application: PartnerApplication;
  actions: PartnerApplicationAction[];
  onDone?: () => void;
  align?: "start" | "end";
}) {
  const [confirmCancel, setConfirmCancel] = React.useState(false);
  const [supportOpen, setSupportOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const menuActions = actions.filter((action) => action.placement === "menu");

  const [subject, setSubject] = React.useState("");
  const [description, setDescription] = React.useState("");

  const closeSupport = () => {
    setSupportOpen(false);
    setSubject("");
    setDescription("");
  };

  const run = async (action: PartnerApplicationAction) => {
    switch (action.key) {
      case "copy_application_id": {
        const copied = await copyToClipboard(application.application_code);
        if (copied) {
          toast.success("Application ID copied.");
        } else {
          toast.error("Could not copy the application ID.");
        }
        return;
      }

      case "download_summary": {
        setPending(true);
        try {
          await downloadPartnerApplicationSummary(application.id, application.application_code);
          toast.success("Application summary downloaded.");
        } catch (err) {
          toast.error(errorMessage(err, "The summary could not be downloaded."));
        } finally {
          setPending(false);
        }
        return;
      }

      case "download_receipt": {
        setPending(true);
        try {
          await downloadPartnerApplicationReceipt(application.id, application.application_code);
          toast.success("Receipt downloaded.");
        } catch (err) {
          toast.error(errorMessage(err, "The receipt could not be downloaded."));
        } finally {
          setPending(false);
        }
        return;
      }

      case "contact_support": {
        setSupportOpen(true);
        return;
      }

      case "cancel_application": {
        setConfirmCancel(true);
        return;
      }

      default:
        return;
    }
  };

  const submitCancel = async () => {
    setPending(true);
    try {
      await cancelPartnerApplication(application.id, "Cancelled by the partner from My Applications.");
      toast.success("Application cancelled.");
      setConfirmCancel(false);
      onDone?.();
    } catch (err) {
      toast.error(errorMessage(err, "The application could not be cancelled."));
    } finally {
      setPending(false);
    }
  };

  const submitSupport = async () => {
    setPending(true);
    try {
      await createPartnerApplicationTicket(application.id, {
        subject: subject.trim() || `Support request for ${application.application_code}`,
        description:
          description.trim() ||
          `I need help with application ${application.application_code}.`,
        category: "application",
      });
      toast.success("Support ticket raised.");
      closeSupport();
      onDone?.();
    } catch (err) {
      toast.error(errorMessage(err, "The support ticket could not be raised."));
    } finally {
      setPending(false);
    }
  };

  if (menuActions.length === 0) {
    return null;
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            aria-label={`More actions for ${application.application_code}`}
            className="size-10 shrink-0"
          >
            <MoreVertical className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={align} className="w-60">
          {menuActions.map((action) => {
            const Icon = actionIcon(action.key);

            return (
              <DropdownMenuItem
                key={action.key}
                variant={action.key === "cancel_application" ? "destructive" : "default"}
                disabled={pending}
                onSelect={(event) => {
                  event.preventDefault();
                  void run(action);
                }}
              >
                <Icon className="size-4" aria-hidden />
                {action.label}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this application?"
        description={`Application ${application.application_code} will be cancelled and cannot be reopened. Raise a new application if the customer still needs the service.`}
        confirmLabel="Cancel application"
        pending={pending}
        onConfirm={submitCancel}
      />

      <Dialog open={supportOpen} onOpenChange={(open) => (open ? setSupportOpen(true) : closeSupport())}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Contact support</DialogTitle>
            <DialogDescription>
              Raise a ticket for application {application.application_code}. The support team can see
              the record and reply in Support &amp; Help.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="support-subject" className="text-sm font-medium">
                Subject
              </label>
              <input
                id="support-subject"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder={`Support request for ${application.application_code}`}
                className="border-input h-11 w-full rounded-md border bg-transparent px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                maxLength={180}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="support-description" className="text-sm font-medium">
                How can we help?
              </label>
              <textarea
                id="support-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe what you need help with…"
                className="border-input min-h-28 w-full rounded-md border bg-transparent px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                maxLength={4000}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeSupport} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={() => void submitSupport()} disabled={pending}>
              {pending ? "Sending…" : "Raise ticket"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * The prominent button that opens the full application detail page.
 */
export function ApplicationDetailButton({
  application,
  className,
}: {
  application: PartnerApplication;
  className?: string;
}) {
  const action = application.actions.find((item) => item.key === DETAIL_ACTION);

  if (!action) {
    return null;
  }

  return (
    <Button asChild size="sm" className={cn("h-10", className)}>
      <Link href={`/dashboard/partner/applications/${application.id}`}>
        <Search className="size-4" aria-hidden />
        {action.label}
      </Link>
    </Button>
  );
}

/**
 * The primary and secondary action buttons that sit next to the detail
 * button.
 */
export function ApplicationActionButtons({
  application,
  className,
}: {
  application: PartnerApplication;
  className?: string;
}) {
  const inline = application.actions.filter(
    (action) => action.placement !== "menu" && action.key !== DETAIL_ACTION,
  );

  if (inline.length === 0) {
    return null;
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {inline.map((action) => {
        const Icon = actionIcon(action.key);

        if (action.key === "upload_documents") {
          return (
            <UploadApplicationButton key={action.key} application={application} action={action} />
          );
        }

        return (
          <Button key={action.key} asChild variant="outline" size="sm" className="h-10">
            <Link
              href={
                action.key === "edit_application"
                  ? `/dashboard/partner/applications/${application.id}?mode=edit`
                  : actionHref(action, application)
              }
            >
              <Icon className="size-4" aria-hidden />
              {action.label}
            </Link>
          </Button>
        );
      })}
    </div>
  );
}

/**
 * The upload button. It opens a small dialog that posts the file to the
 * application document endpoint.
 */
function UploadApplicationButton({
  application,
  action,
}: {
  application: PartnerApplication;
  action: PartnerApplicationAction;
}) {
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [docType, setDocType] = React.useState("");
  const [pending, setPending] = React.useState(false);

  const submit = async () => {
    if (!file) {
      toast.error("Choose a file to upload.");
      return;
    }

    const body = new FormData();
    body.append("file", file);
    body.append("doc_type", docType.trim() || file.name);

    setPending(true);
    try {
      await uploadPartnerApplicationDocument(application.id, body);
      toast.success("Document uploaded.");
      setOpen(false);
      setFile(null);
      setDocType("");
    } catch (err) {
      toast.error(errorMessage(err, "The document could not be uploaded."));
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Button variant="outline" size="sm" className="h-10" onClick={() => setOpen(true)}>
        <Upload className="size-4" aria-hidden />
        {action.label}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Upload a document</DialogTitle>
            <DialogDescription>
              Attach a document to application {application.application_code}. It is sent to the
              verification team before the application moves forward.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="doc-type" className="text-sm font-medium">
                Document type
              </label>
              <input
                id="doc-type"
                value={docType}
                onChange={(event) => setDocType(event.target.value)}
                placeholder="e.g. PAN card"
                className="border-input h-11 w-full rounded-md border bg-transparent px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                maxLength={80}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="doc-file" className="text-sm font-medium">
                File
              </label>
              <input
                id="doc-file"
                type="file"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-medium"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={() => void submit()} disabled={pending || !file}>
              {pending ? "Uploading…" : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
