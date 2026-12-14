"use client";
import * as React from "react";
import {api} from "@/lib/api";
import {Button} from "@/components/ui/button";
import {Card,CardContent} from "@/components/ui/card";
import {Input} from "@/components/ui/input";
import {Badge} from "@/components/ui/badge";
import {ErrorBanner,PageHeader,RefreshButton} from "@/components/dashboard/shared";
type Mapping={id:number;user_id:number;email_address:string;mailbox_resource_id:string;is_active:boolean;name:string};
type UserOption={id:number;name:string;email:string};
export default function AdminMailboxesPage(){
 const [rows,setRows]=React.useState<Mapping[]>([]),[users,setUsers]=React.useState<UserOption[]>([]),[userId,setUserId]=React.useState(""),[resourceId,setResourceId]=React.useState(""),[error,setError]=React.useState<string|null>(null),[saving,setSaving]=React.useState(false),[loading,setLoading]=React.useState(true);
 const load=React.useCallback(async()=>{setLoading(true);setError(null);try{const [m,u]=await Promise.all([api<{data:Mapping[]}>("/admin/mailboxes/mappings"),api<{data:UserOption[]}>("/admin/mailboxes/eligible-users")]);setRows(m.data??[]);setUsers(u.data??[]);}catch(e){setError(e instanceof Error?e.message:"Unable to load mailbox mappings.");}finally{setLoading(false);}},[]);
 React.useEffect(()=>{void load();},[load]);
 async function save(e:React.FormEvent){e.preventDefault();setSaving(true);setError(null);try{await api("/admin/mailboxes/mappings",{method:"POST",body:{user_id:Number(userId),mailbox_resource_id:resourceId,is_active:true}});setUserId("");setResourceId("");await load();}catch(e){setError(e instanceof Error?e.message:"Unable to link mailbox.");}finally{setSaving(false);}}
 return <div className="space-y-5"><PageHeader title="Official Mailboxes" description="Link Hostinger mailbox resource IDs to official SetuServe accounts." actions={<RefreshButton onClick={()=>void load()} pending={loading}/>}/>{error?<ErrorBanner message={error} onRetry={()=>void load()}/>:null}
 <Card><CardContent className="p-5"><form onSubmit={save} className="grid gap-3 md:grid-cols-[1fr_1fr_auto]"><div><label className="mb-1 block text-sm font-medium">Official user</label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={userId} onChange={e=>setUserId(e.target.value)} required><option value="">Select official account</option>{users.map(u=><option key={u.id} value={u.id}>{u.name} · {u.email}</option>)}</select></div><div><label className="mb-1 block text-sm font-medium">Hostinger mailbox resource ID</label><Input value={resourceId} onChange={e=>setResourceId(e.target.value)} placeholder="Paste resource ID" required/></div><div className="flex items-end"><Button type="submit" disabled={saving||!userId||!resourceId}>{saving?"Saving…":"Link mailbox"}</Button></div></form><p className="mt-3 text-xs text-muted-foreground">Links an existing Hostinger mailbox. This does not create a mailbox or change its password.</p></CardContent></Card>
 <Card><CardContent className="divide-y p-0">{rows.map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-medium">{row.name}</p><p className="text-sm text-muted-foreground">{row.email_address}</p><p className="font-mono text-xs text-muted-foreground">{row.mailbox_resource_id}</p></div><Badge variant={row.is_active?"default":"secondary"}>{row.is_active?"Active":"Inactive"}</Badge></div>)}{!loading&&rows.length===0?<p className="p-6 text-center text-sm text-muted-foreground">No mailboxes linked yet.</p>:null}</CardContent></Card></div>;
}
