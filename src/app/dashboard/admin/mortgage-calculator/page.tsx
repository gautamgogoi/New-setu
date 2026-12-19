"use client";

import * as React from "react";
import Link from "next/link";
import { Calculator, FileDown, FolderOpen, Plus, Printer, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/shared";

type Obligation = { id: number; name: string; emi: string; excludeFromComparison: boolean };
type Applicant = { id: number; name: string; relation: string; mobile: string; incomeType: "Salaried" | "Self-employed"; salaryMonths: string[]; rentIncome: string; otherIncome: string; incomeOne: string; incomeTwo: string; obligations: Obligation[] };
type Transfer = { fromId: number; toId: number; amount: number };
type SavedMortgageCalculation = { id: string; title: string; savedAt: string; mode: string; bank: string; otherBank: string; loanType: string; product: "Retail" | "MSME"; msmeFoir: string; rate: string; tenure: string; applicants: Applicant[]; summary: { eligibleLoan: number; estimatedEmi: number; applicantCount: number } };
const SAVED_CALCULATIONS_KEY = "scorecare:mortgage-calculations:v1";
const BANKS = ["State Bank of India", "HDFC Bank", "ICICI Bank", "Axis Bank", "Punjab National Bank", "Bank of Baroda", "Canara Bank", "Union Bank of India", "Assam Gramin Vikash Bank", "Piramal Finance", "Other / Not Listed"];
const LOAN_TYPES = ["Home Loan", "Loan Against Property (LAP)", "Commercial Property Loan", "Mortgage Balance Transfer", "Mortgage Balance Transfer + Top-up"];
const fieldClass = "h-11 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
const labelClass = "mb-1.5 block text-sm font-medium text-foreground";
const makeApplicant = (id: number, relation: string): Applicant => ({ id, name: "", relation, mobile: "", incomeType: "Salaried", salaryMonths: Array(6).fill(""), rentIncome: "", otherIncome: "", incomeOne: "", incomeTwo: "", obligations: [] });
function financialYears() {
  const now = new Date();
  const start = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  const fy = (year: number) => `${year}-${String(year + 1).slice(-2)}`;
  return [fy(start - 2), fy(start - 1)];
}
function money(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number.isFinite(value) ? value : 0);
}
function principalFromEmi(emi: number, annualRate: number, months: number) {
  if (emi <= 0 || months <= 0) return 0;
  const r = annualRate / 1200;
  return r === 0 ? emi * months : emi * (1 - Math.pow(1 + r, -months)) / r;
}
function emiForPrincipal(principal: number, annualRate: number, months: number) {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRate / 1200;
  if (r === 0) return principal / months;
  const factor = Math.pow(1 + r, months);
  return principal * r * factor / (factor - 1);
}

export default function MortgageLoanCalculatorPage() {
  const years = React.useMemo(() => financialYears(), []);
  const [bank, setBank] = React.useState(BANKS[0]);
  const [otherBank, setOtherBank] = React.useState("");
  const [loanType, setLoanType] = React.useState(LOAN_TYPES[1]);
  const [product, setProduct] = React.useState<"Retail" | "MSME">("Retail");
  const [msmeFoir, setMsmeFoir] = React.useState("50");
  const [rate, setRate] = React.useState("10.5");
  const [tenure, setTenure] = React.useState("15");
  const [applicants, setApplicants] = React.useState<Applicant[]>([makeApplicant(1, "Primary Applicant")]);
  const [printMode, setPrintMode] = React.useState<string | null>(null);
  const [savedCount, setSavedCount] = React.useState(0);

  const updateApplicant = (id: number, patch: Partial<Applicant>) =>
    setApplicants((all) => all.map((a) => a.id === id ? { ...a, ...patch } : a));
  const addApplicant = () => setApplicants((all) => [...all, makeApplicant(Math.max(0, ...all.map((a) => a.id)) + 1, "Co-applicant")]);
  const removeApplicant = (id: number) => {
    if (applicants.length <= 1) return toast.error("At least one applicant is required.");
    setApplicants((all) => all.filter((a) => a.id !== id));
  };
  const addObligation = (id: number, name: string, emi: string) => {
    if (!name.trim() || !(Number(emi) > 0)) return toast.error("Enter a loan name and a valid monthly EMI.");
    updateApplicant(id, { obligations: [...(applicants.find((a) => a.id === id)?.obligations ?? []), { id: Date.now(), name: name.trim(), emi, excludeFromComparison: false }] });
  };
  const selectedBank = bank === "Other / Not Listed" ? (otherBank.trim() || "Other / Not Listed") : bank;
  const annualRate = Math.max(0, Number(rate) || 0);
  const months = Math.max(0, Math.floor(Number(tenure) || 0) * 12);

  const baseMonthlyIncome = (a: Applicant) => (a.incomeType || "Self-employed") === "Salaried"
    ? (a.salaryMonths || []).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0) / 6
    : (Math.max(0, Number(a.incomeOne) || 0) + Math.max(0, Number(a.incomeTwo) || 0)) / 24;
  const totalEligibleIncome = (a: Applicant) => baseMonthlyIncome(a) + Math.max(0, Number(a.rentIncome) || 0) + Math.max(0, Number(a.otherIncome) || 0);
  const combinedAverageMonthlyIncome = applicants.reduce((sum, a) => sum + totalEligibleIncome(a), 0);

  // Piramal Finance uses a fixed 60% Retail FOIR; other banks use the combined-income tier.
  const retailFoir = bank === "Piramal Finance" ? 60 : (combinedAverageMonthlyIncome > 75000 ? 60 : 50);

  const assessed = applicants.map((a) => {
    const first = Math.max(0, Number(a.incomeOne) || 0);
    const second = Math.max(0, Number(a.incomeTwo) || 0);
    const combinedIncome = first + second;
    const averageAnnual = combinedIncome / 2;
    const itrAverageMonthly = averageAnnual / 12;
    const salaryTotal = (a.salaryMonths || []).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);
    const salaryAverageMonthly = salaryTotal / 6;
    const baseIncomeMonthly = (a.incomeType || "Self-employed") === "Salaried" ? salaryAverageMonthly : itrAverageMonthly;
    const rentIncome = Math.max(0, Number(a.rentIncome) || 0);
    const otherIncome = Math.max(0, Number(a.otherIncome) || 0);
    const averageMonthly = baseIncomeMonthly + rentIncome + otherIncome;
    const foir = product === "Retail" ? retailFoir : Math.min(100, Math.max(0, Number(msmeFoir) || 0));
    const cap = averageMonthly * foir / 100;
    const obligations = a.obligations.reduce((sum, o) => sum + Math.max(0, Number(o.emi) || 0), 0);
    const excluded = a.obligations.filter((o) => o.excludeFromComparison).reduce((sum, o) => sum + Math.max(0, Number(o.emi) || 0), 0);
    const comparisonObligations = Math.max(0, obligations - excluded);
    const standaloneAvailable = Math.max(0, cap - obligations);
    const deficit = Math.max(0, obligations - cap);
    const surplus = Math.max(0, cap - obligations);
    return { ...a, obligationItems: a.obligations, first, second, combinedIncome, averageAnnual, itrAverageMonthly, salaryTotal, salaryAverageMonthly, baseIncomeMonthly, rentIncome, otherIncome, averageMonthly, foir, cap, obligations, excluded, comparisonObligations, standaloneAvailable, deficit, surplus };
  });

  // Transfer only unused repayment capacity from one applicant to another applicant's FOIR deficit.
  const remainingSurplus = new Map(assessed.map((a) => [a.id, a.surplus]));
  const transfers: Transfer[] = [];
  for (const recipient of assessed) {
    let deficitLeft = recipient.deficit;
    for (const donor of assessed) {
      if (donor.id === recipient.id || deficitLeft <= 0) continue;
      const donorAvailable = remainingSurplus.get(donor.id) ?? 0;
      const amount = Math.min(deficitLeft, donorAvailable);
      if (amount > 0) {
        transfers.push({ fromId: donor.id, toId: recipient.id, amount });
        remainingSurplus.set(donor.id, donorAvailable - amount);
        deficitLeft -= amount;
      }
    }
  }
  const supportReceived = (id: number) => transfers.filter((t) => t.toId === id).reduce((s, t) => s + t.amount, 0);
  const supportProvided = (id: number) => transfers.filter((t) => t.fromId === id).reduce((s, t) => s + t.amount, 0);
  const netApplicantCapacity = (a: (typeof assessed)[number]) => Math.max(0, a.surplus - supportProvided(a.id));
  const totalIncome = assessed.reduce((s, a) => s + a.averageMonthly, 0);
  const totalCap = assessed.reduce((s, a) => s + a.cap, 0);
  const totalObligations = assessed.reduce((s, a) => s + a.obligations, 0);
  const totalStandaloneCapacity = assessed.reduce((s, a) => s + a.standaloneAvailable, 0);
  const totalDeficit = assessed.reduce((s, a) => s + a.deficit, 0);
  const totalSurplus = assessed.reduce((s, a) => s + a.surplus, 0);
  const combinedAvailable = Math.max(0, totalSurplus - totalDeficit);
  const zeroObligationAvailable = totalCap;
  const selectedExclusionAvailable = Math.max(0, totalCap - assessed.reduce((s, a) => s + a.comparisonObligations, 0));
  const combinedScenarios = [
    { key: "managed", title: "Joint eligibility after obligation management", obligations: totalObligations, available: combinedAvailable, note: "Applicant deficits are covered from other applicants' unused FOIR capacity." },
    { key: "zero", title: "Joint eligibility with zero obligations", obligations: 0, available: zeroObligationAvailable, note: "Illustrative scenario assuming every applicant has zero existing obligations." },
    { key: "exclude", title: "Joint eligibility excluding selected obligations", obligations: assessed.reduce((s, a) => s + a.comparisonObligations, 0), available: selectedExclusionAvailable, note: "Only obligations marked as excluded are omitted from this comparison." },
  ].map((s) => ({ ...s, amount: principalFromEmi(s.available, annualRate, months), emi: emiForPrincipal(principalFromEmi(s.available, annualRate, months), annualRate, months) }));
  const combinedAmount = principalFromEmi(combinedAvailable, annualRate, months);
  const combinedEmi = emiForPrincipal(combinedAmount, annualRate, months);

  const saveCalculation = (mode: string) => {
    if (applicants.some((a) => !a.name.trim())) return toast.error("Enter a name for every applicant before saving.");
    try {
      const existing = JSON.parse(window.localStorage.getItem(SAVED_CALCULATIONS_KEY) || "[]") as SavedMortgageCalculation[];
      const primaryName = applicants[0]?.name?.trim() || "Untitled client";
      const eligibleLoan = mode === "combined" ? combinedAmount : principalFromEmi(assessed.find((a) => String(a.id) === mode)?.standaloneAvailable || 0, annualRate, months);
      const record: SavedMortgageCalculation = { id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()), title: primaryName + " · " + loanType, savedAt: new Date().toISOString(), mode, bank: selectedBank, otherBank, loanType, product, msmeFoir, rate, tenure, applicants: JSON.parse(JSON.stringify(applicants)) as Applicant[], summary: { eligibleLoan, estimatedEmi: mode === "combined" ? combinedEmi : 0, applicantCount: applicants.length } };
      const next = [record, ...existing.filter((item) => item.id !== record.id)];
      window.localStorage.setItem(SAVED_CALCULATIONS_KEY, JSON.stringify(next));
      setSavedCount(next.length);
      toast.success("Calculation saved. You can reopen it from Saved Calculations.");
    } catch { toast.error("Could not save this calculation in this browser."); }
  };

  React.useEffect(() => {
    try {
      const all = JSON.parse(window.localStorage.getItem(SAVED_CALCULATIONS_KEY) || "[]") as SavedMortgageCalculation[];
      setSavedCount(all.length);
      const savedId = new URLSearchParams(window.location.search).get("saved");
      if (!savedId) return;
      const saved = all.find((item) => item.id === savedId);
      if (!saved) { toast.error("Saved calculation was not found in this browser."); return; }
      setBank(BANKS.includes(saved.bank) ? saved.bank : "Other / Not Listed");
      setOtherBank(saved.otherBank || (BANKS.includes(saved.bank) ? "" : saved.bank));
      setLoanType(saved.loanType); setProduct(saved.product); setMsmeFoir(saved.msmeFoir); setRate(saved.rate); setTenure(saved.tenure);
      setApplicants(saved.applicants.map((a) => ({ ...a, obligations: [...(a.obligations || [])] })));
      toast.success("Reopened " + saved.title);
    } catch { toast.error("Saved calculation data could not be read."); }
  }, []);

  const printReport = (mode: string) => {
    if (applicants.some((a) => !a.name.trim())) return toast.error("Enter a name for every applicant before preparing reports.");
    saveCalculation(mode);
    setPrintMode(mode);
    window.setTimeout(async () => { try { if (document.fonts?.ready) await document.fonts.ready; } catch {} window.print(); }, 350);
  };
  React.useEffect(() => {
    const reset = () => setPrintMode(null);
    window.addEventListener("afterprint", reset);
    return () => window.removeEventListener("afterprint", reset);
  }, []);

  const reportHeader = (title: string) => (
    <header className="border-b-2 border-slate-800 pb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ScoreCareLogo />
        <div className="text-right text-xs text-slate-600"><p>{title}</p><p>Generated: {new Date().toLocaleString("en-IN")}</p></div>
      </div>
    </header>
  );

  return (
    <div className="w-full min-w-0 space-y-5 overflow-x-hidden">
      <div className="no-print">
        <PageHeader title="Mortgage Loan Calculator" description="Individual and joint mortgage eligibility with applicant-wise obligation sharing." actions={<><Button asChild variant="outline"><Link href="/dashboard/admin/mortgage-calculator/saved"><FolderOpen className="mr-2 size-4" />Saved calculations ({savedCount})</Link></Button><Button variant="outline" onClick={() => printReport("combined")}><Printer className="mr-2 size-4" />Combined report</Button></>} />
      </div>

      <div className="no-print grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <Card className="no-print">
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Calculator className="size-5" />Loan selection</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div><label className={labelClass}>Select Bank *</label><select className={fieldClass} value={bank} onChange={(e) => setBank(e.target.value)}>{BANKS.map((b) => <option key={b}>{b}</option>)}</select></div>
              {bank === "Other / Not Listed" && <div><label className={labelClass}>Bank name</label><input className={fieldClass} value={otherBank} onChange={(e) => setOtherBank(e.target.value)} placeholder="Enter bank name" /></div>}
              <div><label className={labelClass}>Loan type *</label><select className={fieldClass} value={loanType} onChange={(e) => setLoanType(e.target.value)}>{LOAN_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
              <div><label className={labelClass}>Product *</label><select className={fieldClass} value={product} onChange={(e) => setProduct(e.target.value as "Retail" | "MSME")}><option>Retail</option><option>MSME</option></select></div>
              {product === "MSME" && <div><label className={labelClass}>MSME FOIR / obligation cap (%)</label><input className={fieldClass} type="number" min="0" max="100" value={msmeFoir} onChange={(e) => setMsmeFoir(e.target.value)} /></div>}
              <div><label className={labelClass}>Annual interest rate (%)</label><input className={fieldClass} type="number" min="0" max="50" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} /></div>
              <div><label className={labelClass}>Tenure (years)</label><input className={fieldClass} type="number" min="1" max="40" value={tenure} onChange={(e) => setTenure(e.target.value)} /></div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <div><h2 className="text-lg font-semibold">Applicants ({applicants.length})</h2><p className="text-sm text-muted-foreground">Enter salary or ITR income, additional recurring income and existing monthly EMIs for each applicant.</p></div>
            <Button onClick={addApplicant}><Plus className="mr-2 size-4" />Add co-applicant</Button>
          </div>

          {applicants.map((a, index) => {
            const calc = assessed.find((x) => x.id === a.id)!;
            const [unused] = [0]; void unused;
            return <ApplicantCard key={a.id} applicant={a} index={index} years={years} calc={calc}
              onChange={(patch) => updateApplicant(a.id, patch)}
              onRemove={() => removeApplicant(a.id)}
              onAddObligation={(name, emi) => addObligation(a.id, name, emi)}
              onUpdateObligation={(oid, patch) => updateApplicant(a.id, { obligations: a.obligations.map((o) => o.id === oid ? { ...o, ...patch } : o) })}
              onRemoveObligation={(oid) => updateApplicant(a.id, { obligations: a.obligations.filter((o) => o.id !== oid) })}
              transferIn={supportReceived(a.id)} transferOut={supportProvided(a.id)}
              standaloneAmount={principalFromEmi(calc.standaloneAvailable, annualRate, months)}
              adjustedCapacity={netApplicantCapacity(calc)}
              adjustedAmount={principalFromEmi(netApplicantCapacity(calc), annualRate, months)}
              onIndividualReport={() => printReport(String(a.id))}
            />;
          })}

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Users className="size-5" />Joint applicant obligation adjustment</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">The calculator first assesses each applicant's FOIR limit and own obligations. Any deficit is then covered by other applicants' unused eligible EMI capacity. The same surplus cannot be allocated twice.</p>
              <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead><tr className="border-b text-left"><th className="p-2">Applicant</th><th className="p-2 text-right">FOIR limit</th><th className="p-2 text-right">Own EMI</th><th className="p-2 text-right">Deficit</th><th className="p-2 text-right">Support received</th><th className="p-2 text-right">Surplus given</th></tr></thead><tbody>
                {assessed.map((a) => <tr key={a.id} className="border-b"><td className="p-2 font-medium">{a.name || `Applicant ${a.id}`}</td><td className="p-2 text-right">{money(a.cap)}</td><td className="p-2 text-right">{money(a.obligations)}</td><td className="p-2 text-right">{money(a.deficit)}</td><td className="p-2 text-right">{money(supportReceived(a.id))}</td><td className="p-2 text-right">{money(supportProvided(a.id))}</td></tr>)}
              </tbody></table></div>
              {transfers.length ? <div className="rounded-lg bg-muted/50 p-3 text-sm"><p className="mb-2 font-semibold">Capacity transfers</p>{transfers.map((t, i) => <p key={i}>{assessed.find((a) => a.id === t.fromId)?.name || "Applicant"} supports {assessed.find((a) => a.id === t.toId)?.name || "Applicant"} by {money(t.amount)} / month.</p>)}</div> : <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">No cross-applicant adjustment is required.</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Combined joint eligibility</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Combined average monthly income</p><p className="text-lg font-semibold">{money(totalIncome)}</p></div>
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Total obligation cap</p><p className="text-lg font-semibold">{money(totalCap)}</p></div>
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Total existing obligations</p><p className="text-lg font-semibold">{money(totalObligations)}</p></div>
              <div className="rounded-xl border p-4 sm:col-span-3"><p className="text-sm text-muted-foreground">Available EMI after obligation management</p><p className="text-2xl font-bold text-primary">{money(combinedAvailable)}</p><div className="mt-2 grid gap-2 sm:grid-cols-3 text-sm"><p>Combined eligible loan: <b>{money(combinedAmount)}</b></p><p>Estimated EMI: <b>{money(combinedEmi)}</b></p><p>Standalone capacity before transfers: <b>{money(totalStandaloneCapacity)}</b></p></div></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Joint eligibility scenarios</CardTitle></CardHeader>
            <CardContent className="grid gap-3 lg:grid-cols-3">
              {combinedScenarios.map((s) => <div key={s.key} className="rounded-xl border p-4"><p className="text-sm font-semibold">{s.title}</p><p className="mt-1 text-xs text-muted-foreground">{s.note}</p><div className="mt-4 space-y-2 text-sm"><div className="flex justify-between gap-2"><span>Obligations counted</span><b>{money(s.obligations)}</b></div><div className="flex justify-between gap-2"><span>Available EMI</span><b>{money(s.available)}</b></div><div className="border-t pt-3"><p className="text-xs text-muted-foreground">Indicative eligible loan</p><p className="text-xl font-bold text-primary">{money(s.amount)}</p></div><div className="flex justify-between gap-2"><span>Estimated EMI</span><b>{money(s.emi)}</b></div></div></div>)}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-4 no-print">
          <Card className="xl:sticky xl:top-20">
            <CardHeader><CardTitle className="text-base">Client reports</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {assessed.map((a) => <Button key={a.id} variant="outline" className="w-full justify-start" onClick={() => printReport(String(a.id))}><FileDown className="mr-2 size-4" />Individual: {a.name || `Applicant ${a.id}`}</Button>)}
              <Button className="w-full" onClick={() => printReport("combined")}><Printer className="mr-2 size-4" />Combined joint report</Button>
              <p className="text-xs text-muted-foreground">Each report opens the browser print dialog. Select “Save as PDF”. Individual reports show that applicant's own income, obligations and standalone eligibility, plus any joint-support adjustment. The combined report shows all applicants and the final adjusted eligibility.</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Calculation rules</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p><b className="text-foreground">Retail:</b> 60% FOIR above ₹75,000 average monthly income; 50% at or below ₹75,000.</p>
              <p><b className="text-foreground">MSME:</b> editable FOIR percentage; confirm selected bank policy.</p>
              <p>Individual eligibility is calculated before joint support. Joint support uses only another applicant's unused capacity after their own obligations.</p>
              <p>Indicative only; subject to lender policy, income verification, credit checks, property valuation and approval.</p>
            </CardContent>
          </Card>
        </aside>
      </div>

      {assessed.map((a) => {
        const standalone = principalFromEmi(a.standaloneAvailable, annualRate, months);
        const adjusted = netApplicantCapacity(a);
        const adjustedLoan = principalFromEmi(adjusted, annualRate, months);
        return <section key={a.id} className="report-print hidden print:block" data-active={printMode === String(a.id) ? "true" : "false"}>
          {reportHeader("Individual Applicant Assessment")}
          <section className="report-cover mt-5 flex min-h-[220mm] flex-col justify-between border-2 border-slate-200 p-8">
            <div><p className="text-xs font-bold uppercase tracking-[0.28em] text-blue-700">ScoreCare Solutions</p><h1 className="mt-10 text-4xl font-black leading-tight text-slate-900">Mortgage Loan<br/>Eligibility Report</h1><p className="mt-4 text-base text-slate-600">Individual applicant assessment and indicative repayment capacity.</p><div className="mt-12 grid grid-cols-2 gap-5 text-sm"><p><b>Applicant</b><br/>{a.name}</p><p><b>Relationship</b><br/>{a.relation}</p><p><b>Mobile</b><br/>{a.mobile || "Not provided"}</p><p><b>Bank</b><br/>{selectedBank}</p><p><b>Loan type</b><br/>{loanType}</p><p><b>Product</b><br/>{product}</p><p><b>Interest / Tenure</b><br/>{annualRate}% · {tenure} years</p><p><b>Report date</b><br/>{new Date().toLocaleDateString("en-IN")}</p></div></div>
            <div className="border-t border-slate-300 pt-4 text-xs text-slate-600">Prepared by ScoreCare Solutions · Opp. SBI, Dhemaji Branch, Dhemaji – 787057 · 8876296246 · scorecare.in<br/>CONFIDENTIAL CLIENT DOCUMENT</div>
          </section>
          <h1 className="mt-5 text-xl font-bold">Individual Mortgage Eligibility Report</h1>
          <p className="mt-1 text-xs text-slate-500">Confidential · Indicative assessment only</p>
          <div className="mt-4 grid grid-cols-2 gap-3 text-sm"><p><b>Applicant:</b> {a.name}</p><p><b>Relationship:</b> {a.relation}</p><p><b>Mobile:</b> {a.mobile || "—"}</p><p><b>Bank:</b> {selectedBank}</p><p><b>Loan type:</b> {loanType}</p><p><b>Product:</b> {product}</p><p><b>Rate / Tenure:</b> {annualRate}% / {tenure} years</p></div>
          <h2 className="mt-5 border-b pb-2 font-bold">Applicant income assessment</h2>
          <table className="mt-2 w-full border-collapse text-sm"><tbody>
            <tr><td className="border p-2">Income category</td><td className="border p-2 text-right">{a.incomeType || "Self-employed"}</td></tr>{(a.incomeType || "Self-employed") === "Salaried" ? <><tr><td className="border p-2">Last 6 months salary entries</td><td className="border p-2 text-right">{(a.salaryMonths || []).map((v) => money(Number(v) || 0)).join(" · ")}</td></tr><tr><td className="border p-2">Six-month salary total</td><td className="border p-2 text-right">{money(a.salaryTotal)}</td></tr><tr><td className="border p-2">Average monthly salary</td><td className="border p-2 text-right">{money(a.salaryAverageMonthly)}</td></tr></> : <><tr><td className="border p-2">ITR FY {years[0]}</td><td className="border p-2 text-right">{money(a.first)}</td></tr><tr><td className="border p-2">ITR FY {years[1]}</td><td className="border p-2 text-right">{money(a.second)}</td></tr><tr><td className="border p-2">Combined two-year income</td><td className="border p-2 text-right">{money(a.combinedIncome)}</td></tr></>}<tr><td className="border p-2">Average base monthly income</td><td className="border p-2 text-right">{money(a.baseIncomeMonthly)}</td></tr><tr><td className="border p-2">Monthly rental income</td><td className="border p-2 text-right">{money(a.rentIncome)}</td></tr><tr><td className="border p-2">Other monthly income</td><td className="border p-2 text-right">{money(a.otherIncome)}</td></tr><tr><td className="border p-2 font-bold">Total eligible average monthly income</td><td className="border p-2 text-right font-bold">{money(a.averageMonthly)}</td></tr><tr><td className="border p-2">FOIR / obligation cap</td><td className="border p-2 text-right">{a.foir}% / {money(a.cap)}</td></tr>
          </tbody></table>
          <h2 className="mt-5 border-b pb-2 font-bold">Applicant obligations & adjustment</h2>
          <table className="mt-2 w-full border-collapse text-sm"><thead><tr><th className="border p-2 text-left">Loan</th><th className="border p-2 text-right">Monthly EMI</th></tr></thead><tbody>{a.obligationItems.length ? a.obligationItems.map((o) => <tr key={o.id}><td className="border p-2">{o.name}</td><td className="border p-2 text-right">{money(Number(o.emi) || 0)}</td></tr>) : <tr><td className="border p-2" colSpan={2}>No existing obligations declared.</td></tr>}<tr><td className="border p-2 font-bold">Total own obligations</td><td className="border p-2 text-right font-bold">{money(a.obligations)}</td></tr></tbody></table>
          <div className="mt-4 grid grid-cols-2 gap-3 text-sm"><p>Own FOIR deficit: <b>{money(a.deficit)}</b></p><p>Joint support received: <b>{money(supportReceived(a.id))}</b></p><p>Unused capacity given to co-applicants: <b>{money(supportProvided(a.id))}</b></p><p>Remaining own capacity after support: <b>{money(adjusted)}</b></p></div>
          <h2 className="mt-5 border-b pb-2 font-bold">Eligibility scenario comparison</h2>
          <table className="mt-2 w-full border-collapse text-sm"><thead><tr><th className="border p-2 text-left">Scenario</th><th className="border p-2 text-right">Available EMI</th><th className="border p-2 text-right">Indicative loan</th><th className="border p-2 text-right">Estimated EMI</th></tr></thead><tbody>
            <tr><td className="border p-2">Current obligations</td><td className="border p-2 text-right">{money(a.standaloneAvailable)}</td><td className="border p-2 text-right">{money(standalone)}</td><td className="border p-2 text-right">{money(emiForPrincipal(standalone, annualRate, months))}</td></tr>
            <tr><td className="border p-2">Zero obligations</td><td className="border p-2 text-right">{money(a.cap)}</td><td className="border p-2 text-right">{money(principalFromEmi(a.cap, annualRate, months))}</td><td className="border p-2 text-right">{money(emiForPrincipal(principalFromEmi(a.cap, annualRate, months), annualRate, months))}</td></tr>
            <tr><td className="border p-2">Selected obligations excluded</td><td className="border p-2 text-right">{money(Math.max(0, a.cap - a.comparisonObligations))}</td><td className="border p-2 text-right">{money(principalFromEmi(Math.max(0, a.cap - a.comparisonObligations), annualRate, months))}</td><td className="border p-2 text-right">{money(emiForPrincipal(principalFromEmi(Math.max(0, a.cap - a.comparisonObligations), annualRate, months), annualRate, months))}</td></tr>
          </tbody></table>
          <h2 className="mt-5 border-b pb-2 font-bold">Calculation methodology</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600"><li>Salaried income is the arithmetic average of the last six monthly salary entries; self-employed income is the two-year ITR total divided by 24.</li><li>Verified recurring monthly rental income and other eligible recurring income are added to the base monthly income.</li><li>Retail FOIR: Piramal Finance is calculated at a fixed 60%; other banks use 60% when combined eligible average monthly income exceeds ₹75,000 and 50% otherwise. MSME uses the manually entered FOIR.</li><li>Indicative loan amount is derived from available monthly EMI using the reducing-balance repayment formula, entered annual interest rate and tenure.</li><li>Excluded-liability and zero-liability scenarios are hypothetical comparisons, not confirmation that a loan has been closed, waived or removed.</li></ul>
          <h2 className="mt-5 border-b pb-2 font-bold">Individual eligibility</h2>
          <table className="mt-2 w-full border-collapse text-sm"><tbody><tr><td className="border p-2">Standalone available EMI capacity</td><td className="border p-2 text-right">{money(a.standaloneAvailable)}</td></tr><tr><td className="border p-2">Standalone eligible loan amount</td><td className="border p-2 text-right font-bold">{money(standalone)}</td></tr><tr><td className="border p-2">Net capacity after joint support contribution</td><td className="border p-2 text-right">{money(adjusted)}</td></tr><tr><td className="border p-2">Indicative loan value of remaining capacity</td><td className="border p-2 text-right font-bold">{money(adjustedLoan)}</td></tr></tbody></table>
          <p className="mt-5 rounded border p-3 text-xs text-slate-600"><b>Important:</b> This is an indicative calculation, not a loan sanction or approval. Joint support is a mathematical assessment and may be subject to lender rules on co-applicant income, liability and repayment capacity.</p>
          <footer className="mt-8 border-t pt-3 text-xs text-slate-500">ScoreCare Solutions · Opp. of State Bank of India, Dhemaji Branch, Dhemaji – 787057 · Ph: 8876296246 · scorecare.in</footer>
        </section>;
      })}

      <section className="report-print hidden print:block" data-active={printMode === "combined" ? "true" : "false"}>
        {reportHeader("Joint Mortgage Eligibility Assessment")}
        <section className="report-cover mt-5 flex min-h-[220mm] flex-col justify-between border-2 border-slate-200 p-8">
          <div><p className="text-xs font-bold uppercase tracking-[0.28em] text-blue-700">ScoreCare Solutions</p><h1 className="mt-10 text-4xl font-black leading-tight text-slate-900">Joint Mortgage<br/>Eligibility Report</h1><p className="mt-4 text-base text-slate-600">Combined applicant assessment, liability adjustment and indicative loan eligibility.</p><div className="mt-12 grid grid-cols-2 gap-5 text-sm"><p><b>Primary applicant</b><br/>{assessed[0]?.name || "Not entered"}</p><p><b>Number of applicants</b><br/>{assessed.length}</p><p><b>Bank</b><br/>{selectedBank}</p><p><b>Loan type</b><br/>{loanType}</p><p><b>Product</b><br/>{product}</p><p><b>Interest / Tenure</b><br/>{annualRate}% · {tenure} years</p><p><b>Report date</b><br/>{new Date().toLocaleDateString("en-IN")}</p><p><b>Report reference</b><br/>SCS-JOINT-{new Date().toISOString().slice(0,10).replace(/-/g,"")}</p></div></div>
          <div className="border-t border-slate-300 pt-4 text-xs text-slate-600">Prepared by ScoreCare Solutions · Opp. SBI, Dhemaji Branch, Dhemaji – 787057 · 8876296246 · scorecare.in<br/>CONFIDENTIAL CLIENT DOCUMENT</div>
        </section>
        <h1 className="mt-5 text-xl font-bold">Combined Joint Mortgage Eligibility Report</h1>
        <p className="mt-1 text-xs text-slate-500">Confidential · Indicative assessment only</p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm"><p><b>Bank:</b> {selectedBank}</p><p><b>Loan type:</b> {loanType}</p><p><b>Product:</b> {product}</p><p><b>Interest / Tenure:</b> {annualRate}% / {tenure} years</p><p><b>Number of applicants:</b> {assessed.length}</p></div>
        <h2 className="mt-5 border-b pb-2 font-bold">Applicant-wise income & obligations</h2>
        <table className="mt-2 w-full border-collapse text-sm"><thead><tr><th className="border bg-slate-100 p-2 text-left">Applicant</th><th className="border bg-slate-100 p-2 text-right">Avg. monthly income</th><th className="border bg-slate-100 p-2 text-right">FOIR cap</th><th className="border bg-slate-100 p-2 text-right">Own obligations</th><th className="border bg-slate-100 p-2 text-right">Deficit</th><th className="border bg-slate-100 p-2 text-right">Support in</th><th className="border bg-slate-100 p-2 text-right">Support out</th></tr></thead><tbody>{assessed.map((a) => <tr key={a.id}><td className="border p-2">{a.name} ({a.relation})</td><td className="border p-2 text-right">{money(a.averageMonthly)}</td><td className="border p-2 text-right">{money(a.cap)}</td><td className="border p-2 text-right">{money(a.obligations)}</td><td className="border p-2 text-right">{money(a.deficit)}</td><td className="border p-2 text-right">{money(supportReceived(a.id))}</td><td className="border p-2 text-right">{money(supportProvided(a.id))}</td></tr>)}</tbody></table>
        <h2 className="mt-5 border-b pb-2 font-bold">Applicant-wise eligible income details</h2>
        <table className="mt-2 w-full border-collapse text-sm"><thead><tr><th className="border p-2 text-left">Applicant</th><th className="border p-2">Income type</th><th className="border p-2 text-right">Base monthly average</th><th className="border p-2 text-right">Rent / month</th><th className="border p-2 text-right">Other / month</th><th className="border p-2 text-right">Total / month</th></tr></thead><tbody>{assessed.map((a) => <tr key={a.id}><td className="border p-2">{a.name}</td><td className="border p-2">{a.incomeType || "Self-employed"}</td><td className="border p-2 text-right">{money(a.baseIncomeMonthly)}</td><td className="border p-2 text-right">{money(a.rentIncome)}</td><td className="border p-2 text-right">{money(a.otherIncome)}</td><td className="border p-2 text-right">{money(a.averageMonthly)}</td></tr>)}</tbody></table>
        <h2 className="mt-5 border-b pb-2 font-bold">Detailed existing EMI schedule</h2>
        {assessed.map((a) => <div key={a.id} className="mt-3"><p className="mb-1 text-sm font-semibold">{a.name || "Applicant"} · Total {money(a.obligations)} / month</p><table className="w-full border-collapse text-sm"><thead><tr><th className="border p-2 text-left">Loan / liability</th><th className="border p-2 text-right">Monthly EMI</th><th className="border p-2 text-center">Excluded in comparison</th></tr></thead><tbody>{a.obligationItems.length ? a.obligationItems.map((o) => <tr key={o.id}><td className="border p-2">{o.name}</td><td className="border p-2 text-right">{money(Number(o.emi)||0)}</td><td className="border p-2 text-center">{o.excludeFromComparison ? "Yes" : "No"}</td></tr>) : <tr><td className="border p-2" colSpan={3}>No existing obligations declared.</td></tr>}</tbody></table></div>)}
        <h2 className="mt-5 border-b pb-2 font-bold">Capacity transfer details</h2>
        {transfers.length ? <table className="mt-2 w-full border-collapse text-sm"><thead><tr><th className="border p-2 text-left">Capacity provider</th><th className="border p-2 text-left">Applicant supported</th><th className="border p-2 text-right">Monthly capacity transferred</th></tr></thead><tbody>{transfers.map((t, i) => <tr key={i}><td className="border p-2">{assessed.find((a) => a.id === t.fromId)?.name}</td><td className="border p-2">{assessed.find((a) => a.id === t.toId)?.name}</td><td className="border p-2 text-right">{money(t.amount)}</td></tr>)}</tbody></table> : <p className="mt-2 text-sm">No cross-applicant capacity transfer required.</p>}
        <h2 className="mt-5 border-b pb-2 font-bold">Final joint eligibility summary</h2>
        <table className="mt-2 w-full border-collapse text-sm"><tbody><tr><td className="border p-2">Combined average monthly income</td><td className="border p-2 text-right">{money(totalIncome)}</td></tr><tr><td className="border p-2">Combined FOIR cap</td><td className="border p-2 text-right">{money(totalCap)}</td></tr><tr><td className="border p-2">Total existing obligations</td><td className="border p-2 text-right">{money(totalObligations)}</td></tr><tr><td className="border p-2">Total FOIR deficits before transfers</td><td className="border p-2 text-right">{money(totalDeficit)}</td></tr><tr><td className="border p-2">Total unused capacity before transfers</td><td className="border p-2 text-right">{money(totalSurplus)}</td></tr><tr><td className="border p-2 font-bold">Final available EMI capacity</td><td className="border p-2 text-right font-bold">{money(combinedAvailable)}</td></tr><tr><td className="border p-2 font-bold">Indicative eligible loan amount</td><td className="border p-2 text-right font-bold">{money(combinedAmount)}</td></tr><tr><td className="border p-2">Estimated EMI</td><td className="border p-2 text-right">{money(combinedEmi)}</td></tr></tbody></table>
        <h2 className="mt-5 border-b pb-2 font-bold">Joint eligibility scenario comparison</h2>
        <table className="mt-2 w-full border-collapse text-sm"><thead><tr><th className="border p-2 text-left">Scenario</th><th className="border p-2 text-right">Obligations</th><th className="border p-2 text-right">Available EMI</th><th className="border p-2 text-right">Indicative loan</th><th className="border p-2 text-right">Estimated EMI</th></tr></thead><tbody>{combinedScenarios.map((s) => <tr key={s.key}><td className="border p-2">{s.title}</td><td className="border p-2 text-right">{money(s.obligations)}</td><td className="border p-2 text-right">{money(s.available)}</td><td className="border p-2 text-right">{money(s.amount)}</td><td className="border p-2 text-right">{money(s.emi)}</td></tr>)}</tbody></table>
        <h2 className="mt-5 border-b pb-2 font-bold">Calculation methodology & assumptions</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600"><li>Each applicant's average annual income is the two-year ITR total divided by two; average monthly income is divided by twelve.</li><li>Retail FOIR: Piramal Finance is fixed at 60%; for other banks it is 60% when combined eligible average monthly income exceeds ₹75,000 and 50% when it is ₹75,000 or less. MSME FOIR is user-entered.</li><li>Applicant deficits are supported only by another applicant's unused capacity; transferred capacity is deducted from the provider to prevent double counting.</li><li>Indicative principal uses the reducing-balance EMI formula at the entered rate and tenure.</li><li>Zero-obligation and selected-obligation-exclusion scenarios are illustrative only and do not establish legal closure, waiver or lender acceptance.</li></ul>
        <p className="mt-5 rounded border p-3 text-xs text-slate-600"><b>Important:</b> This report is an indicative mathematical assessment based on the details entered. It is not a loan sanction, commitment or guarantee. Lenders may restrict co-applicant income aggregation or cross-obligation treatment; actual eligibility depends on the selected bank's current policy, applicant relationships, credit assessment, income verification, property valuation and legal checks. Confirm acceptance of joint income and obligations with the lender before relying on this estimate.</p>
        <footer className="mt-8 border-t pt-3 text-xs text-slate-500">ScoreCare Solutions · Opp. of State Bank of India, Dhemaji Branch, Dhemaji – 787057 · Ph: 8876296246 · scorecare.in</footer>
      </section>

      <style jsx global>{`
        @media print {
          @page { size: A4 portrait; margin: 12mm; }
          html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; color: #111827 !important; width: auto !important; min-height: 0 !important; overflow: visible !important; }
          body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .no-print { display: none !important; }
          /* Remove the application layout from print flow. Only the selected report is printed. */
          .report-print { display: none !important; }
          .report-print[data-active="true"] {
            display: block !important;
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 0 !important;
            color: #172033 !important;
            background: #fff !important;
            font-family: Arial, Helvetica, sans-serif !important;
            font-size: 9pt !important;
            line-height: 1.42 !important;
            visibility: visible !important;
          }
          .report-print[data-active="true"] * { visibility: visible !important; box-sizing: border-box !important; }
          .report-print header { margin: 0 0 5mm !important; padding: 0 0 4mm !important; border-color: #12336b !important; }
          .report-print header p { margin: 0 0 1mm !important; }
          .report-cover {
            height: 235mm !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 18mm !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
            border: 1.2mm solid #d9e4f2 !important;
            border-top: 3mm solid #0877c9 !important;
            border-radius: 2mm !important;
            page-break-after: always !important;
            break-after: page !important;
            overflow: hidden !important;
          }
          .report-cover h1 { color: #102b59 !important; font-size: 30pt !important; line-height: 1.08 !important; letter-spacing: -0.5pt !important; }
          .report-cover p { overflow-wrap: anywhere !important; }
          .report-print h1, .report-print h2 { color: #102b59 !important; break-after: avoid !important; page-break-after: avoid !important; }
          .report-print h2 { margin-top: 5mm !important; padding-bottom: 2mm !important; border-color: #b8c9df !important; font-size: 11pt !important; }
          .report-print table { width: 100% !important; border-collapse: collapse !important; table-layout: auto !important; margin-top: 2mm !important; }
          .report-print thead { display: table-header-group !important; }
          .report-print th { background: #eaf1f9 !important; color: #102b59 !important; font-weight: 700 !important; }
          .report-print th, .report-print td { border: 0.25mm solid #cbd5e1 !important; padding: 2mm !important; overflow-wrap: anywhere !important; vertical-align: top !important; }
          .report-print tr { break-inside: avoid !important; page-break-inside: avoid !important; }
          .report-print footer { margin-top: 7mm !important; padding-top: 3mm !important; border-color: #b8c9df !important; color: #526176 !important; }
          .report-print .rounded, .report-print .rounded-xl { border-radius: 2mm !important; }
          .report-print p, .report-print li { orphans: 3; widows: 3; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
      `}</style>
    </div>
  );
}

function ScoreCareLogo() {
  return <div className="flex min-w-0 items-center gap-2" aria-label="ScoreCare Solutions">
    <svg viewBox="0 0 104 104" role="img" aria-label="ScoreCare logo mark" className="h-[58px] w-[58px] shrink-0 print:h-[68px] print:w-[68px]"><defs><linearGradient id="sc-logo-blue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#19b7ed"/><stop offset="0.55" stopColor="#0877d1"/><stop offset="1" stopColor="#071d56"/></linearGradient></defs><path d="M88 15C70 2 37 3 19 20 1 37 5 60 26 69l27 11c11 5 10 13 2 17-9 5-25 2-39-6l-9 12c19 13 48 15 67 1 21-15 18-39-6-49L41 43c-9-4-9-12-2-17 9-7 26-5 40 2z" fill="url(#sc-logo-blue)"/><path d="M20 78h12v13H20zm18-10h12v23H38zm18-13h12v36H56z" fill="#fff"/></svg>
    <div className="min-w-0 leading-none"><div className="whitespace-nowrap text-[clamp(20px,3vw,32px)] font-black tracking-tight text-[#0b2255]">Score<span className="text-[#0b9fe3]">Care</span></div><div className="mt-1 text-center text-[10px] font-semibold tracking-[0.38em] text-[#0b2255]">SOLUTIONS</div><div className="mt-1 whitespace-nowrap text-[8px] font-semibold tracking-[0.08em] text-[#0b2255]">REPAIR CREDIT, BUILD FUTURE!</div></div>
  </div>;
}

function ApplicantCard({ applicant, index, years, calc, onChange, onRemove, onAddObligation, onUpdateObligation, onRemoveObligation, transferIn, transferOut, standaloneAmount, adjustedCapacity, adjustedAmount, onIndividualReport }: {
  applicant: Applicant; index: number; years: string[]; calc: { averageMonthly: number; averageAnnual: number; combinedIncome: number; foir: number; cap: number; obligations: number; deficit: number; surplus: number; standaloneAvailable: number };
  onChange: (patch: Partial<Applicant>) => void; onRemove: () => void; onAddObligation: (name: string, emi: string) => void;
  onUpdateObligation: (id: number, patch: Partial<Obligation>) => void; onRemoveObligation: (id: number) => void;
  transferIn: number; transferOut: number; standaloneAmount: number; adjustedCapacity: number; adjustedAmount: number; onIndividualReport: () => void;
}) {
  const [loanName, setLoanName] = React.useState("");
  const [loanEmi, setLoanEmi] = React.useState("");
  return <Card>
    <CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="text-base">{index === 0 ? "Primary applicant" : `Co-applicant ${index}`}</CardTitle><div className="flex gap-2"><Button variant="outline" size="sm" onClick={onIndividualReport}><FileDown className="mr-1 size-4" />Individual report</Button>{index > 0 && <Button variant="ghost" size="icon" onClick={onRemove} aria-label="Remove applicant"><Trash2 className="size-4" /></Button>}</div></div></CardHeader>
    <CardContent className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div><label className={labelClass}>Applicant full name *</label><input className={fieldClass} value={applicant.name} onChange={(e) => onChange({ name: e.target.value })} placeholder="Full name" /></div>
        <div><label className={labelClass}>Relationship</label><select className={fieldClass} value={applicant.relation} onChange={(e) => onChange({ relation: e.target.value })}>{["Primary Applicant", "Father", "Mother", "Son", "Daughter", "Spouse", "Brother", "Sister", "Business Partner", "Other Co-applicant"].map((r) => <option key={r}>{r}</option>)}</select></div>
        <div><label className={labelClass}>Mobile number</label><input className={fieldClass} inputMode="numeric" maxLength={10} value={applicant.mobile} onChange={(e) => onChange({ mobile: e.target.value.replace(/\D/g, "").slice(0, 10) })} placeholder="10-digit mobile" /></div>
      </div>
      <div className="space-y-3"><div><label className={labelClass}>Income category</label><select className={fieldClass} value={applicant.incomeType || "Self-employed"} onChange={(e) => onChange({ incomeType: e.target.value as "Salaried" | "Self-employed" })}><option value="Salaried">Salaried customer</option><option value="Self-employed">Self-employed / Business</option></select></div>{(applicant.incomeType || "Self-employed") === "Salaried" ? <><h3 className="text-sm font-semibold">Last 6 months salary (₹)</h3><div className="grid gap-3 sm:grid-cols-3">{(applicant.salaryMonths || Array(6).fill("")).map((value, monthIndex) => <div key={monthIndex}><label className={labelClass}>Month {monthIndex + 1}</label><input className={fieldClass} type="number" min="0" value={value} onChange={(e) => onChange({ salaryMonths: (applicant.salaryMonths || Array(6).fill("")).map((v, i) => i === monthIndex ? e.target.value : v) })} placeholder="Net salary received" /></div>)}</div><p className="text-sm text-muted-foreground">Six-month total: <b className="text-foreground">{money((applicant.salaryMonths || []).reduce((sum, value) => sum + (Number(value) || 0), 0))}</b> · Average monthly salary: <b className="text-foreground">{money((applicant.salaryMonths || []).reduce((sum, value) => sum + (Number(value) || 0), 0) / 6)}</b></p></> : <><h3 className="text-sm font-semibold">Two-year ITR income</h3><div className="grid gap-3 sm:grid-cols-2">
        <div><label className={labelClass}>FY {years[0]} income (₹)</label><input className={fieldClass} type="number" min="0" value={applicant.incomeOne} onChange={(e) => onChange({ incomeOne: e.target.value })} /></div>
        <div><label className={labelClass}>FY {years[1]} income (₹)</label><input className={fieldClass} type="number" min="0" value={applicant.incomeTwo} onChange={(e) => onChange({ incomeTwo: e.target.value })} /></div>
      </div></>}</div><div className="grid gap-3 sm:grid-cols-2"><div><label className={labelClass}>Monthly rental income (₹)</label><input className={fieldClass} type="number" min="0" value={applicant.rentIncome || ""} onChange={(e) => onChange({ rentIncome: e.target.value })} placeholder="Verified rent received per month" /></div><div><label className={labelClass}>Other monthly income (₹)</label><input className={fieldClass} type="number" min="0" value={applicant.otherIncome || ""} onChange={(e) => onChange({ otherIncome: e.target.value })} placeholder="Other eligible recurring income" /></div></div><p className="text-xs text-muted-foreground">Enter recurring monthly rental and other income only where supported by acceptable proof and lender policy.</p>
      <div className="grid gap-2 sm:grid-cols-4"><div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Average monthly income</p><p className="font-semibold">{money(calc.averageMonthly)}</p></div><div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">FOIR / EMI cap ({calc.foir}%)</p><p className="font-semibold">{money(calc.cap)}</p></div><div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Own obligations</p><p className="font-semibold">{money(calc.obligations)}</p></div><div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Own surplus / deficit</p><p className={calc.deficit > 0 ? "font-semibold text-destructive" : "font-semibold text-emerald-700"}>{calc.deficit > 0 ? `Deficit ${money(calc.deficit)}` : money(calc.surplus)}</p></div></div>
      <div className="space-y-2"><h3 className="text-sm font-semibold">Existing monthly loan obligations</h3><div className="grid gap-2 sm:grid-cols-[1fr_180px_auto]"><input className={fieldClass} value={loanName} onChange={(e) => setLoanName(e.target.value)} placeholder="Loan name (e.g. Personal Loan)" /><input className={fieldClass} type="number" min="0" value={loanEmi} onChange={(e) => setLoanEmi(e.target.value)} placeholder="Monthly EMI (₹)" /><Button onClick={() => { onAddObligation(loanName, loanEmi); if (loanName.trim() && Number(loanEmi) > 0) { setLoanName(""); setLoanEmi(""); } }}><Plus className="mr-1 size-4" />Add EMI</Button></div>
        {applicant.obligations.map((o) => <div key={o.id} className="grid gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_130px_1fr_auto] sm:items-center"><span className="text-sm font-medium">{o.name}</span><span className="text-sm">{money(Number(o.emi) || 0)} / month</span><label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={o.excludeFromComparison} onChange={(e) => onUpdateObligation(o.id, { excludeFromComparison: e.target.checked })} />Exclude in comparison</label><Button variant="ghost" size="icon" onClick={() => onRemoveObligation(o.id)} aria-label="Remove obligation"><Trash2 className="size-4" /></Button></div>)}
      </div>
      <div className="rounded-lg border p-3 text-sm"><p className="font-semibold">Joint adjustment for this applicant</p><div className="mt-2 grid gap-2 sm:grid-cols-3"><p>Support received: <b>{money(transferIn)}</b></p><p>Surplus provided: <b>{money(transferOut)}</b></p><p>Remaining EMI capacity: <b>{money(adjustedCapacity)}</b></p></div><p className="mt-2 text-xs text-muted-foreground">Standalone eligible loan: {money(standaloneAmount)} · Indicative adjusted capacity loan value: {money(adjustedAmount)}</p></div>
    </CardContent>
  </Card>;
}
