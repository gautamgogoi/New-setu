"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  MapPin,
  Upload,
} from "lucide-react";

import { api } from "@/lib/api";
import {
  BUSINESS_TYPES,
  DOCUMENT_TYPES,
  INDIAN_STATES,
} from "@/lib/field-agent-constants";
import { formatINR } from "@/lib/format";
import { LocationCapture, useGeolocation } from "@/components/dashboard/field-agent-geo";
import { useEnvelope } from "@/components/dashboard/field-agent-hooks";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ErrorBanner,
  Field,
  InlineError,
  LoadingBlock,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/dashboard/shared";
import type {
  FaCategory,
  FaPaymentPayload,
  FaRegistration,
} from "@/components/dashboard/field-agent-types";

const STEPS = [
  { id: "centre", label: "Centre", icon: Building2 },
  { id: "owner", label: "Owner", icon: FileCheck2 },
  { id: "location", label: "Location", icon: MapPin },
  { id: "kyc", label: "KYC", icon: Upload },
  { id: "review", label: "Review", icon: CheckCircle2 },
  { id: "payment", label: "Payment", icon: CreditCard },
] as const;

type FormState = {
  centre_name: string;
  owner_name: string;
  owner_mobile: string;
  alternate_mobile: string;
  email: string;
  owner_dob: string;
  gender: string;
  state: string;
  district: string;
  subdivision: string;
  village_town: string;
  address: string;
  pincode: string;
  centre_category_id: string;
  business_type: string;
  pan_number: string;
  aadhaar_last4: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_name: string;
  bank_ifsc: string;
  latitude: string;
  longitude: string;
  location_consent_given: boolean;
};

const EMPTY_FORM: FormState = {
  centre_name: "",
  owner_name: "",
  owner_mobile: "",
  alternate_mobile: "",
  email: "",
  owner_dob: "",
  gender: "",
  state: "",
  district: "",
  subdivision: "",
  village_town: "",
  address: "",
  pincode: "",
  centre_category_id: "",
  business_type: "RETAIL_CENTRE",
  pan_number: "",
  aadhaar_last4: "",
  bank_name: "",
  bank_account_number: "",
  bank_account_name: "",
  bank_ifsc: "",
  latitude: "",
  longitude: "",
  location_consent_given: false,
};

type UploadedDoc = { doc_type: string; file: File };

export default function OnboardCentrePage() {
  const router = useRouter();
  const categories = useEnvelope<FaCategory[]>("/field-agent/centre-categories");

  const [step, setStep] = React.useState(0);
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = React.useState<Record<string, string[]>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [registration, setRegistration] = React.useState<FaRegistration | null>(null);
  const [payment, setPayment] = React.useState<FaPaymentPayload | null>(null);
  const [documents, setDocuments] = React.useState<UploadedDoc[]>([]);
  const [docType, setDocType] = React.useState<string>("pan_card");
  const [uploading, setUploading] = React.useState(false);
  const [gatewayResult, setGatewayResult] = React.useState<
    { ok: boolean; message: string } | null
  >(null);

  const geo = useGeolocation();

  const set = (key: keyof FormState, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const stepFields: Record<number, (keyof FormState)[]> = {
    0: ["centre_name", "state", "district", "centre_category_id", "business_type"],
    1: ["owner_name", "owner_mobile", "email", "owner_dob", "gender"],
    2: ["address", "pincode", "subdivision", "village_town"],
    3: ["pan_number", "aadhaar_last4", "bank_name", "bank_account_number", "bank_account_name", "bank_ifsc"],
    4: [],
    5: [],
  };

  const validateStep = (index: number): boolean => {
    const next: Record<string, string[]> = {};

    for (const key of stepFields[index] ?? []) {
      const value = form[key];
      const label = key.replace(/_/g, " ");

      if (typeof value === "string" && value.trim() === "") {
        next[key] = [`The ${label} is required.`];
        continue;
      }

      if (key === "owner_mobile" && !/^[0-9]{10}$/.test(String(value))) {
        next[key] = ["Enter a 10 digit mobile number."];
      }

      if (key === "email" && value && !/^\S+@\S+\.\S+$/.test(String(value))) {
        next[key] = ["Enter a valid email address."];
      }

      if (key === "pincode" && value && !/^[0-9]{6}$/.test(String(value))) {
        next[key] = ["Enter a valid 6 digit PIN code."];
      }

      if (key === "aadhaar_last4" && value && !/^[0-9]{4}$/.test(String(value))) {
        next[key] = ["Enter the last 4 digits of the Aadhaar number."];
      }

      if (key === "pan_number" && value && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(value).toUpperCase())) {
        next[key] = ["Enter a valid PAN number, e.g. ABCDE1234F."];
      }

      if (key === "bank_ifsc" && value && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(value).toUpperCase())) {
        next[key] = ["Enter a valid IFSC code."];
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const goNext = () => {
    if (!validateStep(step)) {
      toast.error("Please correct the highlighted fields.");
      return;
    }
    setStep((prev) => Math.min(prev + 1, STEPS.length - 1));
  };

  const createDraft = async (): Promise<FaRegistration | null> => {
    setSaving(true);
    setSubmitError(null);

    try {
      const created = await api<{ data: FaRegistration }>("/field-agent/registrations", {
        method: "POST",
        body: {
          centre_name: form.centre_name,
          owner_name: form.owner_name,
          owner_mobile: form.owner_mobile,
          alternate_mobile: form.alternate_mobile || null,
          email: form.email || null,
          owner_dob: form.owner_dob || null,
          gender: form.gender || null,
          state: form.state,
          district: form.district,
          subdivision: form.subdivision || null,
          village_town: form.village_town || null,
          address: form.address || null,
          pincode: form.pincode || null,
          centre_category_id: form.centre_category_id ? Number(form.centre_category_id) : null,
          business_type: form.business_type,
          pan_number: form.pan_number ? form.pan_number.toUpperCase() : null,
          aadhaar_last4: form.aadhaar_last4 || null,
          bank_name: form.bank_name || null,
          bank_account_number: form.bank_account_number || null,
          bank_account_name: form.bank_account_name || null,
          bank_ifsc: form.bank_ifsc ? form.bank_ifsc.toUpperCase() : null,
          latitude: form.latitude ? Number(form.latitude) : null,
          longitude: form.longitude ? Number(form.longitude) : null,
          location_consent_given: form.location_consent_given,
        },
      });

      setRegistration(created.data);
      return created.data;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save the centre.";
      setSubmitError(message);
      toast.error(message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const uploadDocuments = async (target: FaRegistration) => {
    if (documents.length === 0) return;

    setUploading(true);
    try {
      const payload = new FormData();
      documents.forEach((doc) => {
        payload.append("documents[]", doc.file);
        payload.append("document_types[]", doc.doc_type);
      });

      await api(`/field-agent/registrations/${target.id}/documents`, {
        method: "POST",
        formData: payload,
      });

      toast.success("Documents uploaded.");
      setDocuments([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload the documents.");
    } finally {
      setUploading(false);
    }
  };

  const submitForPayment = async () => {
    const target = registration ?? (await createDraft());

    if (!target) return;

    if (documents.length > 0) {
      await uploadDocuments(target);
    }

    setSaving(true);
    setSubmitError(null);

    try {
      const result = await api<{ data: { registration: FaRegistration; payment: FaPaymentPayload } }>(
        `/field-agent/registrations/${target.id}/submit`,
        { method: "POST", body: {} },
      );

      setRegistration(result.data.registration);
      setPayment(result.data.payment);
      setStep(STEPS.length - 1);
      toast.success("Application submitted. Complete the application fee payment.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not submit the application.";
      setSubmitError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const verifyPayment = async (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => {
    if (!registration) return;

    setSaving(true);
    try {
      const result = await api<{ data: FaRegistration }>(
        `/field-agent/registrations/${registration.id}/payment/verify`,
        { method: "POST", body: payload },
      );

      setRegistration(result.data);
      setGatewayResult({
        ok: true,
        message: "Payment verified by the gateway. The application is now under review.",
      });
      toast.success("Payment verified.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Payment verification failed.";
      setGatewayResult({ ok: false, message });
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const reportFailedPayment = async () => {
    if (!registration) return;

    setSaving(true);
    try {
      const result = await api<{ data: FaRegistration }>(
        `/field-agent/registrations/${registration.id}/payment/failed`,
        { method: "POST", body: { reason: "The payment was not completed at the gateway." } },
      );

      setRegistration(result.data);
      setGatewayResult({ ok: false, message: "The payment was not completed. You can retry it." });
      toast.error("Payment could not be completed. Please try again.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not record the failed payment.");
    } finally {
      setSaving(false);
    }
  };

  const progress = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Onboard a new centre"
        description="Register a retail service centre. The application fee of ₹2,000 is paid by the centre owner and is credited to the partner's Main Wallet after approval."
        actions={
          <Button asChild variant="outline">
            <Link href="/dashboard/field-agent/centres">
              <ArrowLeft className="size-4" aria-hidden />
              My centres
            </Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex items-center justify-between text-sm">
            <p className="font-medium">
              Step {step + 1} of {STEPS.length} · {STEPS[step].label}
            </p>
            <p className="text-muted-foreground">{progress}% complete</p>
          </div>
          <Progress value={progress} aria-label="Onboarding progress" />
          <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {STEPS.map((s, index) => {
              const Icon = s.icon;
              const state = index < step ? "done" : index === step ? "current" : "todo";
              return (
                <li key={s.id} className="flex flex-col items-center gap-1 text-center">
                  <span
                    className={
                      state === "todo"
                        ? "grid size-9 place-items-center rounded-full border bg-muted text-muted-foreground"
                        : "grid size-9 place-items-center rounded-full bg-brand-navy text-white"
                    }
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span
                    className={
                      state === "current"
                        ? "text-xs font-medium text-foreground"
                        : "text-xs text-muted-foreground"
                    }
                  >
                    {s.label}
                  </span>
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>

      {submitError ? <ErrorBanner message={submitError} /> : null}

      {step === 0 ? (
        <SectionCard title="Centre information" description="The basic details of the centre.">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Centre name" htmlFor="centre_name" required error={errors.centre_name?.[0]}>
              <Input
                id="centre_name"
                value={form.centre_name}
                onChange={(e) => set("centre_name", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <Field
              label="Centre category"
              htmlFor="centre_category_id"
              required
              error={errors.centre_category_id?.[0]}
            >
              <Select
                value={form.centre_category_id}
                onValueChange={(v) => set("centre_category_id", v)}
              >
                <SelectTrigger id="centre_category_id" className="h-11 w-full">
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  {(categories.data ?? []).map((category) => (
                    <SelectItem key={category.id} value={String(category.id)}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Business type" htmlFor="business_type" required>
              <Select
                value={form.business_type}
                onValueChange={(v) => set("business_type", v)}
              >
                <SelectTrigger id="business_type" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BUSINESS_TYPES.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="State" htmlFor="state" required error={errors.state?.[0]}>
              <Select value={form.state} onValueChange={(v) => set("state", v)}>
                <SelectTrigger id="state" className="h-11 w-full">
                  <SelectValue placeholder="Select a state" />
                </SelectTrigger>
                <SelectContent>
                  {INDIAN_STATES.map((state) => (
                    <SelectItem key={state} value={state}>
                      {state}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="District" htmlFor="district" required error={errors.district?.[0]}>
              <Input
                id="district"
                value={form.district}
                onChange={(e) => set("district", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
          </div>
        </SectionCard>
      ) : null}

      {step === 1 ? (
        <SectionCard title="Owner details" description="Who owns or manages the centre.">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Owner name" htmlFor="owner_name" required error={errors.owner_name?.[0]}>
              <Input
                id="owner_name"
                value={form.owner_name}
                onChange={(e) => set("owner_name", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <Field
              label="Owner mobile"
              htmlFor="owner_mobile"
              required
              error={errors.owner_mobile?.[0]}
              hint="A 10 digit mobile number without the country code."
            >
              <Input
                id="owner_mobile"
                inputMode="numeric"
                maxLength={10}
                value={form.owner_mobile}
                onChange={(e) => set("owner_mobile", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Alternate mobile" htmlFor="alternate_mobile">
              <Input
                id="alternate_mobile"
                inputMode="numeric"
                maxLength={10}
                value={form.alternate_mobile}
                onChange={(e) => set("alternate_mobile", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Email" htmlFor="email" error={errors.email?.[0]}>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Date of birth" htmlFor="owner_dob">
              <Input
                id="owner_dob"
                type="date"
                value={form.owner_dob}
                onChange={(e) => set("owner_dob", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Gender" htmlFor="gender">
              <Select value={form.gender} onValueChange={(v) => set("gender", v)}>
                <SelectTrigger id="gender" className="h-11 w-full">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
        </SectionCard>
      ) : null}

      {step === 2 ? (
        <SectionCard
          title="Address and location"
          description="Where the centre operates. The GPS position is captured once, with consent."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Address" htmlFor="address" required error={errors.address?.[0]} className="sm:col-span-2">
              <Textarea
                id="address"
                value={form.address}
                onChange={(e) => set("address", e.target.value)}
                className="min-h-20 text-base"
              />
            </Field>
            <Field label="Subdivision" htmlFor="subdivision">
              <Input
                id="subdivision"
                value={form.subdivision}
                onChange={(e) => set("subdivision", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Village / town" htmlFor="village_town">
              <Input
                id="village_town"
                value={form.village_town}
                onChange={(e) => set("village_town", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <Field label="PIN code" htmlFor="pincode" error={errors.pincode?.[0]}>
              <Input
                id="pincode"
                inputMode="numeric"
                maxLength={6}
                value={form.pincode}
                onChange={(e) => set("pincode", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <div className="sm:col-span-2">
              <LocationCapture
                consent={form.location_consent_given}
                onConsentChange={(v) => set("location_consent_given", v)}
                point={geo.point}
                onCapture={() => {
                  geo.capture();
                }}
                locating={geo.locating}
                error={geo.error}
                label="Capture centre location"
              />
              {geo.point ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      set("latitude", geo.point?.lat ?? "");
                      set("longitude", geo.point?.lng ?? "");
                    }}
                  >
                    Use this location
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    {form.latitude && form.longitude
                      ? `Saved: ${form.latitude}, ${form.longitude}`
                      : "Not saved on the form yet"}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        </SectionCard>
      ) : null}

      {step === 3 ? (
        <SectionCard
          title="KYC and bank details"
          description="Owner identity, bank account for payouts and the centre documents."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="PAN number" htmlFor="pan_number" error={errors.pan_number?.[0]}>
              <Input
                id="pan_number"
                value={form.pan_number}
                onChange={(e) => set("pan_number", e.target.value.toUpperCase())}
                className="h-11 text-base uppercase"
                placeholder="ABCDE1234F"
              />
            </Field>
            <Field
              label="Aadhaar last 4 digits"
              htmlFor="aadhaar_last4"
              error={errors.aadhaar_last4?.[0]}
              hint="Only the last 4 digits are stored."
            >
              <Input
                id="aadhaar_last4"
                inputMode="numeric"
                maxLength={4}
                value={form.aadhaar_last4}
                onChange={(e) => set("aadhaar_last4", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Bank name" htmlFor="bank_name" error={errors.bank_name?.[0]}>
              <Input
                id="bank_name"
                value={form.bank_name}
                onChange={(e) => set("bank_name", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <Field
              label="Bank account number"
              htmlFor="bank_account_number"
              error={errors.bank_account_number?.[0]}
            >
              <Input
                id="bank_account_number"
                inputMode="numeric"
                value={form.bank_account_number}
                onChange={(e) => set("bank_account_number", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <Field
              label="Bank account name"
              htmlFor="bank_account_name"
              error={errors.bank_account_name?.[0]}
            >
              <Input
                id="bank_account_name"
                value={form.bank_account_name}
                onChange={(e) => set("bank_account_name", e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <Field label="IFSC code" htmlFor="bank_ifsc" error={errors.bank_ifsc?.[0]}>
              <Input
                id="bank_ifsc"
                value={form.bank_ifsc}
                onChange={(e) => set("bank_ifsc", e.target.value.toUpperCase())}
                className="h-11 text-base uppercase"
                placeholder="SBIN0001234"
              />
            </Field>
          </div>

          <div className="mt-6 space-y-3">
            <p className="text-sm font-medium">Centre documents</p>
            <p className="text-xs text-muted-foreground">
              JPG, PNG or PDF, up to 5 MB each. Documents are stored privately and are only visible to
              the reviewing admin.
            </p>
            <div className="space-y-2">
              {documents.map((doc, index) => (
                <div
                  key={`${doc.doc_type}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
                >
                  <span className="text-sm">
                    {doc.file.name}
                    <span className="ml-2 text-xs text-muted-foreground">
                      {
                        DOCUMENT_TYPES.find((t) => t.value === doc.doc_type)?.label ?? doc.doc_type
                      }
                    </span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setDocuments((prev) => prev.filter((_, i) => i !== index))}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Document type" htmlFor="doc_type">
                <Select defaultValue="pan_card" onValueChange={(v) => setDocType(v)}>
                  <SelectTrigger id="doc_type" className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DOCUMENT_TYPES.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Choose a file" htmlFor="doc_file">
                <Input
                  id="doc_file"
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  className="h-11 text-base"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setDocuments((prev) => [...prev, { doc_type: docType, file }]);
                    e.target.value = "";
                  }}
                />
              </Field>
            </div>
          </div>
        </SectionCard>
      ) : null}

      {step === 4 ? (
        <SectionCard title="Review and submit" description="Check the details before submitting.">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            {[
              ["Centre name", form.centre_name],
              ["Category", (categories.data ?? []).find((c) => String(c.id) === form.centre_category_id)?.name ?? "—"],
              ["Business type", form.business_type],
              ["Owner", form.owner_name],
              ["Mobile", form.owner_mobile],
              ["Email", form.email || "—"],
              ["State", form.state],
              ["District", form.district],
              ["Address", form.address],
              ["PIN code", form.pincode],
              ["PAN", form.pan_number || "—"],
              ["Bank", form.bank_name || "—"],
              ["IFSC", form.bank_ifsc || "—"],
              ["Documents", documents.length ? `${documents.length} file(s) ready` : "None attached"],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-medium break-words">{value || "—"}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 rounded-lg border bg-muted/40 p-4">
            <p className="text-sm font-medium">Application fee: {formatINR(2000)}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              The centre owner pays the ₹2,000 application fee at the gateway. Once the payment is
              verified and the admin approves the application, the full ₹2,000 is credited to the
              partner&apos;s Main Wallet. The field agent does not receive any part of this payment.
            </p>
          </div>
        </SectionCard>
      ) : null}

      {step === 5 ? (
        <SectionCard
          title="Application fee payment"
          description="The application fee must be paid at the gateway before the centre can be reviewed."
        >
          {gatewayResult ? (
            <div
              className={
                gatewayResult.ok
                  ? "rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
                  : "rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              }
              role="status"
            >
              {gatewayResult.message}
            </div>
          ) : null}

          {registration ? (
            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Application</dt>
                <dd className="font-medium">{registration.registration_id}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge status={registration.status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Payment</dt>
                <dd>
                  <StatusBadge status={registration.payment_status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Amount</dt>
                <dd className="font-medium">{formatINR(registration.application_fee)}</dd>
              </div>
            </dl>
          ) : null}

          {payment ? (
            <div className="mt-4 space-y-3">
              <div className="rounded-lg border p-4">
                <p className="text-sm font-medium">Gateway checkout</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Order {payment.order_no} for {formatINR(payment.amount)}.
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  The gateway order id is {payment.gateway_order_id}. The payment is confirmed only by
                  a server side signature check — a screenshot or a UTR is never accepted as proof.
                </p>
              </div>
              <GatewayCheckout
                payment={payment}
                pending={saving}
                onVerified={verifyPayment}
                onFailed={reportFailedPayment}
              />
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-2">
            {registration?.payment_status === "SUCCESS" ? (
              <Button asChild>
                <Link href="/dashboard/field-agent/approval-status">
                  View approval status
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Button>
            ) : null}
            {registration?.payment_status === "FAILED" ? (
              <Button onClick={() => void submitForPayment()} disabled={saving}>
                Retry payment
              </Button>
            ) : null}
          </div>
        </SectionCard>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="outline"
          onClick={() => setStep((prev) => Math.max(prev - 1, 0))}
          disabled={step === 0 || saving}
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back
        </Button>

        {step < 4 ? (
          <Button onClick={goNext} disabled={saving}>
            Continue
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        ) : step === 4 ? (
          <Button onClick={() => void submitForPayment()} disabled={saving}>
            {saving ? "Submitting…" : "Submit and pay"}
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        ) : (
          <Button variant="outline" onClick={() => router.push("/dashboard/field-agent/centres")}>
            Done
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * The gateway checkout.
 *
 * In production the Razorpay checkout script opens the payment sheet and
 * hands the signature back to the server. When no gateway script is loaded
 * the panel offers the same server side verification explicitly, so the flow
 * always ends in a real, server verified payment.
 */
function GatewayCheckout({
  payment,
  pending,
  onVerified,
  onFailed,
}: {
  payment: FaPaymentPayload;
  pending: boolean;
  onVerified: (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => Promise<void>;
  onFailed: () => Promise<void>;
}) {
  const [paymentId, setPaymentId] = React.useState("");
  const [signature, setSignature] = React.useState("");

  const openRazorpay = async () => {
    const scriptId = "razorpay-checkout";
    const existing = document.getElementById(scriptId);

    if (!existing) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.id = scriptId;
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Could not load the payment gateway."));
        document.body.appendChild(script);
      });
    }

    const razorpay = (window as unknown as { Razorpay?: new (options: unknown) => { open: () => void } })
      .Razorpay;

    if (!razorpay) {
      toast.error("The payment gateway could not be opened on this device.");
      return;
    }

    const instance = new razorpay({
      key: payment.razorpay?.key ?? payment.key_id,
      amount: payment.razorpay?.amount ?? Number(payment.amount) * 100,
      currency: payment.currency,
      order_id: payment.razorpay?.order_id ?? payment.gateway_order_id,
      name: "SetuServe",
      description: "Centre registration application fee",
      handler: (response: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }) => {
    void onVerified({
      razorpay_order_id: response.razorpay_order_id,
      razorpay_payment_id: response.razorpay_payment_id,
      razorpay_signature: response.razorpay_signature,
    });
  },
    });

    instance.open();
  };

  return (
    <div className="space-y-4">
      <Button type="button" onClick={() => void openRazorpay()} disabled={pending} className="w-full sm:w-auto">
        <CreditCard className="size-4" aria-hidden />
        Pay {formatINR(payment.amount)} securely
      </Button>

      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer text-sm font-medium">
          Payment already completed on the gateway?
        </summary>
        <p className="mt-2 text-sm text-muted-foreground">
          Enter the gateway response to have it verified by the server. The payment is only accepted
          after the signature matches the configured gateway secret.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Gateway payment id" htmlFor="payment_id">
            <Input
              id="payment_id"
              value={paymentId}
              onChange={(e) => setPaymentId(e.target.value)}
              className="h-11 text-base"
            />
          </Field>
          <Field label="Gateway signature" htmlFor="signature">
            <Input
              id="signature"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              className="h-11 text-base"
            />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={pending || !paymentId || !signature}
            onClick={() =>
              void onVerified({
                razorpay_order_id: payment.razorpay?.order_id ?? payment.gateway_order_id ?? "",
                razorpay_payment_id: paymentId,
                razorpay_signature: signature,
              })
            }
          >
            Verify on the server
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => void onFailed()}>
            Report a failed payment
          </Button>
        </div>
      </details>
    </div>
  );
}
