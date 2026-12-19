"use client";

import * as React from "react";
import { Calculator, FileDown, Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/shared";

type Obligation = { id: number; name: string; emi: string; excludeFromComparison: boolean };

const BANKS = [
  "State Bank of India", "HDFC Bank", "ICICI Bank", "Axis Bank",
  "Punjab National Bank", "Bank of Baroda", "Canara Bank", "Union Bank of India",
  "Assam Gramin Vikash Bank", "Other / Not Listed",
];
const LOAN_TYPES = [
  "Home Loan", "Loan Against Property (LAP)", "Commercial Property Loan",
  "Mortgage Balance Transfer", "Mortgage Balance Transfer + Top-up",
];

function financialYears() {
  const now = new Date();
  const currentFyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  const fy = (start: number) => `${start}-${String(start + 1).slice(-2)}`;
  return [fy(currentFyStart - 2), fy(currentFyStart - 1)];
}
function money(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number.isFinite(value) ? value : 0);
}
function principalFromEmi(emi: number, annualRate: number, months: number) {
  if (emi <= 0 || months <= 0) return 0;
  const monthlyRate = annualRate / 1200;
  if (monthlyRate === 0) return emi * months;
  return emi * (1 - Math.pow(1 + monthlyRate, -months)) / monthlyRate;
}
function emiForPrincipal(principal: number, annualRate: number, months: number) {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRate / 1200;
  if (r === 0) return principal / months;
  const factor = Math.pow(1 + r, months);
  return principal * r * factor / (factor - 1);
}
const fieldClass = "h-11 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
const labelClass = "mb-1.5 block text-sm font-medium text-foreground";

export default function MortgageLoanCalculatorPage() {
  const years = React.useMemo(() => financialYears(), []);
  const [bank, setBank] = React.useState(BANKS[0]);
  const [otherBank, setOtherBank] = React.useState("");
  const [loanType, setLoanType] = React.useState(LOAN_TYPES[1]);
  const [product, setProduct] = React.useState<"Retail" | "MSME">("Retail");
  const [customerName, setCustomerName] = React.useState("");
  const [mobile, setMobile] = React.useState("");
  const [incomeOne, setIncomeOne] = React.useState("");
  const [incomeTwo, setIncomeTwo] = React.useState("");
  const [rate, setRate] = React.useState("10.5");
  const [tenure, setTenure] = React.useState("15");
  const [msmeFoir, setMsmeFoir] = React.useState("50");
  const [obligations, setObligations] = React.useState<Obligation[]>([]);
  const [newObligationName, setNewObligationName] = React.useState("");
  const [newObligationEmi, setNewObligationEmi] = React.useState("");

  const annualOne = Math.max(0, Number(incomeOne) || 0);
  const annualTwo = Math.max(0, Number(incomeTwo) || 0);
  const combined = annualOne + annualTwo;
  const averageAnnual = combined / 2;
  const averageMonthly = averageAnnual / 12;
  const foir = product === "Retail" ? (averageMonthly > 75000 ? 60 : 50) : Math.min(100, Math.max(0, Number(msmeFoir) || 0));
  const obligationCap = averageMonthly * foir / 100;
  const allObligations = obligations.reduce((sum, item) => sum + Math.max(0, Number(item.emi) || 0), 0);
  const excludedObligations = obligations.filter((item) => item.excludeFromComparison).reduce((sum, item) => sum + Math.max(0, Number(item.emi) || 0), 0);
  const currentObligations = allObligations;
  const comparisonObligations = Math.max(0, allObligations - excludedObligations);
  const annualRate = Math.max(0, Number(rate) || 0);
  const months = Math.max(0, Math.floor(Number(tenure) || 0) * 12);
  const scenarios = [
    { key: "current", title: "With current obligations", obligations: currentObligations, note: "All listed monthly EMIs are deducted." },
    { key: "zero", title: "With zero obligations", obligations: 0, note: "Illustrative calculation assuming no existing monthly obligations." },
    { key: "exclude", title: "Excluding selected obligations", obligations: comparisonObligations, note: "Selected obligations are excluded from this comparison only." },
  ].map((scenario) => {
    const available = Math.max(0, obligationCap - scenario.obligations);
    const amount = principalFromEmi(available, annualRate, months);
    return { ...scenario, available, amount, emi: emiForPrincipal(amount, annualRate, months) };
  });

  const addObligation = () => {
    if (!newObligationName.trim() || !(Number(newObligationEmi) > 0)) {
      toast.error("Enter a loan name and a valid monthly EMI.");
      return;
    }
    setObligations((items) => [...items, { id: Date.now(), name: newObligationName.trim(), emi: newObligationEmi, excludeFromComparison: false }]);
    setNewObligationName("");
    setNewObligationEmi("");
  };

  const printReport = () => {
    if (!customerName.trim()) {
      toast.error("Enter the customer name before preparing the report.");
      return;
    }
    window.print();
  };

  const selectedBank = bank === "Other / Not Listed" ? (otherBank.trim() || "Other / Not Listed") : bank;

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="Mortgage Loan Calculator"
          description="Assess indicative mortgage eligibility using ITR income, existing obligations, interest rate and tenure."
          actions={<Button variant="outline" onClick={() => window.print()}><Printer className="mr-2 size-4" />Print</Button>}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <Card className="no-print">
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Calculator className="size-5" />Loan selection & customer details</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div><label className={labelClass}>Select Bank *</label><select className={fieldClass} value={bank} onChange={(e) => setBank(e.target.value)}>{BANKS.map((item) => <option key={item}>{item}</option>)}</select></div>
              {bank === "Other / Not Listed" && <div><label className={labelClass}>Bank name</label><input className={fieldClass} value={otherBank} onChange={(e) => setOtherBank(e.target.value)} placeholder="Enter bank name" /></div>}
              <div><label className={labelClass}>Select Loan Type *</label><select className={fieldClass} value={loanType} onChange={(e) => setLoanType(e.target.value)}>{LOAN_TYPES.map((item) => <option key={item}>{item}</option>)}</select></div>
              <div><label className={labelClass}>Select Product *</label><select className={fieldClass} value={product} onChange={(e) => setProduct(e.target.value as "Retail" | "MSME")}><option value="Retail">Retail</option><option value="MSME">MSME</option></select></div>
              <div><label className={labelClass}>Customer name *</label><input className={fieldClass} value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer full name" /></div>
              <div><label className={labelClass}>Mobile number</label><input className={fieldClass} inputMode="numeric" maxLength={10} value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="10-digit mobile number" /></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Two-year ITR income assessment</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div><label className={labelClass}>ITR income – FY {years[0]} (₹)</label><input className={fieldClass} type="number" min="0" value={incomeOne} onChange={(e) => setIncomeOne(e.target.value)} placeholder="Enter annual income" /></div>
              <div><label className={labelClass}>ITR income – FY {years[1]} (₹)</label><input className={fieldClass} type="number" min="0" value={incomeTwo} onChange={(e) => setIncomeTwo(e.target.value)} placeholder="Enter annual income" /></div>
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Combined income (2 years)</p><p className="text-lg font-semibold">{money(combined)}</p></div>
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Average annual income</p><p className="text-lg font-semibold">{money(averageAnnual)}</p></div>
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Average monthly income</p><p className="text-lg font-semibold">{money(averageMonthly)}</p></div>
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Obligation cap / FOIR</p><p className="text-lg font-semibold">{foir}% · {money(obligationCap)}</p><p className="text-xs text-muted-foreground">{product === "Retail" ? (averageMonthly > 75000 ? "Retail rule: monthly income above ₹75,000" : "Retail rule: monthly income up to ₹75,000") : "MSME ratio is manually configurable; confirm bank policy."}</p></div>
              {product === "MSME" && <div className="sm:col-span-2"><label className={labelClass}>MSME obligation cap / FOIR (%)</label><input className={fieldClass} type="number" min="0" max="100" value={msmeFoir} onChange={(e) => setMsmeFoir(e.target.value)} /><p className="mt-1 text-xs text-muted-foreground">MSME calculation uses this editable ratio. It is not a lender-approved policy; verify the selected bank's credit norms.</p></div>}
            </CardContent>
          </Card>

          <Card className="no-print">
            <CardHeader><CardTitle className="text-base">Existing monthly obligations</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
                <div><label className={labelClass}>Loan name</label><input className={fieldClass} value={newObligationName} onChange={(e) => setNewObligationName(e.target.value)} placeholder="e.g. Personal Loan" /></div>
                <div><label className={labelClass}>Monthly EMI (₹)</label><input className={fieldClass} type="number" min="0" value={newObligationEmi} onChange={(e) => setNewObligationEmi(e.target.value)} placeholder="Monthly EMI" /></div>
                <div className="flex items-end"><Button type="button" onClick={addObligation}><Plus className="mr-1 size-4" />Add</Button></div>
              </div>
              {obligations.length === 0 ? <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No obligations added. The calculator will treat current obligations as zero.</p> : (
                <div className="space-y-2">
                  {obligations.map((item) => <div key={item.id} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_130px_1fr_auto] sm:items-center">
                    <div className="font-medium text-sm">{item.name}</div><div className="text-sm">{money(Number(item.emi) || 0)} / month</div>
                    <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={item.excludeFromComparison} onChange={(e) => setObligations((all) => all.map((x) => x.id === item.id ? { ...x, excludeFromComparison: e.target.checked } : x))} />Exclude in comparison</label>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${item.name}`} onClick={() => setObligations((all) => all.filter((x) => x.id !== item.id))}><Trash2 className="size-4" /></Button>
                  </div>)}
                  <div className="flex justify-between border-t pt-3 text-sm font-semibold"><span>Total existing monthly obligations</span><span>{money(allObligations)}</span></div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="no-print">
            <CardHeader><CardTitle className="text-base">Interest rate & tenure</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div><label className={labelClass}>Annual interest rate (%)</label><input className={fieldClass} type="number" min="0" max="50" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} /></div>
              <div><label className={labelClass}>Loan tenure (years)</label><input className={fieldClass} type="number" min="1" max="40" value={tenure} onChange={(e) => setTenure(e.target.value)} /></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Eligibility comparison</CardTitle></CardHeader>
            <CardContent className="grid gap-3 lg:grid-cols-3">
              {scenarios.map((scenario) => <div key={scenario.key} className="rounded-xl border p-4">
                <p className="text-sm font-semibold">{scenario.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{scenario.note}</p>
                <div className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between gap-2"><span className="text-muted-foreground">Obligations deducted</span><strong>{money(scenario.obligations)}</strong></div>
                  <div className="flex justify-between gap-2"><span className="text-muted-foreground">Available EMI capacity</span><strong>{money(scenario.available)}</strong></div>
                  <div className="border-t pt-3"><p className="text-xs text-muted-foreground">Indicative eligible loan amount</p><p className="text-xl font-bold text-primary">{money(scenario.amount)}</p></div>
                  <div className="flex justify-between gap-2"><span className="text-muted-foreground">Estimated EMI</span><strong>{money(scenario.emi)}</strong></div>
                </div>
              </div>)}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="no-print xl:sticky xl:top-20">
            <CardHeader><CardTitle className="text-base">Prepare client report</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">Generate a print-ready eligibility assessment with customer details, ITR summary, obligation table, calculation assumptions and all three eligibility scenarios.</p>
              <Button className="w-full" onClick={printReport}><FileDown className="mr-2 size-4" />Prepare / Save as PDF</Button>
              <p className="text-xs text-muted-foreground">In the print dialog, choose “Save as PDF”. The report is generated in your browser and is not submitted to a lender.</p>
            </CardContent>
          </Card>
          <Card className="no-print">
            <CardHeader><CardTitle className="text-base">Calculation rules</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p><strong className="text-foreground">Retail:</strong> 60% obligation cap when average monthly income is above ₹75,000; otherwise 50%.</p>
              <p><strong className="text-foreground">MSME:</strong> Editable obligation cap; apply the selected bank's policy.</p>
              <p>Eligible principal is calculated as the present value of the available monthly EMI capacity at the entered interest rate and tenure.</p>
              <p>All results are indicative and subject to lender underwriting, property valuation, legal checks and credit approval.</p>
            </CardContent>
          </Card>
        </aside>
      </div>

      <section className="report-print hidden print:block">
        <header className="border-b-2 border-slate-800 pb-4">
          <div className="flex items-center justify-between gap-4">
            <div><div className="text-2xl font-black tracking-wide text-slate-900">SCORECARE</div><div className="text-xs font-semibold tracking-[0.22em] text-slate-600">SOLUTIONS</div><p className="mt-1 text-xs text-slate-500">Credit & Financial Assistance</p></div>
            <div className="text-right text-xs text-slate-600"><p>Mortgage Loan Eligibility Assessment</p><p>Generated: {new Date().toLocaleString("en-IN")}</p></div>
          </div>
        </header>
        <h1 className="mt-5 text-xl font-bold">Mortgage Loan Eligibility Report</h1>
        <p className="mt-1 text-xs text-slate-500">Indicative assessment only · Confidential client document</p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <p><b>Customer:</b> {customerName || "—"}</p><p><b>Mobile:</b> {mobile || "—"}</p>
          <p><b>Bank:</b> {selectedBank}</p><p><b>Loan type:</b> {loanType}</p><p><b>Product:</b> {product}</p><p><b>Interest / Tenure:</b> {annualRate}% / {tenure} years</p>
        </div>
        <h2 className="mt-6 border-b pb-2 font-bold">Income assessment</h2>
        <table className="mt-2 w-full border-collapse text-sm"><tbody>
          <tr><td className="border p-2">ITR income FY {years[0]}</td><td className="border p-2 text-right">{money(annualOne)}</td></tr>
          <tr><td className="border p-2">ITR income FY {years[1]}</td><td className="border p-2 text-right">{money(annualTwo)}</td></tr>
          <tr><td className="border p-2">Combined two-year income</td><td className="border p-2 text-right">{money(combined)}</td></tr>
          <tr><td className="border p-2">Average annual income</td><td className="border p-2 text-right">{money(averageAnnual)}</td></tr>
          <tr><td className="border p-2">Average monthly income</td><td className="border p-2 text-right">{money(averageMonthly)}</td></tr>
          <tr><td className="border p-2">Obligation cap / FOIR</td><td className="border p-2 text-right">{foir}% ({money(obligationCap)})</td></tr>
        </tbody></table>
        <h2 className="mt-6 border-b pb-2 font-bold">Existing obligations</h2>
        <table className="mt-2 w-full border-collapse text-sm"><thead><tr><th className="border bg-slate-100 p-2 text-left">Loan name</th><th className="border bg-slate-100 p-2 text-right">Monthly EMI</th><th className="border bg-slate-100 p-2 text-center">Excluded in comparison</th></tr></thead><tbody>
          {obligations.length ? obligations.map((item) => <tr key={item.id}><td className="border p-2">{item.name}</td><td className="border p-2 text-right">{money(Number(item.emi) || 0)}</td><td className="border p-2 text-center">{item.excludeFromComparison ? "Yes" : "No"}</td></tr>) : <tr><td className="border p-2" colSpan={3}>No existing obligations declared.</td></tr>}
          <tr><td className="border p-2 font-bold">Total monthly obligations</td><td className="border p-2 text-right font-bold">{money(allObligations)}</td><td className="border p-2"></td></tr>
        </tbody></table>
        <h2 className="mt-6 border-b pb-2 font-bold">Loan eligibility comparison</h2>
        <table className="mt-2 w-full border-collapse text-sm"><thead><tr><th className="border bg-slate-100 p-2 text-left">Scenario</th><th className="border bg-slate-100 p-2 text-right">Obligations</th><th className="border bg-slate-100 p-2 text-right">EMI capacity</th><th className="border bg-slate-100 p-2 text-right">Eligible loan</th><th className="border bg-slate-100 p-2 text-right">Estimated EMI</th></tr></thead><tbody>
          {scenarios.map((scenario) => <tr key={scenario.key}><td className="border p-2">{scenario.title}</td><td className="border p-2 text-right">{money(scenario.obligations)}</td><td className="border p-2 text-right">{money(scenario.available)}</td><td className="border p-2 text-right font-bold">{money(scenario.amount)}</td><td className="border p-2 text-right">{money(scenario.emi)}</td></tr>)}
        </tbody></table>
        <div className="mt-6 rounded border p-3 text-xs text-slate-600"><b>Important:</b> This report is an indicative calculation based on income and obligations entered by the user. It is not a loan sanction, commitment, credit decision or guarantee of approval. Actual eligibility is determined solely by the selected lender after its credit, income, property, legal and valuation checks. MSME obligation cap must be verified against the bank's current policy.</div>
        <footer className="mt-8 border-t pt-3 text-xs text-slate-500">ScoreCare Solutions · Opp. of State Bank of India, Dhemaji Branch, Dhemaji – 787057 · Ph: 8876296246 · scorecare.in</footer>
      </section>

      <style jsx global>{`
        @media print {
          @page { size: A4; margin: 14mm; }
          body { background: #fff !important; color: #111827 !important; }
          body * { visibility: hidden !important; }
          .report-print, .report-print * { visibility: visible !important; }
          .report-print { display: block !important; position: absolute; inset: 0; width: 100%; color: #111827; font-size: 10pt; }
          .no-print { display: none !important; }
        }
      `}</style>
    </div>
  );
}
