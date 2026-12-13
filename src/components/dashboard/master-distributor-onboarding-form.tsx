"use client";

import * as React from "react";
import { FileUp } from "lucide-react";
import { toast } from "sonner";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { errorMessage } from "@/components/dashboard/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/shared";

export type OnboardingFormProps = {
  /** "distributor" or "direct_partner" — decides which endpoint is used. */
  applicantType: "distributor" | "direct_partner";
  title: string;
  description: string;
  requireBusinessName: boolean;
};

const INITIAL = {
  name: "",
  business_name: "",
  owner_name: "",
  mobile: "",
  email: "",
  state: "",
  district: "",
  pincode: "",
  address: "",
  business_type: "",
  pan_number: "",
  bank_name: "",
  bank_account_number: "",
  bank_account_name: "",
  bank_ifsc: "",
};

export default function OnboardingFormPage(props: OnboardingFormProps) {
  const [form, setForm] = React.useState(INITIAL);
  const [files, setFiles] = React.useState<File[]>([]);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const set = (key: keyof typeof INITIAL) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (value) payload.append(key, value);
      });
      files.forEach((file) => payload.append("documents[]", file));

      const result =
        props.applicantType === "distributor"
          ? await masterDistributor.submitDistributorOnboarding(payload)
          : await masterDistributor.submitDirectPartnerOnboarding(payload);

      toast.success(
        `Onboarding submitted. Reference number ${result.reference_no}. An admin will review the application.`,
      );
      setForm(INITIAL);
      setFiles([]);
    } catch (err) {
      setError(errorMessage(err, "Could not submit the onboarding application."));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={props.title} description={props.description} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Applicant details</CardTitle>
          <CardDescription>
            The application is forwarded to the SetuServe admin for approval. The applicant is not
            activated until the admin approves it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-6" onSubmit={submit} noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="md-name">
                  Contact name<span className="text-destructive"> *</span>
                </Label>
                <Input id="md-name" value={form.name} onChange={set("name")} required maxLength={150} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="md-business">
                  Business name
                  {props.requireBusinessName ? <span className="text-destructive"> *</span> : null}
                </Label>
                <Input
                  id="md-business"
                  value={form.business_name}
                  onChange={set("business_name")}
                  required={props.requireBusinessName}
                  maxLength={190}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="md-owner">Owner name</Label>
                <Input id="md-owner" value={form.owner_name} onChange={set("owner_name")} maxLength={150} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="md-mobile">
                  Mobile<span className="text-destructive"> *</span>
                </Label>
                <Input id="md-mobile" value={form.mobile} onChange={set("mobile")} required maxLength={20} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="md-email">Email</Label>
                <Input id="md-email" type="email" value={form.email} onChange={set("email")} maxLength={190} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="md-business-type">Business type</Label>
                <Input
                  id="md-business-type"
                  value={form.business_type}
                  onChange={set("business_type")}
                  maxLength={80}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="md-state">State</Label>
                <Input id="md-state" value={form.state} onChange={set("state")} maxLength={80} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="md-district">District</Label>
                <Input id="md-district" value={form.district} onChange={set("district")} maxLength={80} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="md-pincode">Pincode</Label>
                <Input id="md-pincode" value={form.pincode} onChange={set("pincode")} maxLength={10} />
              </div>

              <div className="space-y-2 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="md-address">Address</Label>
                <Textarea
                  id="md-address"
                  value={form.address}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, address: event.target.value }))
                  }
                  maxLength={1000}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="md-pan">PAN number</Label>
                <Input id="md-pan" value={form.pan_number} onChange={set("pan_number")} maxLength={20} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="md-bank">Bank name</Label>
                <Input id="md-bank" value={form.bank_name} onChange={set("bank_name")} maxLength={120} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="md-account">Bank account number</Label>
                <Input
                  id="md-account"
                  value={form.bank_account_number}
                  onChange={set("bank_account_number")}
                  maxLength={40}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="md-account-name">Bank account name</Label>
                <Input
                  id="md-account-name"
                  value={form.bank_account_name}
                  onChange={set("bank_account_name")}
                  maxLength={120}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="md-ifsc">Bank IFSC</Label>
                <Input id="md-ifsc" value={form.bank_ifsc} onChange={set("bank_ifsc")} maxLength={20} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="md-documents">KYC documents</Label>
              <Input
                id="md-documents"
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.pdf"
                onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
              />
              <p className="text-xs text-muted-foreground">
                JPG, PNG or PDF, up to 5 MB per file. You can also upload documents later from the
                onboarding list.
              </p>
              {files.length > 0 ? (
                <ul className="space-y-1 text-sm text-muted-foreground">
                  {files.map((file) => (
                    <li key={`${file.name}-${file.size}`} className="flex items-center gap-2">
                      <FileUp className="size-3.5" aria-hidden />
                      {file.name}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            {error ? <p className="text-sm text-destructive">{error}</p> : null}

            <Button type="submit" disabled={pending}>
              {pending ? "Submitting…" : "Submit onboarding application"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
