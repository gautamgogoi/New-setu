"use client";

import * as React from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ErrorBanner, PageHeader, RefreshButton } from "@/components/dashboard/shared";

type Mapping = { id: number; user_id: number; email_address: string; mailbox_resource_id: string; is_active: boolean; name: string };
type UserOption = { id: number; name: string; email: string };
type MailSettings = { provider: string; configured: boolean; base_url: string; token_hint: string | null; updated_at: string | null };

export default function AdminMailboxesPage() {
  const [rows, setRows] = React.useState<Mapping[]>([]);
  const [users, setUsers] = React.useState<UserOption[]>([]);
  const [settings, setSettings] = React.useState<MailSettings | null>(null);
  const [userId, setUserId] = React.useState("");
  const [resourceId, setResourceId] = React.useState("");
  const [apiToken, setApiToken] = React.useState("");
  const [baseUrl, setBaseUrl] = React.useState("https://api.mail.hostinger.com");
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [savingSettings, setSavingSettings] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [notice, setNotice] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, u, s] = await Promise.all([
        api<{ data: Mapping[] }>("/admin/mailboxes/mappings"),
        api<{ data: UserOption[] }>("/admin/mailboxes/eligible-users"),
        api<{ data: MailSettings }>("/admin/mailboxes/settings"),
      ]);
      setRows(m.data ?? []);
      setUsers(u.data ?? []);
      setSettings(s.data);
      setBaseUrl(s.data?.base_url ?? "https://api.mail.hostinger.com");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load mailbox settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { void load(); }, [load]);

  async function saveMapping(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await api("/admin/mailboxes/mappings", {
        method: "POST",
        body: { user_id: Number(userId), mailbox_resource_id: resourceId, is_active: true },
      });
      setUserId("");
      setResourceId("");
      setNotice("Mailbox linked successfully.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to link mailbox.");
    } finally {
      setSaving(false);
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!apiToken.trim()) {
      setError("Enter a new Hostinger Mail API token before saving.");
      return;
    }
    setSavingSettings(true);
    setError(null);
    setNotice(null);
    try {
      await api("/admin/mailboxes/settings", {
        method: "PUT",
        body: { api_token: apiToken.trim(), base_url: baseUrl.trim() },
      });
      setApiToken("");
      setNotice("Hostinger Mail API credentials saved securely. The token is not displayed again.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save mail provider settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Official Mailboxes"
        description="Manage the Hostinger Mail API connection and link official SetuServe accounts."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />
      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
      {notice ? <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{notice}</div> : null}

      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Hostinger Mail API connection</h2>
              <p className="text-sm text-muted-foreground">Server-side credentials for the company email service.</p>
            </div>
            <Badge variant={settings?.configured ? "default" : "secondary"}>{settings?.configured ? "Token configured" : "Not configured"}</Badge>
          </div>
          {settings?.configured ? (
            <p className="text-sm text-muted-foreground">
              Saved token: <span className="font-mono">{settings.token_hint ?? "••••••••"}</span>
              {settings.updated_at ? <span> · Last updated {new Date(settings.updated_at).toLocaleString()}</span> : null}
            </p>
          ) : (
            <p className="text-sm text-amber-700 dark:text-amber-300">Add the Hostinger Mail API token to enable inbox access and sending. Choose the Hostinger token scope that covers all company mailboxes.</p>
          )}
          <form onSubmit={saveSettings} className="grid gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="hostinger-mail-token">Hostinger Mail API token</label>
              <Input id="hostinger-mail-token" type="password" autoComplete="new-password" value={apiToken} onChange={e => setApiToken(e.target.value)} placeholder={settings?.configured ? "Enter a new token to replace the saved token" : "Paste API token"} required />
              <p className="mt-1 text-xs text-muted-foreground">The token is encrypted before it is stored in the database. It is never returned to the browser or shown again.</p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="hostinger-mail-api-url">API base URL</label>
              <Input id="hostinger-mail-api-url" type="url" value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder="https://api.mail.hostinger.com" required />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={savingSettings || !apiToken.trim()}>{savingSettings ? "Saving securely…" : settings?.configured ? "Replace API token" : "Save API configuration"}</Button>
              {settings?.configured ? <span className="text-xs text-muted-foreground">Existing token remains active until a replacement is saved.</span> : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <h2 className="mb-1 text-base font-semibold">Link an employee mailbox</h2>
          <p className="mb-4 text-sm text-muted-foreground">Link an existing Hostinger mailbox to an official SetuServe user account.</p>
          <form onSubmit={saveMapping} className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <div>
              <label className="mb-1 block text-sm font-medium">Official user</label>
              <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={userId} onChange={e => setUserId(e.target.value)} required>
                <option value="">Select official account</option>
                {users.map(u => <option key={u.id} value={u.id}>{u.name} · {u.email}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Hostinger mailbox resource ID</label>
              <Input value={resourceId} onChange={e => setResourceId(e.target.value)} placeholder="Paste resource ID" required />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={saving || !userId || !resourceId}>{saving ? "Saving…" : "Link mailbox"}</Button>
            </div>
          </form>
          <p className="mt-3 text-xs text-muted-foreground">This links an existing mailbox; it does not create the mailbox or change its password.</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="divide-y p-0">
          <div className="p-4"><h2 className="font-semibold">Linked official accounts</h2></div>
          {rows.map(row => (
            <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-medium">{row.name}</p>
                <p className="text-sm text-muted-foreground">{row.email_address}</p>
                <p className="font-mono text-xs text-muted-foreground">{row.mailbox_resource_id}</p>
              </div>
              <Badge variant={row.is_active ? "default" : "secondary"}>{row.is_active ? "Active" : "Inactive"}</Badge>
            </div>
          ))}
          {!loading && rows.length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">No mailboxes linked yet.</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}
