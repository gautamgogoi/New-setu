"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Field, InlineError } from "@/components/dashboard/shared";

export type SeoFieldOption = { value: string; label: string };

export type SeoFieldDef = {
  name: string;
  label: string;
  type: "text" | "textarea" | "number" | "select" | "switch" | "tags" | "date";
  options?: SeoFieldOption[];
  hint?: string;
  required?: boolean;
  placeholder?: string;
  rows?: number;
  className?: string;
};

export type SeoFormValues = Record<string, unknown>;

/**
 * The shared editor of every SEO resource.
 *
 * The same dialog serves the metadata, the keyword, the location, the
 * content, the FAQ, the redirect, the internal link, the setting, the
 * business profile, the schema setting and the social profile, so the
 * validation, the pending state and the error handling behave identically
 * everywhere.
 */
export function SeoFormDialog({
  open,
  onOpenChange,
  title,
  description,
  fields,
  values,
  onChange,
  onSubmit,
  pending,
  submitLabel = "Save",
  error,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  fields: SeoFieldDef[];
  values: SeoFormValues;
  onChange: (name: string, value: unknown) => void;
  onSubmit: () => void;
  pending?: boolean;
  submitLabel?: string;
  error?: string | null;
  children?: React.ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((field) => {
            const raw = values[field.name];
            const value = raw === null || raw === undefined ? "" : raw;

            return (
              <Field
                key={field.name}
                label={field.label}
                htmlFor={`seo-${field.name}`}
                hint={field.hint}
                required={field.required}
                className={field.type === "textarea" || field.type === "tags" ? "sm:col-span-2" : field.className}
              >
                {field.type === "textarea" ? (
                  <Textarea
                    id={`seo-${field.name}`}
                    rows={field.rows ?? 4}
                    value={String(value)}
                    placeholder={field.placeholder}
                    onChange={(event) => onChange(field.name, event.target.value)}
                  />
                ) : field.type === "tags" ? (
                  <Input
                    id={`seo-${field.name}`}
                    value={Array.isArray(value) ? value.join(", ") : String(value)}
                    placeholder={field.placeholder ?? "One value per comma"}
                    onChange={(event) =>
                      onChange(
                        field.name,
                        event.target.value
                          .split(",")
                          .map((item) => item.trim())
                          .filter((item) => item.length > 0),
                      )
                    }
                  />
                ) : field.type === "switch" ? (
                  <div className="flex min-h-11 items-center gap-3">
                    <Switch
                      id={`seo-${field.name}`}
                      checked={Boolean(value)}
                      onCheckedChange={(checked) => onChange(field.name, checked)}
                    />
                    <Label htmlFor={`seo-${field.name}`} className="font-normal text-muted-foreground">
                      {value ? "Yes" : "No"}
                    </Label>
                  </div>
                ) : field.type === "select" ? (
                  <Select
                    value={String(value)}
                    onValueChange={(next) => onChange(field.name, next)}
                  >
                    <SelectTrigger id={`seo-${field.name}`}>
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {(field.options ?? []).map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id={`seo-${field.name}`}
                    type={
                      field.type === "number"
                        ? "number"
                        : field.type === "date"
                          ? "date"
                          : "text"
                    }
                    value={String(value)}
                    placeholder={field.placeholder}
                    onChange={(event) => onChange(field.name, event.target.value)}
                  />
                )}
              </Field>
            );
          })}
        </div>

        {children}

        {error ? <InlineError message={error} /> : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={pending}>
            {pending ? "Saving…" : submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
