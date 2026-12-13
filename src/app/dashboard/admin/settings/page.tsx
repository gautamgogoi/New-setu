"use client";

import * as React from "react";
import { toast } from "sonner";

import { api, qs, type Paginated } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  EmptyState,
  ErrorBanner,
  InlineError,
  PageHeader,
  Pager,
  RefreshButton,
  SectionCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  TableWrap,
  useResource,
} from "@/components/dashboard/shared";
import type { AuditLog } from "@/components/dashboard/types";

const GROUPS = [
  { key: "general", label: "General" },
  { key: "application", label: "Application" },
  { key: "wallet", label: "Wallet" },
  { key: "commission", label: "Commission" },
  { key: "payment", label: "Payment gateway" },
  { key: "sms", label: "SMS" },
  { key: "email", label: "Email" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "ai", label: "AI / OpenRouter" },
];

type SettingMeta = {
  type?: string;
  is_secret?: boolean;
};

type SettingsGroupResponse = {
  group?: string;
  data?: Record<string, unknown>;
  meta?: Record<string, SettingMeta>;
};

const SECRET_PATTERN = /(key|secret|password|token|credential|signature|salt)/i;
const MASK = "••••••••";

function isSecretKey(key: string, meta?: SettingMeta): boolean {
  if (meta?.is_secret !== undefined) return meta.is_secret;
  return SECRET_PATTERN.test(key);
}

function isLongKey(key: string): boolean {
  return /(description|note|message|template|body|rule|terms|policy|prompt)/i.test(key);
}

function isBooleanKey(key: string, meta?: SettingMeta): boolean {
  if (meta?.type === "boolean") return true;
  if (meta?.type) return false;
  return /(enabled|active|is_|allow|required|mandatory)/i.test(key);
}

function isNumberKey(key: string, meta?: SettingMeta): boolean {
  if (meta?.type === "integer" || meta?.type === "decimal") return true;
  if (meta?.type) return false;
  return /(limit|amount|percentage|percent|timeout|count|days|prefix_number|minimum|maximum|port)/i.test(
    key,
  );
}

function labelFor(key: string): string {
  return key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export default function SettingsPage() {
  const [group, setGroup] = React.useState("general");
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [secrets, setSecrets] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [auditPage, setAuditPage] = React.useState(1);

  const settings = useResource<SettingsGroupResponse>(`/settings/${group}`);
  const audit = useResource<Paginated<AuditLog> | AuditLog[]>(
    `/audit-logs${qs({ page: auditPage, per_page: 25 })}`,
  );

  const meta = settings.data?.meta ?? {};

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      const data = settings.data?.data ?? {};
      const next: Record<string, string> = {};
      Object.entries(data).forEach(([key, value]) => {
        if (value === null || value === undefined) return;
        if (typeof value === "object") {
          next[key] = JSON.stringify(value);
          return;
        }
        next[key] = String(value);
      });
      setValues(next);
      setSecrets({});
      setError(null);
    });
  }, [settings.data]);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, { value: unknown; type: string; is_secret: boolean }> = {};

      Object.entries(values).forEach(([key, value]) => {
        const keyMeta = meta[key];
        const secret = isSecretKey(key, keyMeta);

        // A blank secret field means "keep the stored value".
        if (secret) {
          const next = secrets[key];
          if (!next) return;
          payload[key] = { value: next, type: "string", is_secret: true };
          return;
        }

        if (isBooleanKey(key, keyMeta)) {
          payload[key] = {
            value: value === "true" || value === "1" || value === "yes",
            type: "boolean",
            is_secret: false,
          };
          return;
        }

        if (isNumberKey(key, keyMeta) && value !== "" && !Number.isNaN(Number(value))) {
          payload[key] = {
            value: Number(value),
            type: keyMeta?.type === "decimal" ? "decimal" : "integer",
            is_secret: false,
          };
          return;
        }

        payload[key] = { value, type: keyMeta?.type ?? "string", is_secret: false };
      });

      await api(`/settings/${group}`, { method: "PUT", body: { settings: payload } });
      toast.success("Settings saved");
      setSecrets({});
      await settings.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save settings";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const entries = Object.entries(values);
  const auditRows = Array.isArray(audit.data) ? audit.data : (audit.data?.data ?? []);
  const auditMeta = Array.isArray(audit.data) ? null : audit.data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Platform configuration. Secrets are masked and never displayed."
        actions={
          <RefreshButton onClick={() => void settings.reload()} pending={settings.loading} />
        }
      />

      <Tabs value={group} onValueChange={setGroup}>
        <TabsList className="flex-wrap">
          {GROUPS.map((g) => (
            <TabsTrigger key={g.key} value={g.key}>
              {g.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value={group} className="mt-4">
          <SectionCard
            title={`${GROUPS.find((g) => g.key === group)?.label ?? "Settings"} configuration`}
            description="Changes apply immediately across the platform."
            actions={
              <Button onClick={() => void save()} disabled={saving}>
                {saving ? "Saving…" : "Save settings"}
              </Button>
            }
          >
            {error ? <InlineError message={error} /> : null}
            {settings.loading ? (
              <TableSkeleton rows={4} cols={2} />
            ) : settings.error ? (
              <ErrorBanner message={settings.error} onRetry={() => void settings.reload()} />
            ) : entries.length === 0 ? (
              <EmptyState
                title="No settings in this group"
                description="Configure this group through the API or contact an administrator."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {entries.map(([key, value]) => {
                  const keyMeta = meta[key];
                  const secret = isSecretKey(key, keyMeta);

                  if (secret) {
                    return (
                      <div key={key} className="flex flex-col gap-2">
                        <Label htmlFor={`setting-${key}`}>{labelFor(key)}</Label>
                        <Input
                          id={`setting-${key}`}
                          type="password"
                          placeholder={MASK}
                          value={secrets[key] ?? ""}
                          onChange={(e) =>
                            setSecrets((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          className="h-11 text-base"
                          autoComplete="off"
                        />
                        <p className="text-xs text-muted-foreground">
                          Stored value is masked. Leave blank to keep it unchanged.
                        </p>
                      </div>
                    );
                  }

                  if (isBooleanKey(key, keyMeta)) {
                    const on = value === "true" || value === "1" || value === "yes";
                    return (
                      <div key={key} className="flex flex-col gap-2">
                        <Label htmlFor={`setting-${key}`}>{labelFor(key)}</Label>
                        <div className="flex items-center gap-3">
                          <Switch
                            id={`setting-${key}`}
                            checked={on}
                            onCheckedChange={(checked) =>
                              setValues((prev) => ({ ...prev, [key]: checked ? "true" : "false" }))
                            }
                          />
                          <span className="text-sm text-muted-foreground">
                            {on ? "Enabled" : "Disabled"}
                          </span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={key} className="flex flex-col gap-2">
                      <Label htmlFor={`setting-${key}`}>{labelFor(key)}</Label>
                      {isLongKey(key) ? (
                        <Textarea
                          id={`setting-${key}`}
                          value={value}
                          onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
                          className="min-h-24 text-base"
                        />
                      ) : (
                        <Input
                          id={`setting-${key}`}
                          type={isNumberKey(key, keyMeta) ? "number" : "text"}
                          inputMode={isNumberKey(key, keyMeta) ? "numeric" : undefined}
                          value={value}
                          onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
                          className="h-11 text-base"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>

          {group === "ai" ? (
            <Card className="mt-4">
              <CardContent className="pt-6 text-sm text-muted-foreground">
                The OpenRouter API key is stored in the database settings group and is never sent to
                the browser. When OpenRouter is enabled and reachable, form proposals are generated
                by the configured model. If the provider fails, the builder falls back to the local
                deterministic generator and tells you which provider produced the draft.
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>
      </Tabs>

      <SectionCard
        title="Audit log"
        description="Recent administrative actions across the platform."
        actions={
          <RefreshButton onClick={() => void audit.reload()} pending={audit.loading} />
        }
      >
        {audit.error ? (
          <ErrorBanner message={audit.error} onRetry={() => void audit.reload()} />
        ) : audit.loading && auditRows.length === 0 ? (
          <TableSkeleton cols={4} />
        ) : auditRows.length === 0 ? (
          <EmptyState title="No audit entries" description="Administrative actions will be listed here." />
        ) : (
          <>
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Actor</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditRows.map((log, index) => (
                    <TableRow key={String(log.id ?? index)}>
                      <TableCell className="text-sm">{log.user?.name ?? "System"}</TableCell>
                      <TableCell className="text-sm">{log.action ?? "—"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {log.subject_type
                          ? `${log.subject_type.replace(/_/g, " ")}${log.subject_id ? ` #${log.subject_id}` : ""}`
                          : "—"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDateTime(log.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
            {auditMeta ? (
              <div className="mt-4">
                <Pager
                  currentPage={auditMeta.current_page}
                  lastPage={auditMeta.last_page}
                  total={auditMeta.total}
                  onPageChange={setAuditPage}
                />
              </div>
            ) : null}
          </>
        )}
      </SectionCard>

      <Card>
        <CardContent className="pt-6 text-sm text-muted-foreground">
          Application ID prefix, commission rules and wallet configuration live in their own groups
          above.
        </CardContent>
      </Card>
    </div>
  );
}
