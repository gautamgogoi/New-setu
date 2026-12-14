"use client";

import * as React from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { PageHeader, SectionCard, ErrorBanner, EmptyState, RefreshButton } from "@/components/dashboard/shared";
import { KeyRound, Plus } from "lucide-react";

type EligibleUser = {id:number;name:string;email:string;status?:string};
type MailboxMapping = {id:number;user_id:number;email_address:string;mailbox_resource_id:string;is_active:boolean;name:string;status?:string};
type AuditEntry = {id:number;user_id?:number;mailbox_email:string;event:string;metadata?:unknown;ip_address?:string;created_at:string};

export default function MailSettingsPage() {
  const { hasRole, can } = useAuth();
  const isSuperAdmin = hasRole("super_admin");
  const canManage = isSuperAdmin || can("mailboxes.manage");
  const [configured,setConfigured] = React.useState(false);
  const [baseUrl,setBaseUrl] = React.useState("https://api.mail.hostinger.com");
  const [token,setToken] = React.useState("");
  const [tokenHint,setTokenHint] = React.useState("");
  const [saving,setSaving] = React.useState(false);
  const [users,setUsers] = React.useState<EligibleUser[]>([]);
  const [mappings,setMappings] = React.useState<MailboxMapping[]>([]);
  const [audit,setAudit] = React.useState<AuditEntry[]>([]);
  const [selectedUser,setSelectedUser] = React.useState("");
  const [resourceId,setResourceId] = React.useState("");
  const [active,setActive] = React.useState(true);
  const [loading,setLoading] = React.useState(true);
  const [error,setError] = React.useState<string|null>(null);

  const load = React.useCallback(async()=>{
    setLoading(true);setError(null);
    try {
      const [settings,eligible,linked,logs] = await Promise.all([
        isSuperAdmin ? api<{data:{configured:boolean;base_url:string;token_hint?:string}}>("/admin/mailboxes/settings") : Promise.resolve({data:{configured:false,base_url:"https://api.mail.hostinger.com",token_hint:""}}),
        api<{data:EligibleUser[]}>("/admin/mailboxes/eligible-users"),
        api<{data:MailboxMapping[]}>("/admin/mailboxes/mappings"),
        api<{data:AuditEntry[]}>("/admin/mailboxes/audit?per_page=30")
      ]);
      setConfigured(settings.data.configured);setBaseUrl(settings.data.base_url||"https://api.mail.hostinger.com");setTokenHint(settings.data.token_hint||"");
      setUsers(eligible.data||[]);setMappings(linked.data||[]);setAudit(logs.data||[]);
      if(!selectedUser && eligible.data?.length) setSelectedUser(String(eligible.data[0].id));
    } catch(e) { setError(e instanceof Error?e.message:"Could not load mail settings"); }
    finally { setLoading(false); }
  },[selectedUser,isSuperAdmin]);

  React.useEffect(()=>{void load();},[load]);

  const saveProvider = async(e:React.FormEvent)=>{
    e.preventDefault();
    if(!token.trim()){toast.error("Enter the Hostinger Mail API token.");return;}
    setSaving(true);
    try {
      await api("/admin/mailboxes/settings",{method:"PUT",body:{api_token:token.trim(),base_url:baseUrl.trim()}});
      setToken("");toast.success("Mail provider credentials saved securely.");await load();
    } catch(err){toast.error(err instanceof Error?err.message:"Could not save provider settings");}
    finally{setSaving(false);}
  };

  const linkMailbox = async(e:React.FormEvent)=>{
    e.preventDefault();
    if(!selectedUser||!resourceId.trim()){toast.error("Select an employee and enter the Hostinger mailbox resource ID.");return;}
    setSaving(true);
    try {
      await api("/admin/mailboxes/mappings",{method:"POST",body:{user_id:Number(selectedUser),mailbox_resource_id:resourceId.trim(),is_active:active}});
      setResourceId("");toast.success("Mailbox assigned to employee.");await load();
    } catch(err){toast.error(err instanceof Error?err.message:"Could not assign mailbox");}
    finally{setSaving(false);}
  };

  const setMailboxActive = async(m:MailboxMapping,next:boolean)=>{
    try {
      await api("/admin/mailboxes/mappings",{method:"POST",body:{user_id:m.user_id,mailbox_resource_id:m.mailbox_resource_id,is_active:next}});
      toast.success(next?"Mailbox access activated":"Mailbox access suspended");await load();
    } catch(err){toast.error(err instanceof Error?err.message:"Could not update mailbox");}
  };

  return <div className="space-y-6">
    <PageHeader title="Mail Settings" description="Configure Hostinger email integration, assign official mailboxes and review access activity." actions={<RefreshButton onClick={()=>void load()} pending={loading}/>}/>
    {error?<ErrorBanner message={error} onRetry={()=>void load()}/>:null}
    <SectionCard title="Hostinger Email Provider" description="The API token is encrypted before storage and is never displayed again.">
      <div className="mb-4 flex items-center gap-3 rounded-xl border p-3">
        <div className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><KeyRound className="size-5"/></div>
        <div className="min-w-0 flex-1"><div className="font-medium">Hostinger Mail API</div><div className="text-xs text-muted-foreground">{configured?"Credentials configured": "Provider credentials required"}</div></div>
        <Badge variant={configured?"default":"secondary"}>{configured?"Connected credentials":"Not configured"}</Badge>
      </div>
      {isSuperAdmin ? <form onSubmit={saveProvider} className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2"><Label>API base URL</Label><Input value={baseUrl} onChange={e=>setBaseUrl(e.target.value)} placeholder="https://api.mail.hostinger.com"/></div>
        <div className="space-y-2"><Label>Hostinger Mail API token</Label><Input type="password" autoComplete="new-password" value={token} onChange={e=>setToken(e.target.value)} placeholder={configured?"Enter a new token to rotate credentials":"Paste the API token"}/><p className="text-xs text-muted-foreground">{tokenHint ? "Stored token hint: " + tokenHint + ". " : ""}A new token is required to update credentials.</p></div>
        <div className="md:col-span-2"><Button type="submit" disabled={saving}>{saving?"Saving…":"Save provider credentials"}</Button></div>
      </form>:<p className="text-sm text-muted-foreground">Only the designated Super Admin can change provider credentials.</p>}
    </SectionCard>

    <SectionCard title="Employee mailbox assignment" description="Create the mailbox in Hostinger hPanel first, then link its mailbox resource ID to the employee account.">
      <form onSubmit={linkMailbox} className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <div className="space-y-2"><Label>Employee account</Label><select className="h-11 w-full rounded-md border bg-background px-3 text-sm" value={selectedUser} onChange={e=>setSelectedUser(e.target.value)}><option value="">Select employee</option>{users.map(u=><option key={u.id} value={u.id}>{u.name} · {u.email}</option>)}</select></div>
        <div className="space-y-2"><Label>Hostinger mailbox resource ID</Label><Input value={resourceId} onChange={e=>setResourceId(e.target.value)} placeholder="e.g. ACxxxxxxxx"/></div>
        <Button type="submit" disabled={saving||!canManage}><Plus className="mr-2 size-4"/>Assign mailbox</Button>
        <div className="flex items-center gap-2 md:col-span-3"><Switch checked={active} onCheckedChange={setActive}/><Label>Activate mailbox access immediately</Label></div>
      </form>
      {!canManage?<p className="mt-3 text-xs text-muted-foreground">Mailbox assignments require the mailbox management permission.</p>:null}
      <div className="mt-5 overflow-x-auto">
        {mappings.length===0?<EmptyState title="No employee mailboxes linked" description="Link an existing Hostinger mailbox to an official employee account."/>:
          <table className="w-full min-w-[650px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-3">Employee</th><th className="p-3">Official email</th><th className="p-3">Mailbox resource</th><th className="p-3">Access</th><th className="p-3">Action</th></tr></thead><tbody>{mappings.map(m=><tr key={m.id} className="border-b last:border-0"><td className="p-3 font-medium">{m.name}</td><td className="p-3">{m.email_address}</td><td className="p-3 font-mono text-xs">{m.mailbox_resource_id}</td><td className="p-3"><Badge variant={m.is_active?"default":"secondary"}>{m.is_active?"Active":"Suspended"}</Badge></td><td className="p-3"><Button variant="outline" size="sm" disabled={!canManage} onClick={()=>void setMailboxActive(m,!m.is_active)}>{m.is_active?"Suspend":"Activate"}</Button></td></tr>)}</tbody></table>}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Employee accounts must use their own @setuserve.com email address. The application verifies the signed-in user's address against the assigned mailbox.</p>
    </SectionCard>

    <SectionCard title="Mailbox access audit" description="Recent mailbox and administrator actions.">
      {audit.length===0?<EmptyState title="No mailbox activity yet" description="Mailbox access events will appear here after employees use their accounts."/>:
        <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-3">Mailbox</th><th className="p-3">Event</th><th className="p-3">IP address</th><th className="p-3">Date</th></tr></thead><tbody>{audit.map(a=><tr key={a.id} className="border-b last:border-0"><td className="p-3">{a.mailbox_email}</td><td className="p-3">{a.event}</td><td className="p-3">{a.ip_address||"—"}</td><td className="p-3">{new Date(a.created_at).toLocaleString()}</td></tr>)}</tbody></table></div>}
    </SectionCard>
  </div>;
}
