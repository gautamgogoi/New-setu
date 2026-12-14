"use client";

import * as React from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ErrorBanner, EmptyState, PageHeader, RefreshButton } from "@/components/dashboard/shared";
import {
  Archive, ArrowLeft, ArrowRight, ChevronDown, ChevronLeft, ChevronRight,
  FileText, Inbox, Mail, MailPlus, MoreHorizontal, Paperclip, RefreshCw,
  Search, Send, Settings2, ShieldAlert, Star, Trash2, X
} from "lucide-react";

type Profile = { email: string; display_name: string; connected: boolean; provider: string };
type MailItem = {
  uid: number; subject?: string; from?: { address?: string; name?: string } | string;
  to?: unknown; date?: string; flags?: string[]; isRead?: boolean; seen?: boolean;
  preview?: string; snippet?: string;
};
type Detail = { message: Record<string, unknown>; body: Record<string, unknown> };
type FolderItem = { name?: string; path?: string; fullName?: string; delimiter?: string; [key: string]: unknown };
type PageInfo = { current_page?: number; last_page?: number; total?: number; page?: number; pages?: number; totalPages?: number; };
type ComposeMode = "new" | "reply" | "replyAll" | "forward";

const DEFAULT_FOLDERS = [
  { id: "INBOX", label: "Inbox", icon: Inbox },
  { id: "INBOX.Sent", label: "Sent", icon: Send },
  { id: "INBOX.Drafts", label: "Drafts", icon: FileText },
  { id: "INBOX.Archive", label: "Archive", icon: Archive },
  { id: "INBOX.Spam", label: "Spam", icon: ShieldAlert },
  { id: "INBOX.Trash", label: "Trash", icon: Trash2 },
];

function senderOf(m: MailItem) {
  if (typeof m.from === "string") return m.from;
  return m.from?.name || m.from?.address || "Unknown sender";
}
function addressOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "address" in value) return String((value as {address?: unknown}).address ?? "");
  return "";
}
function addressesOf(value: unknown): string[] {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values.map(addressOf).map(x => x.trim()).filter(Boolean);
}
function folderLabel(value: string) {
  return value.split(/[./]/).filter(Boolean).pop()?.replace(/^./, c => c.toUpperCase()) || "Inbox";
}

export default function RmMailboxPage() {
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [folder, setFolder] = React.useState("INBOX");
  const [folders, setFolders] = React.useState(DEFAULT_FOLDERS.map(f => ({ id: f.id, label: f.label })));
  const [messages, setMessages] = React.useState<MailItem[]>([]);
  const [pageInfo, setPageInfo] = React.useState<PageInfo>({});
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<Detail | null>(null);
  const [selectedItem, setSelectedItem] = React.useState<MailItem | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [opening, setOpening] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [composeMode, setComposeMode] = React.useState<ComposeMode | null>(null);
  const [to, setTo] = React.useState("");
  const [cc, setCc] = React.useState("");
  const [subject, setSubject] = React.useState("");
  const [body, setBody] = React.useState("");
  const [showCc, setShowCc] = React.useState(false);
  const [threadRef, setThreadRef] = React.useState<{uid:number;folder:string}|null>(null);
  const [attachments, setAttachments] = React.useState<Array<{filename:string;content:string;contentType:string}>>([]);
  const [sending, setSending] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [p, m, f] = await Promise.all([
        api<{data: Profile}>("/mailbox/bootstrap"),
        api<{data: MailItem[]; pagination?: PageInfo}>(query.trim() ? "/mailbox/messages/search?folder=" + encodeURIComponent(folder) + "&text=" + encodeURIComponent(query.trim()) + "&page=" + page + "&per_page=25" : "/mailbox/messages?folder=" + encodeURIComponent(folder) + "&page=" + page + "&per_page=25"),
        api<{data: FolderItem[]}>("/mailbox/folders").catch(() => ({data: [] as FolderItem[]})),
      ]);
      setProfile(p.data);
      setMessages(Array.isArray(m.data) ? m.data : []);
      setPageInfo(m.pagination ?? {});
      if (Array.isArray(f.data) && f.data.length) {
        const mapped = f.data.map(item => {
          const id = String(item.path ?? item.fullName ?? item.name ?? "");
          return { id, label: folderLabel(String(item.name ?? item.path ?? item.fullName ?? "Folder")) };
        }).filter(item => item.id);
        if (mapped.length) setFolders(mapped);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load your mailbox.");
    } finally { setLoading(false); }
  }, [folder, page, query]);

  React.useEffect(() => { void load(); }, [load]);

  function chooseFolder(id: string) {
    setFolder(id); setPage(1); setSelected(null); setSelectedItem(null);
    setComposeMode(null); setQuery(""); setSidebarOpen(false);
  }

  async function openMessage(item: MailItem) {
    setSelectedItem(item); setSelected(null); setOpening(true); setError(null);
    try {
      const result = await api<{data: Detail}>("/mailbox/messages/" + encodeURIComponent(folder) + "/" + item.uid);
      setSelected(result.data);
      if (folder.toUpperCase().includes("INBOX") && !(item.isRead || item.seen || item.flags?.includes("\\Seen"))) {
        void api("/mailbox/messages/" + encodeURIComponent(folder) + "/" + item.uid + "/read", {method:"POST"}).catch(() => undefined);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to open this email."); }
    finally { setOpening(false); }
  }

  function startCompose(mode: ComposeMode, detail?: Detail, item?: MailItem) {
    const message = detail?.message ?? {};
    const from = addressOf(message.from ?? item?.from);
    const originalSubject = String(message.subject ?? item?.subject ?? "");
    const originalBody = String(detail?.body.text ?? detail?.body.plain ?? "");
    setThreadRef(mode === "reply" || mode === "replyAll" || mode === "forward" ? {uid: item?.uid ?? 0, folder} : null);
    setAttachments([]);
    setTo(mode === "reply" || mode === "replyAll" ? from : "");
    const self = (profile?.email ?? "").toLowerCase();
    const replyAllCc = [...new Set([...addressesOf(message.to), ...addressesOf(message.cc)].filter(a => a.toLowerCase() !== self && a.toLowerCase() !== from.toLowerCase()))];
    setCc(mode === "replyAll" ? replyAllCc.join(", ") : "");
    setSubject((mode === "reply" || mode === "replyAll" ? (/^re:/i.test(originalSubject) ? originalSubject : "Re: " + originalSubject) : mode === "forward" ? (/^fwd:/i.test(originalSubject) ? originalSubject : "Fwd: " + originalSubject) : ""));
    setBody(mode === "reply" || mode === "replyAll" ? "\n\nOn " + String(message.date ?? item?.date ?? "") + ", " + senderOf(item ?? {}) + " wrote:\n" + originalBody : mode === "forward" ? "\n\n---------- Forwarded message ----------\n" + originalBody : "");
    setComposeMode(mode); setSelected(null); setShowCc(mode === "replyAll");
  }

  async function sendEmail(event: React.FormEvent) {
    event.preventDefault(); setSending(true); setError(null);
    try {
      await api("/mailbox/messages", {
        method: "POST",
        body: {
          to: to.split(",").map(x => x.trim()).filter(Boolean),
          ...(cc.trim() ? {cc: cc.split(",").map(x => x.trim()).filter(Boolean)} : {}),
          subject, text: body,
          ...(attachments.length ? {attachments} : {}),
          ...(threadRef && composeMode === "reply" ? {inReplyTo: threadRef} : {}),
          ...(threadRef && composeMode === "replyAll" ? {inReplyTo: threadRef} : {}),
          ...(threadRef && composeMode === "forward" ? {forwardOf: threadRef} : {})
        }
      });
      setComposeMode(null); setTo(""); setCc(""); setSubject(""); setBody(""); setAttachments([]); setThreadRef(null);
      setFolder("INBOX.Sent"); setPage(1);
    } catch (e) { setError(e instanceof Error ? e.message : "Email could not be sent."); }
    finally { setSending(false); }
  }

  async function toggleStar(event: React.MouseEvent, item: MailItem) {
    event.stopPropagation();
    const starred = Boolean(item.flags?.includes("\\\\Flagged"));
    try {
      await api("/mailbox/messages/" + encodeURIComponent(folder) + "/" + item.uid + "/flags", {
        method: "PATCH",
        body: starred ? {remove_flags:["\\\\Flagged"]} : {add_flags:["\\\\Flagged"]}
      });
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to update starred status."); }
  }

  async function moveSelected(targetFolder: string) {
    if (!selectedItem) return;
    try {
      await api("/mailbox/messages/" + encodeURIComponent(folder) + "/" + selectedItem.uid + "/move", {
        method: "POST", body: {target_folder: targetFolder}
      });
      setSelected(null); setSelectedItem(null); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to move this message."); }
  }

  async function saveDraft() {
    try {
      await api("/mailbox/drafts", {
        method: "POST",
        body: {
          ...(to.trim() ? {to:to.split(",").map(x => x.trim()).filter(Boolean)} : {}),
          ...(cc.trim() ? {cc:cc.split(",").map(x => x.trim()).filter(Boolean)} : {}),
          subject, text:body, ...(attachments.length ? {attachments} : {})
        }
      });
      setComposeMode(null); setAttachments([]); setThreadRef(null); setFolder("INBOX.Drafts"); setPage(1);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save draft."); }
  }

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const current = [...attachments];
    for (const file of Array.from(files)) {
      if (current.length >= 10) { setError("A maximum of 10 attachments is supported."); break; }
      if (file.size > 10 * 1024 * 1024) { setError(file.name + " is larger than the 10 MB per-file limit."); continue; }
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      current.push({filename:file.name, content:btoa(binary), contentType:file.type || "application/octet-stream"});
    }
    setAttachments(current);
  }

  const filtered = messages.filter(m => {
    const q = query.trim().toLowerCase();
    return !q || [senderOf(m), m.subject ?? "", m.preview ?? "", m.snippet ?? ""].join(" ").toLowerCase().includes(q);
  });
  const currentPage = pageInfo.current_page ?? pageInfo.page ?? page;
  const lastPage = pageInfo.last_page ?? pageInfo.totalPages ?? pageInfo.pages ?? page;
  const currentFolder = folderLabel(folder);

  return (
    <div className="space-y-5">
      <PageHeader title="Official Mailbox" description="A secure workspace for your SetuServe business email." actions={<RefreshButton onClick={() => void load()} pending={loading} />} />
      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <Card className="overflow-hidden rounded-2xl border shadow-sm">
        <div className="flex min-h-[720px] flex-col bg-background lg:flex-row">
          <aside className={`w-full shrink-0 border-b bg-muted/20 p-3 lg:w-[218px] lg:border-b-0 lg:border-r ${sidebarOpen ? "block" : "hidden lg:block"}`}>
            <div className="mb-4 flex items-center justify-between gap-2 px-2 pt-1">
              <div className="flex items-center gap-2"><div className="rounded-xl bg-primary p-2 text-primary-foreground"><Mail className="size-4"/></div><span className="font-semibold tracking-tight">SetuServe Mail</span></div>
              <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close folders"><X className="size-4"/></Button>
            </div>
            <Button className="mb-4 h-11 w-full justify-start rounded-xl shadow-sm" onClick={() => startCompose("new")}><MailPlus className="mr-2 size-4"/>Compose email</Button>
            <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Mail folders</div>
            <nav className="space-y-1">
              {folders.map((f, index) => {
                const fallback = DEFAULT_FOLDERS.find(x => x.id.toLowerCase() === f.id.toLowerCase());
                const Icon = fallback?.icon ?? (index === 0 ? Inbox : FileText);
                return <button key={f.id} onClick={() => chooseFolder(f.id)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${folder === f.id ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><Icon className="size-4 shrink-0"/><span className="flex-1 truncate">{f.label}</span>{folder === f.id ? <span className="size-1.5 rounded-full bg-primary"/> : null}</button>;
              })}
            </nav>
            <div className="my-4 border-t"/>
            <div className="px-3 py-2"><div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Account</div><div className="truncate text-xs font-medium">{profile?.email ?? "Loading account…"}</div><div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className={`size-1.5 rounded-full ${profile?.connected ? "bg-emerald-500" : "bg-amber-500"}`}/>{profile?.connected ? "Provider connected" : "Setup required"}</div></div>
          </aside>

          <section className={`flex min-w-0 flex-1 flex-col border-r ${selected || composeMode ? "hidden lg:flex" : "flex"}`}>
            <div className="border-b p-3 sm:p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2"><Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Show folders"><Inbox className="size-4"/></Button><h2 className="truncate text-lg font-semibold">{currentFolder}</h2><Badge variant="secondary" className="font-normal">{filtered.length}</Badge></div>
                <div className="flex items-center gap-1"><Button variant="ghost" size="icon" onClick={() => void load()} disabled={loading} aria-label="Refresh messages"><RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`}/></Button><Button variant="ghost" size="icon" aria-label="Mailbox options" disabled><Settings2 className="size-4"/></Button></div>
              </div>
              <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search loaded messages…" className="h-10 rounded-xl bg-muted/40 pl-9"/></div>
            </div>
            <div className="flex-1">
              {loading && messages.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Connecting to your mailbox…</div> :
              filtered.length === 0 ? <div className="p-8"><EmptyState title={query ? "No matching messages" : "This folder is empty"} description={query ? "Try another sender or subject." : "New messages in this folder will appear here when synchronized by your email provider."}/></div> :
              <div className="divide-y">
                {filtered.map(item => {
                  const isRead = Boolean(item.isRead || item.seen || item.flags?.includes("\\Seen"));
                  return <button key={item.uid} onClick={() => void openMessage(item)} className={`group block w-full border-l-2 px-4 py-4 text-left transition-colors hover:bg-muted/50 ${selectedItem?.uid === item.uid ? "border-primary bg-primary/5" : "border-transparent"} ${isRead ? "bg-background" : "bg-muted/15"}`}>
                    <div className="flex items-start gap-3"><div className={`mt-1 size-2 shrink-0 rounded-full ${isRead ? "bg-transparent" : "bg-primary"}`}/><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><span className={`truncate text-sm ${isRead ? "font-medium" : "font-semibold"}`}>{senderOf(item)}</span><span className="shrink-0 text-[11px] text-muted-foreground">{item.date ? new Date(item.date).toLocaleDateString() : ""}</span></div><p className={`mt-1 truncate text-sm ${isRead ? "text-muted-foreground" : "font-semibold"}`}>{item.subject || "(No subject)"}</p><p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{item.preview || item.snippet || "Open message to view its contents."}</p></div><button type="button" onClick={event => void toggleStar(event, item)} aria-label={item.flags?.includes("\\\\Flagged") ? "Unstar message" : "Star message"} className="mt-0.5 rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-amber-500"><Star className={`size-4 ${item.flags?.includes("\\\\Flagged") ? "fill-amber-400 text-amber-500" : "text-muted-foreground/50"}`}/></button></div>
                  </button>;
                })}
              </div>}
            </div>
            <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground"><span>Page {currentPage}{lastPage > 1 ? " of " + lastPage : ""}</span><div className="flex gap-1"><Button variant="outline" size="icon" className="size-8" disabled={page <= 1 || loading} onClick={() => setPage(p => Math.max(1, p - 1))} aria-label="Previous page"><ChevronLeft className="size-4"/></Button><Button variant="outline" size="icon" className="size-8" disabled={page >= lastPage || loading} onClick={() => setPage(p => p + 1)} aria-label="Next page"><ChevronRight className="size-4"/></Button></div></div>
          </section>

          <section className={`min-w-0 flex-1 flex-col ${selected || composeMode ? "flex" : "hidden lg:flex"}`}>
            {composeMode ? <form onSubmit={sendEmail} className="flex h-full min-h-[620px] flex-col">
              <div className="flex items-center justify-between border-b px-5 py-4"><div className="flex items-center gap-2"><div className="rounded-lg bg-primary/10 p-2 text-primary"><MailPlus className="size-4"/></div><div><h2 className="font-semibold">{composeMode === "new" ? "New message" : composeMode === "forward" ? "Forward message" : "Reply"}</h2><p className="text-xs text-muted-foreground">Sending from {profile?.email ?? "your account"}</p></div></div><Button type="button" variant="ghost" size="icon" onClick={() => setComposeMode(null)} aria-label="Close composer"><X className="size-4"/></Button></div>
              <div className="space-y-3 border-b p-5"><div className="flex items-center gap-2"><label className="w-12 text-xs font-medium text-muted-foreground">To</label><Input value={to} onChange={e => setTo(e.target.value)} placeholder="recipient@example.com" className="h-9 border-0 shadow-none focus-visible:ring-0" required/><button type="button" onClick={() => setShowCc(v => !v)} className="text-xs text-primary">Cc</button></div>{showCc ? <div className="flex items-center gap-2"><label className="w-12 text-xs font-medium text-muted-foreground">Cc</label><Input value={cc} onChange={e => setCc(e.target.value)} placeholder="copy@example.com" className="h-9 border-0 shadow-none focus-visible:ring-0"/></div> : null}<div className="flex items-center gap-2"><label className="w-12 text-xs font-medium text-muted-foreground">Subject</label><Input value={subject} onChange={e => setSubject(e.target.value)} placeholder="Add a subject" className="h-9 border-0 shadow-none focus-visible:ring-0" required maxLength={250}/></div></div>
              <div className="flex-1 space-y-4 p-5"><Textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Write your message…" className="min-h-[300px] resize-y border-0 p-0 text-sm leading-7 shadow-none focus-visible:ring-0" required maxLength={30000}/><div className="space-y-2"><label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-muted"><Paperclip className="size-4"/>Attach files<input type="file" multiple className="sr-only" onChange={e => { void addFiles(e.target.files); e.currentTarget.value = ""; }}/></label><p className="text-[11px] text-muted-foreground">Up to 10 files, 10 MB each. Attachments are sent through Hostinger Mail API.</p>{attachments.map((file,index)=><div key={file.filename + index} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-xs"><span className="truncate">{file.filename}</span><button type="button" className="ml-2 text-muted-foreground hover:text-destructive" onClick={() => setAttachments(items => items.filter((_,i) => i !== index))} aria-label={"Remove " + file.filename}><X className="size-3"/></button></div>)}</div></div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4"><div className="text-xs text-muted-foreground">{attachments.length} attachment(s) added</div><div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setComposeMode(null)}>Discard</Button><Button type="button" variant="outline" onClick={() => void saveDraft()}>Save draft</Button><Button type="submit" disabled={sending || !to.trim() || !subject.trim() || !body.trim()}><Send className="mr-2 size-4"/>{sending ? "Sending…" : "Send email"}</Button></div></div>
            </form> : selected && selectedItem ? <div className="flex h-full min-h-[620px] flex-col">
              <div className="flex items-center justify-between border-b px-4 py-3"><div className="flex items-center gap-1"><Button variant="ghost" size="icon" className="lg:hidden" onClick={() => {setSelected(null);setSelectedItem(null);}} aria-label="Back to message list"><ArrowLeft className="size-4"/></Button><span className="text-sm font-medium">Message</span></div><Button variant="ghost" size="icon" onClick={() => void load()} aria-label="Refresh"><RefreshCw className="size-4"/></Button></div>
              <div className="border-b p-5"><h2 className="break-words text-xl font-semibold tracking-tight">{String(selected.message.subject ?? selectedItem.subject ?? "(No subject)")}</h2><div className="mt-4 flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="break-all text-sm font-medium">{senderOf(selectedItem)}</p><p className="mt-1 break-all text-xs text-muted-foreground">To: {addressOf(selected.message.to) || profile?.email}</p></div><span className="text-xs text-muted-foreground">{selectedItem.date ? new Date(selectedItem.date).toLocaleString() : ""}</span></div></div>
              <div className="flex-1 overflow-auto p-5"><div className="whitespace-pre-wrap break-words text-sm leading-7">{String(selected.body.text ?? selected.body.plain ?? selected.body.html ?? "Message body is not available in plain text.")}</div></div>
              <div className="flex flex-wrap gap-2 border-t p-4"><Button onClick={() => startCompose("reply", selected, selectedItem)}><ArrowLeft className="mr-2 size-4"/>Reply</Button><Button variant="outline" onClick={() => startCompose("replyAll", selected, selectedItem)}>Reply all</Button><Button variant="outline" onClick={() => startCompose("forward", selected, selectedItem)}><ArrowRight className="mr-2 size-4"/>Forward</Button><div className="ml-auto flex gap-1"><Button size="icon" variant="ghost" aria-label="Archive" onClick={() => void moveSelected("INBOX.Archive")}><Archive className="size-4"/></Button><Button size="icon" variant="ghost" aria-label="Mark as spam" onClick={() => void moveSelected("INBOX.Spam")}><ShieldAlert className="size-4"/></Button><Button size="icon" variant="ghost" aria-label="Move to trash" onClick={() => void moveSelected("INBOX.Trash")}><Trash2 className="size-4"/></Button></div></div>
            </div> : <div className="flex min-h-[620px] flex-1 flex-col items-center justify-center p-8 text-center"><div className="mb-4 rounded-2xl bg-muted p-5"><Mail className="size-8 text-muted-foreground"/></div><h3 className="font-semibold">Your messages, in one place</h3><p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">Select an email to read it, or compose a new message to contact your team.</p><Button className="mt-5" onClick={() => startCompose("new")}><MailPlus className="mr-2 size-4"/>Compose email</Button></div>}
            {opening ? <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70 text-sm">Opening message…</div> : null}
          </section>
        </div>
      </Card>
      <p className="text-xs text-muted-foreground">Mailbox access is restricted by your signed-in SetuServe account. Search filters the messages currently loaded from the provider.</p>
    </div>
  );
}
