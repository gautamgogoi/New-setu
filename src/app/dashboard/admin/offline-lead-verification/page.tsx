"use client";

import * as React from "react";
import { api, type Paginated } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, SectionCard, ErrorBanner, StatusBadge } from "@/components/dashboard/shared";

type Lead = { id:number; customer_name:string; customer_mobile:string; external_reference:string; eligible_amount:string; commission_amount:string; status:string; notes:string|null; partner?:{business_name:string;partner_code:string}; service?:{name:string}; };
export default function OfflineLeadVerificationPage() {
 const [rows,setRows]=React.useState<Lead[]>([]); const [status,setStatus]=React.useState("PENDING"); const [search,setSearch]=React.useState(""); const [selected,setSelected]=React.useState<number|null>(null); const [amount,setAmount]=React.useState(""); const [remarks,setRemarks]=React.useState(""); const [error,setError]=React.useState("");
 const load=React.useCallback(async()=>{try{const r=await api<Paginated<Lead>>("/admin/referrals/offline-leads?per_page=100"+(status?"&status="+status:"")+(search?"&search="+encodeURIComponent(search):""));setRows(r.data);}catch(e){setError(e instanceof Error?e.message:"Unable to load verification queue.");}},[status,search]);
 React.useEffect(()=>{void load();},[load]);
 const act=async(id:number,action:"review"|"verify"|"reject"|"approve")=>{setError("");try{await api(action==="approve"?"/admin/referrals/conversions/"+id+"/approve":"/admin/referrals/offline-leads/"+id+"/"+action,{method:"POST",body:action==="verify"?{eligible_amount:amount,notes:remarks}:action==="reject"?{reason:remarks}:{notes:remarks}});setSelected(null);setRemarks("");await load();}catch(e){setError(e instanceof Error?e.message:"Action failed.");}};
 return <div className="space-y-6">
 <PageHeader title="Offline Lead Verification" description="Review proof, record a decision, and credit commission only after verified approval." />
 {error?<ErrorBanner message={error}/>:null}
 <SectionCard title="Verification queue">
 <div className="mb-4 flex flex-wrap gap-2"><Input placeholder="Search customer, mobile or reference" value={search} onChange={e=>setSearch(e.target.value)} className="max-w-sm"/><select value={status} onChange={e=>setStatus(e.target.value)} className="h-10 rounded-md border bg-background px-3"><option value="">All statuses</option><option>PENDING</option><option>UNDER_REVIEW</option><option>CONVERTED</option><option>REJECTED</option><option>COMMISSION_APPROVED</option></select><Button variant="outline" onClick={()=>void load()}>Refresh</Button></div>
 <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-2">Customer</th><th className="p-2">Partner</th><th className="p-2">Service / Ref</th><th className="p-2">Status</th><th className="p-2">Action</th></tr></thead><tbody>
 {rows.map(l=><tr key={l.id} className="border-b"><td className="p-2">{l.customer_name}<div className="text-xs text-muted-foreground">{l.customer_mobile}</div></td><td className="p-2">{l.partner?.business_name ?? l.partner?.partner_code ?? "—"}</td><td className="p-2">{l.service?.name ?? "—"}<div className="text-xs text-muted-foreground">{l.external_reference}</div></td><td className="p-2"><StatusBadge status={l.status}/></td><td className="p-2"><Button size="sm" variant="outline" onClick={()=>{setSelected(l.id);setAmount(l.eligible_amount??"0");setRemarks(l.notes??"");}}>Review</Button></td></tr>)}
 {!rows.length?<tr><td colSpan={5} className="p-4 text-muted-foreground">No matching offline leads.</td></tr>:null}
 </tbody></table></div>
 </SectionCard>
 {selected!==null?<SectionCard title={"Review lead #"+selected} description="Verify the supporting evidence before approving.">
 <div className="grid gap-3 md:grid-cols-2"><label className="grid gap-1 text-sm">Verified eligible amount<Input type="number" min="0" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)}/></label><label className="grid gap-1 text-sm">Remarks / rejection reason<Input value={remarks} onChange={e=>setRemarks(e.target.value)}/></label></div>
 <div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" onClick={()=>void act(selected,"review")}>Mark under review</Button><Button disabled={!remarks.trim()||!amount} onClick={()=>void act(selected,"verify")}>Verify lead</Button><Button variant="destructive" disabled={remarks.trim().length<3} onClick={()=>void act(selected,"reject")}>Reject lead</Button><Button variant="ghost" onClick={()=>setSelected(null)}>Cancel</Button></div>
 {rows.find(x=>x.id===selected)?.status==="CONVERTED"?<Button onClick={()=>void act(selected,"approve")}>Approve & credit commission</Button>:null}
 <p className="mt-3 text-xs text-muted-foreground">Pending, under-review and rejected leads cannot be credited. Approval uses the existing idempotent Commission Wallet credit flow.</p>
 </SectionCard>:null}
 </div>;
}
