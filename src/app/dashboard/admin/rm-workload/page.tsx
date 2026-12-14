"use client";

import * as React from "react";
import { api } from "@/lib/api";
import { PageHeader, ErrorBanner, RefreshButton } from "@/components/dashboard/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type RM = {id:number;name:string;email?:string;status:string;availability_status:string;backup_rm_id:number|null;workload_limit:number;active_cases_count:number};
type Payload = {data:RM[];eligible:{id:number;name:string;active_cases_count:number}[]};

export default function RmWorkloadPage(){
 const [rows,setRows]=React.useState<RM[]>([]),[eligible,setEligible]=React.useState<Payload["eligible"]>([]),[busy,setBusy]=React.useState(false),[error,setError]=React.useState<string|null>(null),[notice,setNotice]=React.useState<string|null>(null);
 const [selected,setSelected]=React.useState(""),[backup,setBackup]=React.useState("none"),[availability,setAvailability]=React.useState("on_leave"),[note,setNote]=React.useState(""),[leaveStartsAt,setLeaveStartsAt]=React.useState(""),[leaveEndsAt,setLeaveEndsAt]=React.useState(""),[targets,setTargets]=React.useState<number[]>([]);
 const load=React.useCallback(async()=>{setError(null);try{const r=await api<Payload>("/rm-workload");setRows(r.data??[]);setEligible(r.eligible??[]);}catch(e){setError(e instanceof Error?e.message:"Unable to load RM workload.");}},[]);
 React.useEffect(()=>{void load();},[load]);
 async function saveAvailability(){if(!selected)return;setBusy(true);setError(null);setNotice(null);try{const result=await api<{message:string;restored?:number;skipped?:number;transferred?:number}>("/rm-workload/"+selected+"/availability",{method:"POST",body:{availability_status:availability,backup_rm_id:backup==="none"?null:Number(backup),leave_starts_at:availability==="on_leave"?(leaveStartsAt||null):null,leave_ends_at:availability==="on_leave"?(leaveEndsAt||null):null,note}});const detail=availability==="available"?` Restored: ${result.restored??0} active leads; skipped: ${result.skipped??0} (closed or reassigned).`:` Transferred: ${result.transferred??0} active leads.`;setNotice((result.message??"Availability updated.")+detail);setNote("");await load();}catch(e){setError(e instanceof Error?e.message:"Could not update availability.");}finally{setBusy(false);}}
 async function balance(){if(targets.length===0)return;setBusy(true);try{await api("/rm-workload/balance",{method:"POST",body:{target_rm_ids:targets,reason:"Admin workload balancing"}});await load();}catch(e){setError(e instanceof Error?e.message:"Could not balance workload.");}finally{setBusy(false);}}
 return <div className="space-y-5">
  <PageHeader title="RM Workload & Leave Management" description="Monitor active cases, set RM availability and transfer cases without breaking their case history." actions={<RefreshButton onClick={()=>void load()} pending={busy}/>}/>
  {error?<ErrorBanner message={error} onRetry={()=>void load()}/>:null}{notice?<div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">{notice}</div>:null}
  <div className="grid gap-3 sm:grid-cols-3"><Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Relationship Managers</p><p className="mt-1 text-2xl font-semibold">{rows.length}</p></CardContent></Card><Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Available RMs</p><p className="mt-1 text-2xl font-semibold">{eligible.length}</p></CardContent></Card><Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Active cases</p><p className="mt-1 text-2xl font-semibold">{rows.reduce((n,r)=>n+r.active_cases_count,0)}</p></CardContent></Card></div>
  <Card><CardContent className="space-y-4 p-4"><div><h2 className="font-semibold">Mark RM on leave / unavailable</h2><p className="text-sm text-muted-foreground">On leave: transfer only ongoing cases. On return: restore eligible ongoing cases to the original RM. Closed leads and cases reassigned manually while the RM was away are not moved back. Repeating the leave action reuses the same transfer batch.</p></div>
   <div className="grid gap-3 md:grid-cols-2"><Select value={selected} onValueChange={setSelected}><SelectTrigger><SelectValue placeholder="Select RM"/></SelectTrigger><SelectContent>{rows.map(r=><SelectItem key={r.id} value={String(r.id)}>{r.name} · {r.active_cases_count} active</SelectItem>)}</SelectContent></Select>
    <Select value={availability} onValueChange={setAvailability}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="on_leave">On leave</SelectItem><SelectItem value="unavailable">Unavailable</SelectItem><SelectItem value="available">Available</SelectItem></SelectContent></Select>
    <Select value={backup} onValueChange={setBackup}><SelectTrigger><SelectValue placeholder="Backup RM (optional)"/></SelectTrigger><SelectContent><SelectItem value="none">Auto-distribute among available RMs</SelectItem>{eligible.filter(r=>String(r.id)!==selected).map(r=><SelectItem key={r.id} value={String(r.id)}>{r.name} · {r.active_cases_count} active</SelectItem>)}</SelectContent></Select>
    {availability==="on_leave"?<><div className="space-y-1"><label className="text-xs text-muted-foreground">Leave start date</label><Input type="date" value={leaveStartsAt} onChange={e=>setLeaveStartsAt(e.target.value)}/></div><div className="space-y-1"><label className="text-xs text-muted-foreground">Expected return date (optional)</label><Input type="date" value={leaveEndsAt} min={leaveStartsAt||undefined} onChange={e=>setLeaveEndsAt(e.target.value)}/></div></>:null}
   <Input value={note} onChange={e=>setNote(e.target.value)} placeholder="Leave reason / transfer note"/>
   </div><Button disabled={!selected||busy} onClick={()=>void saveAvailability()}>{busy?"Saving…":availability==="available"?"Mark available & restore ongoing leads":"Update availability & transfer ongoing leads"}</Button>
  </CardContent></Card>
  <Card><CardContent className="space-y-4 p-4"><div><h2 className="font-semibold">Workload balancing</h2><p className="text-sm text-muted-foreground">Distribute existing active cases equally among selected available RMs. This runs only when Admin confirms it; new-case balancing does not move ongoing cases.</p></div>
   <div className="grid gap-2 sm:grid-cols-2">{eligible.map(r=><label key={r.id} className="flex items-center gap-2 rounded-lg border p-3 text-sm"><input type="checkbox" checked={targets.includes(r.id)} onChange={e=>setTargets(v=>e.target.checked?[...v,r.id]:v.filter(x=>x!==r.id))}/><span className="flex-1">{r.name}</span><Badge variant="secondary">{r.active_cases_count} cases</Badge></label>)}</div>
   <Button variant="outline" disabled={busy||targets.length===0} onClick={()=>void balance()}>Balance all assigned active cases</Button>
  </CardContent></Card>
  <Card><CardContent className="p-4"><h2 className="mb-3 font-semibold">RM workload</h2><div className="space-y-2">{rows.map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"><div><p className="font-medium">{r.name}</p><p className="text-xs text-muted-foreground">{r.email??"No email"} · Limit {r.workload_limit}</p></div><div className="flex items-center gap-2"><Badge variant={r.availability_status==="available"?"secondary":"destructive"}>{r.availability_status.replace("_"," ")}</Badge><Badge>{r.active_cases_count} active cases</Badge></div></div>)}</div></CardContent></Card>
 </div>;
}
