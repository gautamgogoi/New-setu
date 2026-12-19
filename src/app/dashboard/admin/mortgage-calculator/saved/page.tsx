"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Calculator, FolderOpen, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/shared";

type Applicant = { id: number; name: string; relation: string; mobile: string; incomeOne: string; incomeTwo: string; obligations: { id: number; name: string; emi: string; excludeFromComparison: boolean }[] };
type SavedCalculation = {
  id: string; title: string; savedAt: string; mode: string; bank: string; otherBank: string;
  loanType: string; product: "Retail" | "MSME"; msmeFoir: string; rate: string; tenure: string;
  applicants: Applicant[]; summary: { eligibleLoan: number; estimatedEmi: number; applicantCount: number };
};
const STORAGE_KEY = "scorecare:mortgage-calculations:v1";
const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number.isFinite(value) ? value : 0);

export default function SavedMortgageCalculationsPage() {
  const [records, setRecords] = React.useState<SavedCalculation[]>([]);
  const [ready, setReady] = React.useState(false);

  const load = React.useCallback(() => {
    try {
      const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
      setRecords(Array.isArray(value) ? value : []);
    } catch {
      setRecords([]);
      toast.error("Saved calculation records could not be read.");
    } finally { setReady(true); }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const remove = (id: string) => {
    const next = records.filter((record) => record.id !== id);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setRecords(next);
    toast.success("Saved calculation deleted.");
  };

  return (
    <div className="w-full min-w-0 space-y-5">
      <PageHeader
        title="Saved Mortgage Calculations"
        description="Reopen a previous calculation, review the saved inputs, and update or recalculate it."
        actions={<Button asChild variant="outline"><Link href="/dashboard/admin/mortgage-calculator"><ArrowLeft className="mr-2 size-4" />Back to calculator</Link></Button>}
      />
      {!ready ? <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Loading saved calculations…</CardContent></Card> :
        records.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <FolderOpen className="size-10 text-muted-foreground" />
            <h2 className="font-semibold">No saved calculations yet</h2>
            <p className="max-w-md text-sm text-muted-foreground">Prepare an individual or joint report in the mortgage calculator. Each report action automatically saves the current calculation here.</p>
            <Button asChild><Link href="/dashboard/admin/mortgage-calculator"><Calculator className="mr-2 size-4" />Open calculator</Link></Button>
          </CardContent></Card>
        ) : (
          <div className="grid min-w-0 gap-3">
            {records.map((record) => (
              <Card key={record.id}>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="break-words text-base">{record.title}</CardTitle>
                      <p className="mt-1 text-xs text-muted-foreground">{new Date(record.savedAt).toLocaleString("en-IN")} · {record.mode === "combined" ? "Joint report" : "Individual report"}</p>
                    </div>
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{record.product}</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <div><p className="text-xs text-muted-foreground">Applicant(s)</p><p className="font-medium">{record.applicants.map((a) => a.name).filter(Boolean).join(", ") || "Not specified"}</p></div>
                    <div><p className="text-xs text-muted-foreground">Bank</p><p className="font-medium">{record.bank}</p></div>
                    <div><p className="text-xs text-muted-foreground">Loan type</p><p className="font-medium">{record.loanType}</p></div>
                    <div><p className="text-xs text-muted-foreground">Interest / Tenure</p><p className="font-medium">{record.rate}% / {record.tenure} years</p></div>
                    <div><p className="text-xs text-muted-foreground">Applicants</p><p className="font-medium">{record.summary?.applicantCount ?? record.applicants.length}</p></div>
                    <div><p className="text-xs text-muted-foreground">Indicative eligible loan</p><p className="font-semibold">{money(record.summary?.eligibleLoan ?? 0)}</p></div>
                    {record.mode === "combined" ? <div><p className="text-xs text-muted-foreground">Estimated EMI</p><p className="font-medium">{money(record.summary?.estimatedEmi ?? 0)}</p></div> : null}
                  </div>
                  <div className="flex flex-wrap gap-2 border-t pt-3">
                    <Button asChild><Link href={"/dashboard/admin/mortgage-calculator?saved=" + encodeURIComponent(record.id)}><Calculator className="mr-2 size-4" />Reopen & calculate</Link></Button>
                    <Button variant="outline" onClick={() => remove(record.id)}><Trash2 className="mr-2 size-4" />Delete</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      }
      <p className="text-xs text-muted-foreground">Saved calculations are stored in this browser on this device. They are not yet synced across users, devices or browsers.</p>
    </div>
  );
}
