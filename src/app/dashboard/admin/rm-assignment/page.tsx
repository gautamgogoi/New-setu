"use client";

import * as React from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RefreshButton } from "@/components/dashboard/shared";

type Rule = { id:number; scope_type:"category"|"product"; scope_id:number; relationship_manager_id:number; is_active:boolean; rm_name?:string|null; rm_code?:string|null };
type Payload = { categories:{id:number;name:string}[]; products:{id:number;name:string;service_id:number}[]; relationship_managers:{id:number;user_id:number;name:string;rm_code?:string}[]; rules:Rule[] };

export default function RmAssignmentRulesPage() {
 const [data,setData]=React.useState<Payload|null>(null);
 const [scope,setScope]=React.useState<"category"|"product">("category");
 const [scopeId,setScopeId]=React.useState("");
 const [rmId,setRmId]=React.useState("");
 const [busy,setBusy]=React.useState(false);
 const load=React.useCallback(async()=>{try{setData(await api<Payload>("/admin/rm-assignment-rules"));}catch(e){toast.error(e instanceof Error?e.message:"Could not load RM rules");}},[]);
 React.useEffect(()=>{void load();},[load]);
 const options=scope==="category"?data?.categories??[]:data?.products??[];
 const save=async()=>{
  if(!scopeId||!rmId){toast.error("Select a category/product and an RM.");return;}
  setBusy(true);
  try{await api("/admin/rm-assignment-rules",{method:"POST",body:{scope_type:scope,scope_id:Number(scopeId),relationship_manager_id:Number(rmId),is_active:true}});toast.success("Assignment rule saved");setScopeId("");setRmId("");await load();}
  catch(e){toast.error(e instanceof Error?e.message:"Could not save rule");}finally{setBusy(false);}
 };
 const disable=async(id:number)=>{try{await api("/admin/rm-assignment-rules/"+id,{method:"DELETE"});toast.success("Rule disabled");await load();}catch(e){toast.error(e instanceof Error?e.message:"Could not disable rule");}};
 const title=(r:Rule)=>r.scope_type==="category"?(data?.categories.find(x=>x.id===r.scope_id)?.name??("Category #"+r.scope_id)):(data?.products.find(x=>x.id===r.scope_id)?.name??("Product #"+r.scope_id));
 return <div className="space-y-6">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold">RM Assignment Rules</h1><p className="text-sm text-muted-foreground mt-1">Route each new application to the RM responsible for its product or category.</p></div><RefreshButton onClick={()=>void load()} pending={!data}/></div>
  <Card><CardContent className="grid gap-4 p-5 md:grid-cols-4 md:items-end">
   <div className="space-y-2"><Label>Rule type</Label><Select value={scope} onValueChange={(v)=>{setScope(v as "category"|"product");setScopeId("");}}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="category">Category</SelectItem><SelectItem value="product">Specific product</SelectItem></SelectContent></Select></div>
   <div className="space-y-2"><Label>{scope==="category"?"Category":"Product"}</Label><Select value={scopeId} onValueChange={setScopeId}><SelectTrigger><SelectValue placeholder={"Select "+scope}/></SelectTrigger><SelectContent>{options.map(o=><SelectItem key={o.id} value={String(o.id)}>{o.name}</SelectItem>)}</SelectContent></Select></div>
   <div className="space-y-2"><Label>Relationship Manager</Label><Select value={rmId} onValueChange={setRmId}><SelectTrigger><SelectValue placeholder="Select RM"/></SelectTrigger><SelectContent>{(data?.relationship_managers??[]).map(r=><SelectItem key={r.id} value={String(r.id)}>{r.name}{r.rm_code?" · "+r.rm_code:""}</SelectItem>)}</SelectContent></Select></div>
   <Button onClick={()=>void save()} disabled={busy||!data}>{busy?"Saving…":"Save assignment rule"}</Button>
  </CardContent></Card>
  <Card><CardContent className="p-5"><h2 className="font-semibold mb-4">Configured rules</h2>{!data?.rules.length?<p className="text-sm text-muted-foreground">No rules configured. Applications will remain in the unassigned queue until a rule is added.</p>:<div className="space-y-3">{data.rules.map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"><div><p className="font-medium">{title(r)}</p><p className="text-xs text-muted-foreground">{r.scope_type==="product"?"Product-specific override":"Category default"} · {r.rm_name??r.rm_code??"RM"} · {r.is_active?"Active":"Disabled"}</p></div>{r.is_active?<Button variant="outline" size="sm" onClick={()=>void disable(r.id)}>Disable</Button>:<span className="text-xs text-muted-foreground">Disabled</span>}</div>)}</div>}</CardContent></Card>
  <p className="text-xs text-muted-foreground">Priority: product-specific rule first, then category rule, then the partner's existing assigned RM. If none is available, the lead stays in the administrator review queue. Changing rules affects new applications only; existing leads are not reassigned.</p>
 </div>;
}
