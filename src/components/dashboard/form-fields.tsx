"use client";

import * as React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { InlineError } from "@/components/dashboard/shared";
import type { FormField } from "@/components/dashboard/types";

export type FormValues = Record<string, string | string[] | boolean>;
export type FormFiles = Record<string, File>;

export function fieldKey(field: FormField, index: number): string {
  return field.key ?? `${field.type}_${index + 1}`;
}

export function DynamicForm({
  fields,
  values,
  setValues,
  files,
  setFiles,
  errors,
  readOnlyKeys = [],
}: {
  fields: FormField[];
  values: FormValues;
  setValues: React.Dispatch<React.SetStateAction<FormValues>>;
  files: FormFiles;
  setFiles: React.Dispatch<React.SetStateAction<FormFiles>>;
  errors?: Record<string, string>;
  readOnlyKeys?: string[];
}) {
  const setValue = (key: string, value: string | string[] | boolean) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {fields.map((field, index) => {
        const key = fieldKey(field, index);
        const error = errors?.[key];
        const wide = ["long_text", "address", "declaration", "bank_details", "file_upload"].includes(
          field.type,
        );
        const inputId = `field-${key}`;
        const fieldIdentity = [field.key, field.name, field.label]
          .filter(Boolean)
          .join("_")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_");

        if (readOnlyKeys.includes(key) || readOnlyKeys.includes(fieldIdentity)) {
          return (
            <div key={key} className={`flex flex-col gap-2 ${wide ? "sm:col-span-2" : ""}`}>
              <Label>{field.label}</Label>
              <div className="flex min-h-11 items-center rounded-md border bg-muted/40 px-3 text-sm text-muted-foreground">
                {String(values[key] ?? "—")}
              </div>
            </div>
          );
        }

        return (
          <div key={key} className={`flex flex-col gap-2 ${wide ? "sm:col-span-2" : ""}`}>
            {field.type === "declaration" ? (
              <>
                <Label htmlFor={inputId}>
                  {field.label}
                  {field.required ? <span className="text-destructive"> *</span> : null}
                </Label>
                <div className="flex items-start gap-2 rounded-lg border p-3">
                  <Checkbox
                    id={inputId}
                    checked={values[key] === true}
                    onCheckedChange={(checked) => setValue(key, checked === true)}
                  />
                  <p className="text-sm text-muted-foreground">
                    {field.placeholder ?? "I declare that the information provided is true and correct."}
                  </p>
                </div>
              </>
            ) : field.type === "bank_details" ? (
              <>
                <Label>{field.label}</Label>
                <div className="grid grid-cols-1 gap-3 rounded-lg border p-3 sm:grid-cols-2">
                  {(
                    [
                      ["account_holder", "Account holder name"],
                      ["account_number", "Account number"],
                      ["ifsc", "IFSC code"],
                      ["bank_name", "Bank name"],
                    ] as const
                ).map(([suffix, label]) => (
                  <div key={suffix} className="flex flex-col gap-2">
                    <Label htmlFor={`${inputId}-${suffix}`}>{label}</Label>
                    <Input
                      id={`${inputId}-${suffix}`}
                      value={String(values[`${key}_${suffix}`] ?? "")}
                      onChange={(e) => setValue(`${key}_${suffix}`, e.target.value)}
                      className="h-11 text-base"
                    />
                  </div>
                ))}
                </div>
              </>
            ) : field.type === "checkbox" ? (
              <>
                <Label htmlFor={inputId}>
                  {field.label}
                  {field.required ? <span className="text-destructive"> *</span> : null}
                </Label>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id={inputId}
                    checked={values[key] === true}
                    onCheckedChange={(checked) => setValue(key, checked === true)}
                  />
                  <p className="text-sm text-muted-foreground">
                    {field.placeholder ?? "Yes, I agree"}
                  </p>
                </div>
              </>
            ) : field.type === "radio" ? (
              <>
                <Label>{field.label}</Label>
                <RadioGroup
                  value={String(values[key] ?? "")}
                  onValueChange={(v) => setValue(key, v)}
                  className="gap-2"
                >
                  {(field.options ?? []).map((option) => (
                    <div key={option} className="flex items-center gap-2">
                      <RadioGroupItem value={option} id={`${inputId}-${option}`} />
                      <Label htmlFor={`${inputId}-${option}`} className="font-normal">
                        {option}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </>
            ) : field.type === "multi_select" ? (
              <>
                <Label>{field.label}</Label>
                <div className="flex flex-col gap-2">
                  {(field.options ?? []).map((option) => {
                    const current = Array.isArray(values[key]) ? (values[key] as string[]) : [];
                    const checked = current.includes(option);
                    return (
                      <div key={option} className="flex items-center gap-2">
                        <Checkbox
                          id={`${inputId}-${option}`}
                          checked={checked}
                          onCheckedChange={(state) =>
                            setValue(
                              key,
                              state === true
                                ? [...current, option]
                                : current.filter((o) => o !== option),
                            )
                          }
                        />
                        <Label htmlFor={`${inputId}-${option}`} className="font-normal">
                          {option}
                        </Label>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : field.type === "dropdown" ? (
              <>
                <Label htmlFor={inputId}>
                  {field.label}
                  {field.required ? <span className="text-destructive"> *</span> : null}
                </Label>
                <Select
                  value={String(values[key] ?? "")}
                  onValueChange={(v) => setValue(key, v)}
                >
                  <SelectTrigger id={inputId} className="h-11 w-full">
                    <SelectValue placeholder={field.placeholder ?? "Select an option"} />
                  </SelectTrigger>
                  <SelectContent>
                    {(field.options ?? []).map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            ) : field.type === "file_upload" ? (
              <>
                <Label htmlFor={inputId}>
                  {field.label}
                  {field.required ? <span className="text-destructive"> *</span> : null}
                </Label>
                <Input
                  id={inputId}
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    setFiles((prev) => {
                      const next = { ...prev };
                      if (file) next[key] = file;
                      else delete next[key];
                      return next;
                    });
                  }}
                  className="h-11 text-base"
                />
                {files[key] ? (
                  <p className="text-xs text-muted-foreground">Selected: {files[key].name}</p>
                ) : null}
              </>
            ) : (
              <>
                <Label htmlFor={inputId}>
                  {field.label}
                  {field.required ? <span className="text-destructive"> *</span> : null}
                </Label>
                {field.type === "long_text" || field.type === "address" ? (
                  <Textarea
                    id={inputId}
                    value={String(values[key] ?? "")}
                    onChange={(e) => setValue(key, e.target.value)}
                    placeholder={field.placeholder}
                    className="min-h-24 text-base"
                  />
                ) : (
                  <Input
                    id={inputId}
                    type={
                      field.type === "number"
                        ? "number"
                        : field.type === "mobile"
                          ? "tel"
                          : field.type === "email"
                            ? "email"
                            : field.type === "date"
                              ? "date"
                              : field.type === "pincode"
                                ? "text"
                                : field.type === "pan"
                                  ? "text"
                                  : "text"
                    }
                    inputMode={
                      field.type === "mobile" || field.type === "pincode" ? "tel" : undefined
                    }
                    maxLength={field.type === "pan" ? 10 : field.type === "pincode" ? 6 : undefined}
                    value={String(values[key] ?? "")}
                    onChange={(e) =>
                      setValue(
                        key,
                        field.type === "pan" ? e.target.value.toUpperCase() : e.target.value,
                      )
                    }
                    placeholder={field.placeholder}
                    className="h-11 text-base"
                  />
                )}
              </>
            )}
            <InlineError message={error} />
          </div>
        );
      })}
    </div>
  );
}
