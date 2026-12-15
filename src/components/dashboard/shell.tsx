"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Volume2,
  VolumeX,
  LogOut,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { navForRole, pageTitleForPath, FIELD_AGENT_MOBILE_NAV, type NavItem } from "@/components/dashboard/nav";
import type { NotificationItem } from "@/components/dashboard/types";

function ShellSkeleton() {
  return (
    <div className="flex min-h-svh w-full bg-brand-surface">
      <div className="hidden w-64 shrink-0 bg-brand-navy p-4 md:block">
        <Skeleton className="h-8 w-40 bg-white/20" />
        <div className="mt-6 space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full bg-white/10" />
          ))}
        </div>
      </div>
      <div className="flex-1 space-y-4 p-4 sm:p-6">
        <Skeleton className="h-10 w-full" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    </div>
  );
}

function NavList({ items, pathname, onNavigate }: { items: NavItem[]; pathname: string; onNavigate?: () => void }) {
  const { can } = useAuth();
  const visibleItems = items.filter((item) => !item.permission || can(item.permission));
  return (
    <SidebarMenu>
      {visibleItems.map((item) => {
        const isActive =
          item.href.split("#")[0] === pathname ||
          (item.href.split("#")[0] !== "/dashboard/admin" &&
            pathname.startsWith(item.href.split("#")[0]) &&
            item.href.split("#")[0].split("/").length > 2);
        const Icon = item.icon;
        return (
          <SidebarMenuItem key={item.href + item.label}>
            <SidebarMenuButton
              asChild
              isActive={isActive}
              tooltip={item.label}
              className="min-h-11"
              aria-current={isActive ? "page" : undefined}
            >
              <Link href={item.href} onClick={onNavigate}>
                <Icon className="size-4" aria-hidden />
                <span>{item.label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

function MobileBottomNav({ pathname }: { pathname: string }) {
  const { setOpenMobile } = useSidebar();

  const isActive = (href: string) => {
    const base = href.split("#")[0];
    // The panel root only highlights on an exact match, otherwise every
    // sub page would keep "Home" highlighted.
    if (base === "/dashboard/field-agent") return pathname === base;
    return pathname === base || pathname.startsWith(`${base}/`);
  };

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 backdrop-blur md:hidden"
      aria-label="Field agent quick navigation"
    >
      <ul className="grid grid-cols-5">
        {FIELD_AGENT_MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const isMore = item.href === "__more__";
          const active = !isMore && isActive(item.href);

          const content = (
            <>
              <Icon className="size-5" aria-hidden />
              <span className="truncate">{item.label}</span>
            </>
          );

          const className = cn(
            "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-medium",
            active ? "text-brand-navy" : "text-muted-foreground",
          );

          return (
            <li key={item.href}>
              {isMore ? (
                <button
                  type="button"
                  onClick={() => setOpenMobile(true)}
                  className={className}
                  aria-label="Open the full menu"
                >
                  {content}
                </button>
              ) : (
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={className}
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function NotificationBell() {
  const [items, setItems] = React.useState<NotificationItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [soundEnabled, setSoundEnabled] = React.useState(false);
  const lastNotificationId = React.useRef<number | string | null>(null);
  const lastMailUid = React.useRef<number | null>(null);
  const soundEnabledRef = React.useRef(false);

  const playAlert = React.useCallback(() => {
    if (!soundEnabledRef.current || typeof window === "undefined") return;
    try {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const context = new AudioContextClass();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(880, context.currentTime);
      oscillator.frequency.setValueAtTime(660, context.currentTime + 0.12);
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.16, context.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.32);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.34);
      oscillator.onended = () => void context.close();
    } catch { /* Audio is optional and may be blocked by browser policy. */ }
  }, []);

  React.useEffect(() => {
    try {
      const enabled = window.localStorage.getItem("setuserve_notification_sound") === "on";
      soundEnabledRef.current = enabled;
      setSoundEnabled(enabled);
    } catch { /* Storage may be unavailable. */ }
  }, []);

  const toggleSound = () => {
    const next = !soundEnabledRef.current;
    soundEnabledRef.current = next;
    setSoundEnabled(next);
    try { window.localStorage.setItem("setuserve_notification_sound", next ? "on" : "off"); } catch { /* Storage may be unavailable. */ }
    if (next) playAlert();
  };

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<NotificationItem[] | { data: NotificationItem[] }>("/notifications");
      const nextItems = Array.isArray(res) ? res : (res?.data ?? []);
      const newest = nextItems[0]?.id ?? null;
      if (lastNotificationId.current !== null && newest !== null && String(newest) !== String(lastNotificationId.current)) {
        playAlert();
      }
      if (newest !== null) lastNotificationId.current = newest;
      setItems(nextItems);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [playAlert]);

  React.useEffect(() => {
    void load();
    const pollMailbox = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const result = await api<{data?: {uid?:number;id?:number}[]}>("/mailbox/messages?folder=INBOX&page=1&per_page=1");
        const latest = Number(result.data?.[0]?.uid ?? result.data?.[0]?.id ?? 0);
        if (latest > 0 && lastMailUid.current !== null && latest !== lastMailUid.current) playAlert();
        if (latest > 0) lastMailUid.current = latest;
      } catch { /* Mailbox may not be provisioned for this employee. */ }
    };
    void pollMailbox();
    const timer = window.setInterval(() => { void load(); void pollMailbox(); }, 20000);
    return () => window.clearInterval(timer);
  }, [load, playAlert]);

  const unread = items.filter((n) => !n.read_at).length;

  const markRead = async () => {
    try {
      await api("/notifications/read", { method: "POST", body: {} });
      toastSuccess("Notifications marked as read");
      void load();
    } catch {
      toastError("Could not mark notifications as read");
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11" aria-label={`Notifications (${unread} unread)`}>
          <span className="relative">
            <Bell className="size-5" aria-hidden />
            {unread > 0 ? (
              <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-brand-orange px-1 text-[10px] font-semibold leading-4 text-brand-orange-foreground">
                {unread > 9 ? "9+" : unread}
              </span>
            ) : null}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>Notifications</span>
          <Button variant="ghost" size="icon" className="size-8" onClick={toggleSound} aria-label={soundEnabled ? "Mute notification sound" : "Enable notification sound"} title={soundEnabled ? "Mute sound" : "Enable sound"}>{soundEnabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}</Button>
          {items.length > 0 ? (
            <Button variant="ghost" size="sm" className="h-8" onClick={() => void markRead()}>
              Mark all read
            </Button>
          ) : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {loading ? (
          <div className="space-y-2 p-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">No notifications yet.</p>
        ) : (
          <div className="max-h-80 overflow-y-auto">
            {items.slice(0, 20).map((n) => (
              <div key={String(n.id)} className="border-b px-3 py-2 last:border-0">
                <p className="text-sm font-medium">{n.title ?? n.subject ?? "Update"}</p>
                {n.message ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">{n.message}</p>
                ) : null}
                <p className="mt-1 text-[11px] text-muted-foreground">{formatDateTime(n.created_at)}</p>
              </div>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function toastSuccess(message: string) {
  toast.success(message);
}

function toastError(message: string) {
  toast.error(message);
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading) return <ShellSkeleton />;
  if (!user) return null;

  const items = navForRole(user.role?.slug);
  const title = pageTitleForPath(pathname);
  const isFieldAgent = user.role?.slug === "field_agent";

  const handleSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <SidebarProvider>
      <Sidebar className="bg-brand-navy [&_[data-sidebar=sidebar]]:bg-brand-navy" collapsible="icon">
        <SidebarHeader className="border-b border-white/10">
          <Link href="/dashboard" className="flex items-center gap-2 px-2 py-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/setuserve-mark.png"
              alt="SetuServe"
              width={36}
              height={36}
              className="size-9 shrink-0 object-contain"
            />
            <span className="text-base font-semibold text-white group-data-[collapsible=icon]:hidden">
              SetuServe
            </span>
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel className="text-white/60">Menu</SidebarGroupLabel>
            <SidebarGroupContent>
              <NavList items={items} pathname={pathname} />
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="border-t border-white/10">
          <div className="px-2 py-1 text-xs text-white/60 group-data-[collapsible=icon]:hidden">
            {user.role?.label ?? "User"}
          </div>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset className="min-w-0 bg-brand-surface">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b bg-background px-3 sm:px-6">
          <SidebarTrigger className="size-11" />
          <h1 className="min-w-0 flex-1 truncate text-base font-semibold sm:text-lg">{title}</h1>
          <NotificationBell />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-11 gap-2 px-2 sm:px-3" aria-label="Account menu">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-navy text-xs font-semibold text-white">
                  {(user.name ?? "U").slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden max-w-32 truncate text-sm sm:inline">{user.name}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="flex flex-col gap-1">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <UserRound className="size-4" aria-hidden />
                  {user.name}
                </span>
                <span className="text-xs font-normal text-muted-foreground">{user.email}</span>
                <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
                  <ShieldCheck className="size-3" aria-hidden />
                  {user.role?.label ?? "Member"}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => void handleSignOut()}>
                <LogOut className="size-4" aria-hidden />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main
          className={cn(
            "min-w-0 flex-1 px-3 py-4 sm:px-6 sm:py-6 [&_button:not([data-size^='icon'])]:min-h-11 [&_input]:h-11 [&_input]:text-base [&_textarea]:text-base [&_select]:h-11",
            isFieldAgent && "pb-24 md:pb-6",
          )}
        >
          {children}
        </main>

        {isFieldAgent ? <MobileBottomNav pathname={pathname} /> : null}
      </SidebarInset>
    </SidebarProvider>
  );
}

export function DashboardSection({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("space-y-4", className)}>{children}</div>;
}
