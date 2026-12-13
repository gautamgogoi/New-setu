"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ApiRequestError } from "@/lib/api";
import { cn } from "@/lib/utils";

export type FormFieldDef = {
  name: string;
  label: string;
  type: "text" | "email" | "tel" | "password" | "select" | "textarea" | "number" | "checkbox";
  placeholder?: string;
  options?: { value: string; label: string }[];
  required?: boolean;
  hint?: string;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  patternMessage?: string;
  min?: number;
  max?: number;
  colSpan?: 1 | 2;
  linkHref?: string;
  linkLabel?: string;
};

export type FormValues = Record<string, string>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_RE = /^[6-9]\d{9}$/;

export function validateField(field: FormFieldDef, rawValue: string): string | undefined {
  const value = (rawValue ?? "").trim();
  if (field.type === "checkbox") {
    return field.required && value !== "1" ? `${field.label} is required.` : undefined;
  }
  if (!value) {
    return field.required ? `${field.label} is required.` : undefined;
  }
  if (field.type === "email" && !EMAIL_RE.test(value)) {
    return "Enter a valid email address.";
  }
  if (field.type === "tel" && !MOBILE_RE.test(value.replace(/\s|-/g, ""))) {
    return "Enter a valid 10-digit Indian mobile number.";
  }
  if (field.minLength && value.length < field.minLength) {
    return `${field.label} must be at least ${field.minLength} characters.`;
  }
  if (field.maxLength && value.length > field.maxLength) {
    return `${field.label} must be ${field.maxLength} characters or fewer.`;
  }
  if (field.pattern && !field.pattern.test(value)) {
    return field.patternMessage ?? `${field.label} is not valid.`;
  }
  if (field.type === "number") {
    const num = Number(value);
    if (Number.isNaN(num)) return `${field.label} must be a number.`;
    if (field.min !== undefined && num < field.min) {
      return `${field.label} must be ${field.min} or more.`;
    }
    if (field.max !== undefined && num > field.max) {
      return `${field.label} must be ${field.max} or less.`;
    }
  }
  return undefined;
}

export function SiteForm({
  fields,
  submitLabel,
  onSubmit,
  successMessage,
  intro,
  className,
  defaultValues,
}: {
  fields: FormFieldDef[];
  submitLabel: string;
  onSubmit: (values: FormValues) => Promise<void>;
  successMessage?: string;
  intro?: string;
  className?: string;
  defaultValues?: Partial<FormValues>;
}) {
  const [values, setValues] = React.useState<FormValues>(() =>
    Object.fromEntries(
      fields.map((field) => [field.name, defaultValues?.[field.name] ?? ""]),
    ),
  );
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const fieldRefs = React.useRef<Record<string, HTMLElement | null>>({});

  const setValue = (name: string, value: string) => {
    setValues((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => {
      if (!previous[name]) return previous;
      const next = { ...previous };
      delete next[name];
      return next;
    });
  };

  const validateAll = (): Record<string, string> => {
    const next: Record<string, string> = {};
    fields.forEach((field) => {
      const message = validateField(field, values[field.name] ?? "");
      if (message) next[field.name] = message;
    });
    setErrors(next);
    return next;
  };

  const handleBlur = (field: FormFieldDef) => {
    const message = validateField(field, values[field.name] ?? "");
    setErrors((previous) => {
      const next = { ...previous };
      if (message) next[field.name] = message;
      else delete next[field.name];
      return next;
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const validationErrors = validateAll();
    if (Object.keys(validationErrors).length > 0) {
      toast.error("Please fix the highlighted fields.");
      const firstErrorField = fields.find((field) => validationErrors[field.name]);
      window.requestAnimationFrame(() => {
        fieldRefs.current[firstErrorField?.name ?? ""]?.focus?.();
      });
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(values);
      if (successMessage) toast.success(successMessage);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFormError(error.message);
        const fieldErrors: Record<string, string> = {};
        Object.entries(error.fieldErrors ?? {}).forEach(([key, messages]) => {
          if (messages && messages.length > 0) fieldErrors[key] = messages[0];
        });
        if (Object.keys(fieldErrors).length > 0) {
          setErrors((previous) => ({ ...previous, ...fieldErrors }));
          toast.error(error.message || "Please check the highlighted fields.");
        } else {
          toast.error(error.message || "Something went wrong. Please try again.");
        }
      } else {
        const message =
          error instanceof Error ? error.message : "Something went wrong. Please try again.";
        setFormError(message);
        toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const errorId = (name: string) => `${name}-error`;
  const hintId = (name: string) => `${name}-hint`;

  return (
    <form onSubmit={handleSubmit} noValidate className={cn("space-y-5", className)}>
      {intro ? <p className="text-sm text-muted-foreground">{intro}</p> : null}

      {formError ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {formError}
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        {fields.map((field) => {
          const error = errors[field.name];
          const describedBy = [error ? errorId(field.name) : null, field.hint ? hintId(field.name) : null]
            .filter(Boolean)
            .join(" ");
          const wide = field.colSpan === 2;

          return (
            <div key={field.name} className={cn("space-y-2", wide && "sm:col-span-2")}>
              {field.type !== "checkbox" ? (
                <Label htmlFor={field.name}>
                  {field.label}
                  {field.required ? <span className="ml-0.5 text-destructive">*</span> : null}
                </Label>
              ) : null}

              {field.type === "checkbox" ? (
                <div className="flex items-start gap-3 rounded-lg border border-border px-3 py-3">
                  <input
                    id={field.name}
                    name={field.name}
                    type="checkbox"
                    checked={values[field.name] === "1"}
                    onChange={(event) => setValue(field.name, event.target.checked ? "1" : "")}
                    aria-invalid={Boolean(error)}
                    aria-describedby={describedBy || undefined}
                    className="mt-1 size-4 shrink-0 rounded border-border accent-brand-blue"
                    ref={(node) => { fieldRefs.current[field.name] = node; }}
                  />
                  <Label htmlFor={field.name} className="cursor-pointer text-sm leading-6">
                    {field.label}
                    {field.required ? <span className="ml-0.5 text-destructive">*</span> : null}
                  </Label>
                </div>
              ) : field.type === "select" ? (
                <Select
                  value={values[field.name] ?? ""}
                  onValueChange={(value) => setValue(field.name, value)}
                >
                  <SelectTrigger
                    id={field.name}
                    aria-invalid={Boolean(error)}
                    aria-describedby={describedBy || undefined}
                    className="h-11 w-full text-base"
                  >
                    <SelectValue placeholder={field.placeholder ?? "Select an option"} />
                  </SelectTrigger>
                  <SelectContent>
                    {(field.options ?? []).map((option) => (
                      <SelectItem key={option.value} value={option.value} className="min-h-11">
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : field.type === "textarea" ? (
                <Textarea
                  id={field.name}
                  name={field.name}
                  value={values[field.name] ?? ""}
                  onChange={(event) => setValue(field.name, event.target.value)}
                  onBlur={() => handleBlur(field)}
                  placeholder={field.placeholder}
                  aria-invalid={Boolean(error)}
                  aria-describedby={describedBy || undefined}
                  className="min-h-28 text-base"
                  ref={(node) => {
                    fieldRefs.current[field.name] = node;
                  }}
                />
              ) : (
                <Input
                  id={field.name}
                  name={field.name}
                  type={field.type === "number" ? "number" : field.type}
                  value={values[field.name] ?? ""}
                  onChange={(event) => setValue(field.name, event.target.value)}
                  onBlur={() => handleBlur(field)}
                  placeholder={field.placeholder}
                  autoComplete={field.autoComplete}
                  inputMode={field.inputMode}
                  aria-invalid={Boolean(error)}
                  aria-describedby={describedBy || undefined}
                  className="h-11 text-base"
                  ref={(node) => {
                    fieldRefs.current[field.name] = node;
                  }}
                />
              )}

              {field.hint || (field.linkHref && field.linkLabel) ? (
                <p id={hintId(field.name)} className="text-xs text-muted-foreground">
                  {field.hint ? <>{field.hint} </> : null}
                  {field.linkHref && field.linkLabel ? (
                    <Link href={field.linkHref} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-blue underline underline-offset-2">
                      {field.linkLabel}
                    </Link>
                  ) : null}
                </p>
              ) : null}

              {error ? (
                <p id={errorId(field.name)} role="alert" className="text-xs font-medium text-destructive">
                  {error}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      <Button
        type="submit"
        disabled={submitting}
        className="min-h-11 w-full bg-brand-blue text-brand-blue-foreground hover:bg-brand-blue/90 sm:w-auto"
      >
        {submitting ? (
          <>
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
            />
            {submitLabel}…
          </>
        ) : (
          submitLabel
        )}
      </Button>
    </form>
  );
}
