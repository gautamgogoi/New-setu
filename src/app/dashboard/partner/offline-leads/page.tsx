"use client";

import * as React from "react";
import { api, type Paginated } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, SectionCard, ErrorBanner, LoadingBlock, StatusBadge } from "@/components/dashboard/shared";

type Setting = { setting_id: number; service_name: string; provider_name: string };
type Lead = { id: number; customer_name: string; customer_mobile: string; external_reference: string; status: string; notes: string | null; created_at: string; commission_amount: string };

export default function OfflineLeadsPage() {
  const [services, setServices] = React.useState<Setting[]>([]);
  const [leads, setLeads] = React.useState<Lead[]>([]);
  const [service, setService] = React.useState("");
  const [name, setName] = React.useState("");
  const [mobile, setMobile] = React.useState("");
  const [reference, setReference] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [s, l] = await Promise.all([
        api<{data: Setting[]}>("/partner/marketplace/referral-services"),
        api<Paginated<Lead>>("/partner/marketplace/offline-leads"),
      ]);
      setServices(s.data); setLeads(l.data);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load offline leads."); }
    finally { setLoading(false); }
  }, []);
  React.useEffect(() => { void load(); }, [load]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) { setError("Upload application proof (PDF, JPG or PNG)."); return; }
    const body = new FormData();
    body.append("service_referral_setting_id", service);
    body.append("customer_name", name);
    body.append("customer_mobile", mobile);
    if (reference) body.append("external_reference", reference);
    if (amount) body.append("eligible_amount", amount);
    if (notes) body.append("notes", notes);
    body.append("evidence", file);
    setLoading(true); setError("");
    try {
      await api("/partner/marketplace/offline-leads", { method: "POST", formData: body });
      setName(""); setMobile(""); setReference(""); setAmount(""); setNotes(""); setFile(null);
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Lead submission failed."); }
    finally { setLoading(false); }
  };

  return <div className="space-y-6">
    <PageHeader title="Offline Lead Tracking" description="Submit an externally completed application with proof. Commission is only eligible after admin verification." />
    {error ? <ErrorBanner message={error} /> : null}
    <SectionCard title="Add offline lead" description="Do not submit duplicate provider references. Evidence is stored privately.">
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-1 text-sm">Service / Provider
          <select required value={service} onChange={e=>setService(e.target.value)} className="h-10 rounded-md border bg-background px-3">
            <option value="">Select service</option>{services.map(s=><option key={s.setting_id} value={s.setting_id}>{s.service_name} — {s.provider_name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Customer name<Input required value={name} onChange={e=>setName(e.target.value)} /></label>
        <label className="grid gap-1 text-sm">Customer mobile<Input required value={mobile} onChange={e=>setMobile(e.target.value)} /></label>
        <label className="grid gap-1 text-sm">Provider application/reference ID<Input value={reference} onChange={e=>setReference(e.target.value)} /></label>
        <label className="grid gap-1 text-sm">Eligible amount (if known)<Input type="number" min="0" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} /></label>
        <label className="grid gap-1 text-sm">Remarks<Input value={notes} onChange={e=>setNotes(e.target.value)} /></label>
        <label className="grid gap-1 text-sm md:col-span-2">Application proof (PDF/JPG/PNG, max 10 MB)<input required type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e=>setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm" /></label>
        <div><Button type="submit" disabled={loading || !service}>{loading ? "Submitting…" : "Submit for verification"}</Button></div>
      </form>
    </SectionCard>
    <SectionCard title="My submitted leads" description="Pending and under-review leads do not earn commission.">
      {loading && !leads.length ? <LoadingBlock label="Loading leads…" /> : null}
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-2">Customer</th><th className="p-2">Reference</th><th className="p-2">Status</th><th className="p-2">Commission</th></tr></thead><tbody>
      {leads.map(l=><tr key={l.id} className="border-b"><td className="p-2">{l.customer_name}<div className="text-xs text-muted-foreground">{l.customer_mobile}</div></td><td className="p-2">{l.external_reference}</td><td className="p-2"><StatusBadge status={l.status} /></td><td className="p-2">{l.commission_amount ?? "—"}</td></tr>)}
      {!leads.length && !loading ? <tr><td colSpan={4} className="p-4 text-muted-foreground">No offline leads submitted yet.</td></tr> : null}
      </tbody></table></div>
    </SectionCard>
  </div>;
}
