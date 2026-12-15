"use client";

import * as React from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader, ErrorBanner, EmptyState } from "@/components/dashboard/shared";
import { cn } from "@/lib/utils";
import { Archive, ArrowLeft, Mail, MailOpen, Moon, PenSquare, RefreshCw, Reply, ReplyAll, Search, Send, Trash2, Forward, Sun, X } from "lucide-react";

type MailFolder = { name?: string; path?: string; specialUse?: string | null; messageCount?: number; unreadCount?: number };
type MailMessage = { uid?: number; id?: number; subject?: string; from?: unknown; to?: unknown; cc?: unknown; date?: string; unseen?: boolean; seen?: boolean; flags?: string[]; snippet?: string; preview?: string; [key: string]: unknown };
type MessageResponse = { data?: MailMessage[] };
type DetailResponse = { data?: { message?: MailMessage; body?: { text?: string; html?: string; [key: string]: unknown } } };
type ReplyRef = { kind: "reply" | "forward"; uid: number; folder: string };
type MailboxMapping = { user_id: number; email_address: string; name: string; is_active: boolean };
type ApplicationRow = { id:number; application_code:string; status:string; communication_target?:'customer'|'partner'|null; communication_confirmed_at?:string|null; customer?:{name?:string;email?:string;mobile?:string}; service?:{name?:string}; partner?:{business_name?:string;email?:string}; assigned_rm?:{name?:string;email?:string}; field_agent?:{name?:string;email?:string} };
type ApplicationStatusRow = { id:number; from_status?:string|null; to_status:string; reason?:string|null; changed_by?:string|null; created_at?:string|null };
type DocumentRequestRow = { id:number; requested_from:string; document_name:string; status:string; requested_at?:string; fulfilled_at?:string|null; uploaded_file_name?:string|null; requested_by?:string|null };
type ApplicationCommunicationRow = { id:number; channel:string; recipient_type:string; recipient_name?:string|null; destination?:string|null; subject?:string|null; status:string; body?:string|null; sent_by?:string|null; sent_at?:string|null; created_at?:string|null };

const fallbackFolders: Array<{key:string;label:string;unreadCount?:number}> = [{key:"INBOX",label:"Inbox"},{key:"INBOX.Sent",label:"Sent"},{key:"INBOX.Drafts",label:"Drafts"},{key:"INBOX.Spam",label:"Spam"},{key:"INBOX.Trash",label:"Trash"}];
const addressText = (value: unknown): string => {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(addressText).join(", ");
  if (value && typeof value === "object") {
    const v = value as Record<string, unknown>;
    return v.address ? (v.name ? String(v.name)+" <"+String(v.address)+">" : String(v.address)) : String(v.email??"");
  }
  return "";
};
const addressOnly = (value: unknown): string => {
  if (Array.isArray(value)) return value.map(addressOnly).filter(Boolean).join(", ");
  if (value && typeof value === "object") { const v=value as Record<string,unknown>; return String(v.address??v.email??""); }
  if (typeof value === "string") return value.match(/<([^>]+)>/)?.[1] ?? value;
  return "";
};
const uidOf = (m: MailMessage) => Number(m.uid ?? m.id ?? 0);
const isSeen = (m: MailMessage) => typeof m.unseen === "boolean" ? !m.unseen : Boolean(m.seen || (Array.isArray(m.flags) && m.flags.includes("\\Seen")));
const fileAsBase64 = (file: File) => new Promise<string>((resolve,reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result ?? "").split(",")[1] ?? "");
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

export default function MailboxPage() {
  const { user, hasRole } = useAuth();
  const isSuperAdmin = hasRole("super_admin");
  const [folder,setFolder] = React.useState("INBOX");
  const [folders,setFolders] = React.useState<MailFolder[]>([]);
  const [availableMailboxes,setAvailableMailboxes] = React.useState<MailboxMapping[]>([]);
  const [applications,setApplications] = React.useState<ApplicationRow[]>([]);
  const [applicationId,setApplicationId] = React.useState("");
  const [communicationType,setCommunicationType] = React.useState<"general"|"status_update"|"document_request">("general");
  const [requestedDocuments,setRequestedDocuments] = React.useState("");
  const [applicationCommunications,setApplicationCommunications] = React.useState<ApplicationCommunicationRow[]>([]);
  const [applicationStatusHistory,setApplicationStatusHistory] = React.useState<ApplicationStatusRow[]>([]);
  const [documentRequests,setDocumentRequests] = React.useState<DocumentRequestRow[]>([]);
  const [newStatus,setNewStatus] = React.useState("");
  const [loadingCommunications,setLoadingCommunications] = React.useState(false);
  const [mailboxUserId,setMailboxUserId] = React.useState("");
  const [messages,setMessages] = React.useState<MailMessage[]>([]);
  const [selected,setSelected] = React.useState<MailMessage|null>(null);
  const [detail,setDetail] = React.useState<DetailResponse["data"]|null>(null);
  const [loading,setLoading] = React.useState(true);
  const [detailLoading,setDetailLoading] = React.useState(false);
  const [error,setError] = React.useState<string|null>(null);
  const [query,setQuery] = React.useState("");
  const [compose,setCompose] = React.useState(false);
  const [to,setTo] = React.useState("");
  const [cc,setCc] = React.useState("");
  const [subject,setSubject] = React.useState("");
  const [body,setBody] = React.useState("");
  const [attachments,setAttachments] = React.useState<File[]>([]);
  const [replyRef,setReplyRef] = React.useState<ReplyRef|null>(null);
  const [sending,setSending] = React.useState(false);
  const [dark,setDark] = React.useState(false);
  const [mobileList,setMobileList] = React.useState(true);

  React.useEffect(() => {
    void api<{data:ApplicationRow[]}>("/applications?per_page=100").then(r => setApplications(r.data ?? [])).catch(() => setApplications([]));
  }, []);

  const loadApplicationCommunications = React.useCallback(async(id:string) => {
    if (!id) { setApplicationCommunications([]); setApplicationStatusHistory([]); setDocumentRequests([]); return; }
    setLoadingCommunications(true);
    try { const r = await api<{data:ApplicationCommunicationRow[];status_history?:ApplicationStatusRow[];document_requests?:DocumentRequestRow[]}>("/applications/"+id+"/communications"); setApplicationCommunications(r.data ?? []); setApplicationStatusHistory(r.status_history ?? []); setDocumentRequests(r.document_requests ?? []); }
    catch(e) { setApplicationCommunications([]); setApplicationStatusHistory([]); setDocumentRequests([]); toast.error(e instanceof Error ? e.message : "Could not load lead communication history"); }
    finally { setLoadingCommunications(false); }
  }, []);

  React.useEffect(() => { void loadApplicationCommunications(applicationId); }, [applicationId,loadApplicationCommunications]);

  const updateDocumentRequest = async(requestId:number,status:string) => {
    if (!applicationId) return;
    try {
      await api("/applications/"+applicationId+"/document-requests/"+requestId,{method:"PATCH",body:{status}});
      toast.success("Document request updated");
      await loadApplicationCommunications(applicationId);
    } catch(e) { toast.error(e instanceof Error ? e.message : "Could not update document request"); }
  };
  const updateCrmStatus = async() => {
    if (!applicationId || !newStatus) { toast.error("Select a lead and a new CRM status."); return; }
    try {
      await api("/applications/"+applicationId+"/status", { method:"POST", body:{status:newStatus,remarks:"Status updated from Official Mailbox."} });
      setApplications(rows=>rows.map(a=>String(a.id)===applicationId?{...a,status:newStatus}:a));
      toast.success("CRM status updated successfully."); setNewStatus(""); await loadApplicationCommunications(applicationId);
    } catch(e) { toast.error(e instanceof Error ? e.message : "CRM status could not be updated"); }
  };
  React.useEffect(() => {
    if (!isSuperAdmin) return;
    void api<{data:MailboxMapping[]}>("/admin/mailboxes/mappings").then(r => {
      const rows = r.data ?? [];
      setAvailableMailboxes(rows);
      setMailboxUserId(current => current || String(rows.find(m=>m.user_id===user?.id)?.user_id ?? rows[0]?.user_id ?? ""));
    }).catch(() => setAvailableMailboxes([]));
  },[isSuperAdmin,user?.id]);

  const mailboxQuery = isSuperAdmin && mailboxUserId ? "?mailbox_user_id="+encodeURIComponent(mailboxUserId) : "";

  const loadFolders = React.useCallback(async() => {
    try {
      const r = await api<{data?:MailFolder[]}>("/mailbox/folders"+mailboxQuery);
      setFolders(r.data ?? []);
    } catch { setFolders([]); }
  },[mailboxQuery]);

  const loadMessages = React.useCallback(async(target:string) => {
    setLoading(true); setError(null); setSelected(null); setDetail(null);
    try {
      const queryString = "?folder="+encodeURIComponent(target)+"&page=1&per_page=50"+(mailboxQuery ? "&"+mailboxQuery.slice(1) : "");
      const r = await api<MessageResponse>("/mailbox/messages"+queryString);
      setMessages(r.data ?? []);
    } catch(e) {
      setMessages([]);
      setError(e instanceof Error ? e.message : "Could not load mailbox");
    } finally { setLoading(false); }
  },[mailboxQuery]);

  React.useEffect(() => { void loadFolders(); },[loadFolders]);
  React.useEffect(() => { void loadMessages(folder); },[folder,loadMessages]);

  const openMessage = async(message:MailMessage) => {
    setSelected(message); setMobileList(false); setDetailLoading(true); setDetail(null);
    const uid = uidOf(message);
    try {
      const r = await api<DetailResponse>("/mailbox/messages/"+encodeURIComponent(folder)+"/"+uid+mailboxQuery);
      setDetail(r.data ?? null);
      if (!isSeen(message)) {
        await api("/mailbox/messages/"+encodeURIComponent(folder)+"/"+uid+"/read"+mailboxQuery,{method:"POST",body:{}});
        setMessages(prev=>prev.map(m=>uidOf(m)===uid?{...m,unseen:false,seen:true}:m));
      }
    } catch(e) { toast.error(e instanceof Error?e.message:"Could not open this message"); }
    finally { setDetailLoading(false); }
  };

  const startReply = (mode:"reply"|"replyAll"|"forward") => {
    if (!selected) return;
    const address = addressOnly(selected.from);
    const original = String(selected.subject ?? "");
    setTo(mode==="forward"?"":address);
    const allRecipients = [addressOnly(selected.to),addressOnly(selected.cc)].filter(Boolean).join(", ");
    setCc(mode==="replyAll"?allRecipients.split(",").map(x=>x.trim()).filter(x=>x && x.toLowerCase()!==(user?.email??"").toLowerCase()).join(", "):"");
    setSubject((mode==="forward"?"Fwd: ":"Re: ")+original.replace(/^(re:|fwd:)\s*/i,""));
    const quoted = String(detail?.body?.text ?? selected.snippet ?? "");
    setBody(mode==="forward"?"\n\n---------- Forwarded message ----------\n"+quoted:"\n\n> "+quoted.replace(/\n/g,"\n> "));
    setReplyRef({kind:mode==="forward"?"forward":"reply",uid:uidOf(selected),folder});
    setAttachments([]); setCompose(true);
  };

  const sendMessage = async(event:React.FormEvent) => {
    event.preventDefault();
    const recipients = to.split(/[;,]/).map(x=>x.trim()).filter(Boolean);
    if (!recipients.length || !subject.trim() || !body.trim()) { toast.error("Add a recipient, subject and message."); return; }
    setSending(true);
    try {
      const encoded = await Promise.all(attachments.map(async file=>({filename:file.name,content:await fileAsBase64(file),contentType:file.type||"application/octet-stream",encoding:"base64"})));
      const payload:Record<string,unknown> = {subject,text:body,attachments:encoded};
      if (applicationId) { payload.application_id=Number(applicationId); payload.communication_type=communicationType; if(communicationType==="document_request") payload.requested_documents=requestedDocuments.split(/[,\n]/).map(x=>x.trim()).filter(Boolean); }
      else { payload.to=recipients; payload.cc=cc.split(/[;,]/).map(x=>x.trim()).filter(Boolean); }
      if (replyRef) payload[replyRef.kind==="reply"?"inReplyTo":"forwardOf"] = {uid:replyRef.uid,folder:replyRef.folder};
      if (isSuperAdmin && mailboxUserId) payload.mailbox_user_id = Number(mailboxUserId);
      await api("/mailbox/messages",{method:"POST",body:payload});
      toast.success(applicationId ? "Email sent and recorded in the application communication history." : "Message accepted for delivery");
      if (applicationId) void loadApplicationCommunications(applicationId);
      setCompose(false);setTo("");setCc("");setSubject("");setBody("");setAttachments([]);setReplyRef(null);setApplicationId("");setCommunicationType("general");setRequestedDocuments("");setNewStatus("");
      if (folder.toLowerCase().includes("sent")) void loadMessages(folder);
    } catch(e) { toast.error(e instanceof Error?e.message:"Message could not be sent"); }
    finally { setSending(false); }
  };

  const folderOptions: Array<{key:string;label:string;unreadCount?:number}> = folders.length
    ? folders.map(f=>({key:String(f.path??f.name??""),label:String(f.name??f.path??""),unreadCount:f.unreadCount})).filter(f=>f.key)
    : fallbackFolders;
  const visible = messages.filter(m=>[m.subject,addressText(m.from),m.snippet].join(" ").toLowerCase().includes(query.toLowerCase()));
  const messageBody = String(detail?.body?.text ?? detail?.body?.html ?? selected?.snippet ?? "No message body was returned by the provider.");
  const email = user?.email ?? "";
  const activeMailbox = availableMailboxes.find(m=>String(m.user_id)===mailboxUserId);
  const activeEmail = activeMailbox?.email_address ?? email;

  return <div className={cn("space-y-4",dark&&"dark")}>
    <PageHeader title="Official Mailbox" description={activeEmail+" · "+(isSuperAdmin && activeMailbox ? "Super Admin mailbox access" : "Your private SetuServe business email")} actions={<div className="flex gap-2"><Button variant="outline" size="icon" onClick={()=>setDark(v=>!v)} aria-label="Toggle theme">{dark?<Sun className="size-4"/>:<Moon className="size-4"/>}</Button><Button variant="outline" size="icon" onClick={()=>{void loadFolders();void loadMessages(folder);}} aria-label="Refresh"><RefreshCw className="size-4"/></Button><Button onClick={()=>{setReplyRef(null);setAttachments([]);setCompose(true);}}><PenSquare className="mr-2 size-4"/>Compose</Button></div>}/>
    {error?<ErrorBanner message={error} onRetry={()=>void loadMessages(folder)}/>:null}
    {isSuperAdmin && availableMailboxes.length ? <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-background p-3"><span className="text-sm font-medium">Open mailbox:</span><select className="h-10 min-w-[260px] rounded-md border bg-background px-3 text-sm" value={mailboxUserId} onChange={e=>setMailboxUserId(e.target.value)}>{availableMailboxes.map(m=><option key={m.user_id} value={m.user_id}>{m.name} · {m.email_address}</option>)}</select><Badge variant="secondary">Super Admin</Badge></div> : null}
    <Card className={cn("overflow-hidden rounded-2xl border border-slate-200/80 shadow-lg shadow-slate-200/40",dark&&"bg-slate-950 text-slate-100")}>
      <div className="grid min-h-[720px] grid-cols-1 bg-white md:grid-cols-[220px_minmax(300px,370px)_minmax(0,1fr)]">
        <aside className={cn("border-r bg-slate-50/80 p-4",dark&&"border-slate-800 dark:bg-slate-950",!mobileList&&"hidden md:block")}>
          <Button className="mb-4 w-full" onClick={()=>{setReplyRef(null);setAttachments([]);setCompose(true);}}><PenSquare className="mr-2 size-4"/>Compose email</Button>
          <div className="space-y-1">{folderOptions.map(item=>{
            const current=item.key.toUpperCase()===folder.toUpperCase();
            const low=item.label.toLowerCase();
            const Icon=item.key.toUpperCase()==="INBOX"?Mail:low==="trash"?Trash2:low==="spam"?Archive:MailOpen;
            return <button key={item.key} onClick={()=>setFolder(item.key)} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm",current?"bg-primary/10 font-semibold text-primary":"hover:bg-muted",dark&&"hover:bg-slate-800")}><Icon className="size-4"/><span className="flex-1">{item.label}</span>{item.unreadCount? <Badge variant="secondary">{item.unreadCount}</Badge>:null}</button>;
          })}</div>
          <div className="mt-8 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground dark:bg-slate-900"><div className="mb-1 font-semibold text-foreground dark:text-slate-100">Mailbox privacy</div>Signed in as {email}. Employees can access only their assigned mailbox.</div>
        </aside>
        <section className={cn("min-w-0 border-r bg-white",dark&&"border-slate-800 dark:bg-slate-950",!mobileList&&"hidden md:block")}>
          <div className="border-b bg-white p-4 dark:border-slate-800 dark:bg-slate-950"><div className="mb-3 flex items-center justify-between"><div className="font-semibold">{folderOptions.find(f=>f.key===folder)?.label??folder}</div><Badge variant="secondary">{visible.length}</Badge></div><div className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/><Input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search this folder" className="pl-9"/></div></div>
          <div className="max-h-[590px] overflow-y-auto">{loading?<div className="space-y-3 p-4">{Array.from({length:7}).map((_,i)=><div key={i} className="h-16 animate-pulse rounded-lg bg-muted"/>)}</div>:null}
            {!loading&&visible.length===0?<EmptyState title="No messages" description="Messages in this folder will appear here."/>:null}
            {!loading&&visible.map((m,i)=><button key={uidOf(m)||i} onClick={()=>void openMessage(m)} className={cn("w-full border-b px-4 py-3 text-left transition hover:bg-muted/60 dark:border-slate-800 dark:hover:bg-slate-900",selected&&uidOf(selected)===uidOf(m)&&"bg-primary/5",!isSeen(m)&&"bg-muted/30 dark:bg-slate-900/40")}><div className="flex items-center gap-2"><span className={cn("size-2 rounded-full",!isSeen(m)?"bg-primary":"bg-transparent")}/><span className={cn("min-w-0 flex-1 truncate text-sm",!isSeen(m)&&"font-semibold")}>{addressText(m.from)||"Unknown sender"}</span><span className="text-[11px] text-muted-foreground">{String(m.date??"").slice(0,16)}</span></div><div className={cn("mt-1 truncate text-sm",!isSeen(m)&&"font-semibold")}>{String(m.subject??"(No subject)")}</div><p className="mt-1 truncate text-xs text-muted-foreground">{String(m.snippet??m.preview??"")}</p></button>)}
          </div>
        </section>
        <section className={cn("min-w-0 bg-white",dark&&"dark:bg-slate-950",mobileList&&"hidden md:block")}>
          {!selected?<div className="flex h-full min-h-[500px] flex-col items-center justify-center p-8 text-center text-muted-foreground"><div className="mb-4 grid size-16 place-items-center rounded-2xl bg-muted"><Mail className="size-7"/></div><div className="font-semibold text-foreground dark:text-slate-100">Select an email to read</div><p className="mt-1 max-w-xs text-sm">Choose a message to view its contents and reply.</p></div>:<div className="p-4 sm:p-6">
            <div className="mb-4 flex items-center gap-2 md:hidden"><Button variant="ghost" size="icon" onClick={()=>setMobileList(true)}><ArrowLeft className="size-4"/></Button><span className="font-semibold">Message</span></div>
            <h2 className="text-2xl font-semibold tracking-tight">{String(selected.subject??"(No subject)")}</h2>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-3 border-b pb-4 dark:border-slate-800"><div className="min-w-0"><div className="font-medium">{addressText(selected.from)}</div><div className="text-xs text-muted-foreground">To: {addressText(selected.to)||activeEmail}</div></div><div className="text-xs text-muted-foreground">{String(selected.date??"")}</div></div>
            <div className="my-5 flex flex-wrap gap-2 border-b pb-4 dark:border-slate-800"><Button variant="outline" size="sm" onClick={()=>startReply("reply")}><Reply className="mr-2 size-4"/>Reply</Button><Button variant="outline" size="sm" onClick={()=>startReply("replyAll")}><ReplyAll className="mr-2 size-4"/>Reply all</Button><Button variant="outline" size="sm" onClick={()=>startReply("forward")}><Forward className="mr-2 size-4"/>Forward</Button></div>
            {detailLoading?<div className="h-48 animate-pulse rounded-lg bg-muted"/>:<div className="min-h-56 rounded-xl bg-slate-50/80 p-5 whitespace-pre-wrap break-words text-sm leading-7 dark:bg-slate-900">{messageBody}</div>}
          </div>}
        </section>
      </div>
    </Card>
    {compose?<div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Compose email"><form onSubmit={sendMessage} className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-background shadow-2xl sm:rounded-2xl">
      <div className="flex items-center justify-between border-b px-5 py-4"><div className="font-semibold">New message</div><Button type="button" variant="ghost" size="icon" onClick={()=>setCompose(false)}><X className="size-4"/></Button></div>
      <div className="space-y-3 overflow-y-auto p-5"><div className="rounded-xl border bg-slate-50/70 p-3 dark:bg-slate-900"><div className="mb-2 text-sm font-semibold">Link to an application (optional)</div><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={applicationId} onChange={e=>{const id=e.target.value;setApplicationId(id);const app=applications.find(a=>String(a.id)===id);if(app){const primary=app.communication_target==="partner"?app.partner?.email:app.customer?.email;const others=[app.customer?.email,app.partner?.email,app.assigned_rm?.email,app.field_agent?.email].filter((email):email is string=>Boolean(email&&email.toLowerCase()!==primary?.toLowerCase()));setTo(primary??"");setCc(others.join(", "));setSubject("Application "+app.application_code+" — "+(communicationType==="document_request"?"Documents required":communicationType==="status_update"?"Status update":"Message from SetuServe"));setBody("Hello "+(app.communication_target==="partner"?(app.partner?.business_name??"Partner"):(app.customer?.name??"Customer"))+",\n\nRegarding your application "+app.application_code+" ("+(app.service?.name??"service")+"), current status: "+app.status+".\n\n");}}}><option value="">No application selected</option>{applications.map(a=><option key={a.id} value={a.id}>{a.application_code} · {a.customer?.name??"Customer"} · {a.status}</option>)}</select>
{applicationId ? <div className="mt-2"><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={to} onChange={e=>setTo(e.target.value)}><option value={applications.find(a=>String(a.id)===applicationId)?.customer?.email??""}>Customer — {applications.find(a=>String(a.id)===applicationId)?.customer?.name??"No email"}</option><option value={applications.find(a=>String(a.id)===applicationId)?.partner?.email??""}>Partner / DSA — {applications.find(a=>String(a.id)===applicationId)?.partner?.business_name??"No email"}</option><option value={applications.find(a=>String(a.id)===applicationId)?.assigned_rm?.email??""}>Assigned RM — {applications.find(a=>String(a.id)===applicationId)?.assigned_rm?.name??"No email"}</option><option value={applications.find(a=>String(a.id)===applicationId)?.field_agent?.email??""}>Field Agent — {applications.find(a=>String(a.id)===applicationId)?.field_agent?.name??"No email"}</option></select></div> : null}
{applicationId ? <div className="mt-3 space-y-3 rounded-lg border bg-background p-3">
  <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="text-sm font-semibold">Lead communication timeline</div><div className="text-xs text-muted-foreground">Email history and delivery status</div></div><Button type="button" variant="outline" size="sm" onClick={()=>void loadApplicationCommunications(applicationId)}>Refresh timeline</Button></div>
  {loadingCommunications ? <p className="text-xs text-muted-foreground">Loading communication history…</p> : applicationCommunications.length ? <div className="max-h-44 space-y-2 overflow-y-auto">{applicationCommunications.map(item=><div key={item.id} className="rounded-md bg-muted/50 p-2 text-xs"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{item.subject || item.channel+" communication"}</span><Badge variant={item.status==="sent"?"secondary":"outline"}>{item.status}</Badge></div><div className="mt-1 text-muted-foreground">To {item.recipient_name || item.destination || item.recipient_type} · {item.sent_by || "System"} · {item.sent_at ? new Date(item.sent_at).toLocaleString() : "Not delivered"}</div></div>)}</div> : <p className="text-xs text-muted-foreground">No communication recorded for this lead yet.</p>}
  <div className="grid gap-2 sm:grid-cols-[1fr_auto]"><select className="h-10 rounded-md border bg-background px-3 text-sm" value={newStatus} onChange={e=>setNewStatus(e.target.value)}><option value="">Update CRM status…</option>{["SUBMITTED","UNDER_REVIEW","DOCUMENT_REQUIRED","DOCUMENT_VERIFICATION","APPROVED","IN_PROCESS","ON_HOLD","REJECTED","DISBURSED","COMPLETED","CANCELLED"].map(s=><option key={s} value={s}>{s.replaceAll("_"," ")}</option>)}</select><Button type="button" variant="outline" onClick={()=>void updateCrmStatus()} disabled={!newStatus}>Update CRM</Button></div>
  <p className="text-[11px] text-muted-foreground">CRM status changes only when you press Update CRM. Sending an email alone never changes the lead status.</p>
  {documentRequests.length ? <div className="border-t pt-2"><div className="mb-2 text-xs font-semibold">Requested documents</div><div className="space-y-2">{documentRequests.map(d=><div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/50 p-2 text-xs"><div><div className="font-medium">{d.document_name}</div><div className="text-muted-foreground">Requested from {d.requested_from} · {d.status}{d.uploaded_file_name ? " · "+d.uploaded_file_name : ""}</div></div><select className="h-8 rounded-md border bg-background px-2" value={d.status} onChange={e=>void updateDocumentRequest(d.id,e.target.value)}><option value="requested">Requested</option><option value="received">Received</option><option value="verified">Verified</option><option value="rejected">Rejected</option></select></div>)}</div></div> : null}
  {applicationStatusHistory.length ? <div className="border-t pt-2"><div className="mb-2 text-xs font-semibold">CRM status history</div><div className="space-y-1">{applicationStatusHistory.slice(0,8).map(h=><div key={h.id} className="text-xs text-muted-foreground">{h.from_status || "Created"} → <span className="font-medium text-foreground">{h.to_status}</span> · {h.changed_by || "System"} · {h.created_at ? new Date(h.created_at).toLocaleString() : ""}{h.reason ? " · "+h.reason : ""}</div>)}</div></div> : null}
</div> : null}
<div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2"><select className="h-10 rounded-md border bg-background px-3 text-sm" value={communicationType} onChange={e=>setCommunicationType(e.target.value as "general"|"status_update"|"document_request")}><option value="general">General application email</option><option value="status_update">Application status update</option><option value="document_request">Request documents</option></select>{communicationType==="document_request"?<Input value={requestedDocuments} onChange={e=>setRequestedDocuments(e.target.value)} placeholder="Documents needed (comma separated)"/>:null}</div><p className="mt-2 text-xs text-muted-foreground">The sent email will be added to this application’s communication history.</p></div>{applicationId ? <div className="rounded-lg border bg-muted/30 p-3 text-sm"><div className="font-semibold">Automatic recipients · based on recorded consent</div><div className="mt-2"><span className="text-muted-foreground">To:</span> {to || "No valid consent-selected email saved"}</div><div className="mt-1"><span className="text-muted-foreground">Cc:</span> {cc || "No other participant email saved"}</div><p className="mt-2 text-xs text-muted-foreground">Recipients are populated by the server from the application’s recorded Customer/DSA communication preference. They cannot be manually changed for lead-linked email.</p></div> : <><Input value={to} onChange={e=>setTo(e.target.value)} placeholder="To (email addresses separated by commas)"/><Input value={cc} onChange={e=>setCc(e.target.value)} placeholder="Cc (optional)"/></>}<Input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Subject"/><Textarea value={body} onChange={e=>setBody(e.target.value)} placeholder="Write your message…" className="min-h-64 resize-y"/><div className="space-y-2 rounded-xl border border-dashed p-4"><label className="text-sm font-semibold">Attach documents</label><input type="file" multiple onChange={e=>setAttachments(Array.from(e.target.files??[]))} className="block w-full cursor-pointer text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:font-medium file:text-primary-foreground"/>{attachments.length?<div className="flex flex-wrap gap-2">{attachments.map((file,i)=><span key={i} className="rounded-lg bg-muted px-3 py-1.5 text-xs">{file.name} · {(file.size/1024).toFixed(0)} KB</span>)}</div>:<p className="text-xs text-muted-foreground">Select one or more files to include with your email (up to 10 files).</p>}</div></div>
      <div className="flex justify-between border-t p-4"><span className="self-center text-xs text-muted-foreground">Sending from {activeEmail}</span><Button type="submit" disabled={sending}><Send className="mr-2 size-4"/>{sending?"Sending…":"Send email"}</Button></div>
    </form></div>:null}
  </div>;
}
