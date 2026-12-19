import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Calculator,
  BarChart3,
  BadgeIndianRupee,
  Bell,
  Building2,
  ClipboardList,
  CreditCard,
  FileEdit,
  FileStack,
  FileText,
  HandCoins,
  Headset,
  LayoutDashboard,
  Link2,
  ListChecks,
  LockKeyhole,
  Menu,
  Newspaper,
  PlusCircle,
  Receipt,
  Settings,
  Store,
  Users,
  UserSquare2,
  Wallet,
  WalletCards,
  FileSpreadsheet,
  UsersRound,
  MapPin,
  Percent,
  Route,
  Gift,
  Landmark,
  Search,
  Mail,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  permission?: string;
};

export type NavGroup = {
  title: string;
  items: NavItem[];
};

export const ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/dashboard/admin", icon: LayoutDashboard },
  { label: "Partners", href: "/dashboard/admin/partners", icon: Building2, permission: "partners.view" },
  { label: "Network Onboarding", href: "/dashboard/admin/network-onboarding", icon: UserSquare2, permission: "partners.view" },
  { label: "Employees", href: "/dashboard/admin/employees", icon: Users },
  { label: "Relationship Managers", href: "/dashboard/admin/rms", icon: UserSquare2 },
  { label: "RM Workload & Leave", href: "/dashboard/admin/rm-workload", icon: Activity },
  { label: "Official Mailboxes", href: "/dashboard/admin/mailboxes", icon: Mail },
  { label: "Documents Vault", href: "/dashboard/admin/documents-vault", icon: FileStack, permission: "applications.view" },
  { label: "Mortgage Loan Calculator", href: "/dashboard/admin/mortgage-calculator", icon: Calculator },
  { label: "Services", href: "/dashboard/admin/services", icon: FileStack },
  { label: "Add New Service", href: "/dashboard/admin/services/new", icon: PlusCircle, permission: "services.create" },
  { label: "Manage Categories", href: "/dashboard/admin/services/categories", icon: ListChecks, permission: "services.view" },
  { label: "Form Builder", href: "/dashboard/admin/form-builder", icon: ListChecks },
  { label: "Applications", href: "/dashboard/admin/applications", icon: ClipboardList, permission: "applications.view" },
  { label: "Payment Manager", href: "/dashboard/admin/payments", icon: WalletCards, permission: "upi.view" },
  { label: "UPI Settings", href: "/dashboard/admin/upi-settings", icon: Settings, permission: "upi.configure" },
  { label: "Customers", href: "/dashboard/admin/customers", icon: UsersRound },
  { label: "Offline Lead Verification", href: "/dashboard/admin/offline-lead-verification", icon: ClipboardList, permission: "marketplace.referral.verify" },
  { label: "Wallet & Commission", href: "/dashboard/admin/wallet-commission", icon: WalletCards },
  { label: "Blog", href: "/dashboard/admin/blog", icon: Newspaper },
  { label: "Support Tickets", href: "/dashboard/admin/support", icon: Headset },
  { label: "SEO Management", href: "/dashboard/admin/seo", icon: Search, permission: "seo.view" },
  { label: "Reports", href: "/dashboard/admin/reports", icon: BarChart3 },
  { label: "Settings", href: "/dashboard/admin/settings", icon: Settings },
];

/**
 * The sub sections of the SEO Management panel. They are rendered as a
 * secondary navigation inside the panel rather than as top level sidebar
 * items, so the sidebar stays readable.
 */
export const SEO_NAV: NavItem[] = [
  { label: "SEO Overview", href: "/dashboard/admin/seo", icon: LayoutDashboard, permission: "seo.view" },
  { label: "Page Metadata", href: "/dashboard/admin/seo/metadata", icon: FileText, permission: "seo.view" },
  { label: "Keyword Library", href: "/dashboard/admin/seo/keywords", icon: Search, permission: "seo.view" },
  { label: "Locations", href: "/dashboard/admin/seo/locations", icon: MapPin, permission: "seo.locations" },
  { label: "Content Library", href: "/dashboard/admin/seo/content", icon: FileEdit, permission: "seo.edit" },
  { label: "FAQ Library", href: "/dashboard/admin/seo/faqs", icon: ListChecks, permission: "seo.faq" },
  { label: "Redirects", href: "/dashboard/admin/seo/redirects", icon: Route, permission: "seo.redirects" },
  { label: "Internal Links", href: "/dashboard/admin/seo/internal-links", icon: Link2, permission: "seo.edit" },
  { label: "Global Settings", href: "/dashboard/admin/seo/settings", icon: Settings, permission: "seo.view" },
  { label: "Business Profile", href: "/dashboard/admin/seo/business", icon: Building2, permission: "seo.business" },
  { label: "Structured Data", href: "/dashboard/admin/seo/schema", icon: FileStack, permission: "seo.view" },
  { label: "Social Profiles", href: "/dashboard/admin/seo/social", icon: UsersRound, permission: "seo.view" },
  { label: "SEO Audit", href: "/dashboard/admin/seo/audit", icon: Activity, permission: "seo.audit" },
  { label: "Sitemaps", href: "/dashboard/admin/seo/sitemaps", icon: ClipboardList, permission: "seo.view" },
  { label: "Local SEO", href: "/dashboard/admin/seo/local", icon: MapPin, permission: "seo.business" },
  { label: "Analytics", href: "/dashboard/admin/seo/analytics", icon: BarChart3, permission: "seo.analytics" },
];

export const FINANCE_NAV: NavItem[] = [
  { label: "Overview", href: "/dashboard/admin", icon: LayoutDashboard },
  { label: "Wallet & Commission", href: "/dashboard/admin/wallet-commission", icon: WalletCards },
  { label: "Payouts", href: "/dashboard/admin/wallet-commission?tab=payouts", icon: HandCoins },
  { label: "Reports", href: "/dashboard/admin/reports", icon: BarChart3 },
  { label: "Applications", href: "/dashboard/admin/applications", icon: ClipboardList },
  { label: "Payment Manager", href: "/dashboard/admin/payments", icon: WalletCards, permission: "upi.view" },
];

export const RM_NAV: NavItem[] = [
  { label: "Overview", href: "/dashboard/rm", icon: LayoutDashboard },
  { label: "Application Queue", href: "/dashboard/rm", icon: ListChecks },
  { label: "Customers", href: "/dashboard/admin/customers", icon: UsersRound },
  { label: "Disbursements", href: "/dashboard/rm?tab=disbursements", icon: Landmark },
  { label: "Official Mailbox", href: "/dashboard/rm/mailbox", icon: Mail },
  { label: "Documents Vault", href: "/dashboard/rm/documents-vault", icon: FileStack, permission: "applications.view" },
  { label: "Reports", href: "/dashboard/admin/reports", icon: BarChart3 },
];

export const MASTER_DISTRIBUTOR_NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard/master-distributor", icon: LayoutDashboard },
  { label: "All Distributors", href: "/dashboard/master-distributor/network/distributors", icon: UsersRound, permission: "md.network.manage" },
  { label: "Direct Retail Partners", href: "/dashboard/master-distributor/network/direct-partners", icon: Store, permission: "md.network.manage" },
  { label: "Network Hierarchy", href: "/dashboard/master-distributor/network/hierarchy", icon: Route, permission: "md.network.manage" },
  { label: "Add Distributor", href: "/dashboard/master-distributor/onboarding/new-distributor", icon: PlusCircle, permission: "md.onboarding.manage" },
  { label: "Add Direct Retail Partner", href: "/dashboard/master-distributor/onboarding/new-partner", icon: PlusCircle, permission: "md.onboarding.manage" },
  { label: "Onboarding Applications", href: "/dashboard/master-distributor/onboarding", icon: FileText, permission: "md.onboarding.manage" },
  { label: "KYC Verification Status", href: "/dashboard/master-distributor/onboarding/kyc", icon: ListChecks, permission: "md.onboarding.manage" },
  { label: "Service Marketplace", href: "/dashboard/master-distributor/services", icon: Store, permission: "md.pricing.view" },
  { label: "Commission Dashboard", href: "/dashboard/master-distributor/commission", icon: BadgeIndianRupee, permission: "md.pricing.view" },
  { label: "Service-wise Charges", href: "/dashboard/master-distributor/charges", icon: Receipt, permission: "md.pricing.view" },
  { label: "Distributor Margin Management", href: "/dashboard/master-distributor/margins/distributors", icon: Percent, permission: "md.pricing.manage" },
  { label: "Direct Retailer Margin Management", href: "/dashboard/master-distributor/margins/retailers", icon: Percent, permission: "md.pricing.manage" },
  { label: "Commission Transactions", href: "/dashboard/master-distributor/commission/transactions", icon: FileSpreadsheet, permission: "md.applications.view" },
  { label: "Applications", href: "/dashboard/master-distributor/applications", icon: ClipboardList, permission: "md.applications.view" },
  { label: "Transactions", href: "/dashboard/master-distributor/transactions", icon: Activity, permission: "md.transactions.view" },
  { label: "Main Wallet", href: "/dashboard/master-distributor/wallet", icon: Wallet, permission: "md.wallet.view" },
  { label: "Commission Wallet", href: "/dashboard/master-distributor/wallet/commission", icon: WalletCards, permission: "md.wallet.view" },
  { label: "Wallet Transactions", href: "/dashboard/master-distributor/wallet/transactions", icon: Receipt, permission: "md.wallet.view" },
  { label: "Payout Requests", href: "/dashboard/master-distributor/payouts", icon: HandCoins, permission: "md.payout.request" },
  { label: "Reports", href: "/dashboard/master-distributor/reports", icon: BarChart3, permission: "md.reports.view" },
  { label: "Announcements", href: "/dashboard/master-distributor/announcements", icon: Newspaper, permission: "md.communication.send" },
  { label: "Notifications", href: "/dashboard/master-distributor/notifications", icon: Bell },
  { label: "Support & Complaints", href: "/dashboard/master-distributor/support", icon: Headset, permission: "md.support.manage" },
  { label: "My Profile", href: "/dashboard/master-distributor/profile", icon: UserSquare2 },
  { label: "KYC & Bank Details", href: "/dashboard/master-distributor/kyc", icon: Landmark },
  { label: "Login History", href: "/dashboard/master-distributor/login-history", icon: LockKeyhole },
];

export const DISTRIBUTOR_NAV: NavItem[] = [
  { label: "Overview", href: "/dashboard/distributor", icon: LayoutDashboard },
  { label: "Network Members", href: "/dashboard/distributor#members", icon: UsersRound },
  { label: "Applications", href: "/dashboard/distributor#applications", icon: ClipboardList },
  { label: "Commission", href: "/dashboard/distributor#commission", icon: Receipt },
  { label: "Payouts", href: "/dashboard/distributor#payouts", icon: Wallet },
  { label: "Reports", href: "/dashboard/admin/reports", icon: FileSpreadsheet },
];

export const FIELD_AGENT_NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard/field-agent", icon: LayoutDashboard },
  { label: "Onboard New Centre", href: "/dashboard/field-agent/onboard", icon: PlusCircle },
  { label: "My Onboarded Centres", href: "/dashboard/field-agent/centres", icon: Building2 },
  { label: "Centre Approval Status", href: "/dashboard/field-agent/approval-status", icon: ListChecks },
  { label: "Lead Management", href: "/dashboard/field-agent/leads", icon: UsersRound },
  { label: "Daily Visit Report", href: "/dashboard/field-agent/visits", icon: ClipboardList },
  { label: "Location Check-in", href: "/dashboard/field-agent/check-in", icon: MapPin },
  { label: "Follow-up Reminders", href: "/dashboard/field-agent/follow-ups", icon: Route },
  { label: "Incentive & Earnings", href: "/dashboard/field-agent/incentives", icon: Gift },
  { label: "Payout History", href: "/dashboard/field-agent/payouts", icon: HandCoins },
  { label: "My Performance", href: "/dashboard/field-agent/performance", icon: BarChart3 },
  { label: "Notifications", href: "/dashboard/field-agent/notifications", icon: Bell },
  { label: "Support & Help", href: "/dashboard/field-agent/support", icon: Headset },
  { label: "My Profile", href: "/dashboard/field-agent/profile", icon: UserSquare2 },
  { label: "Change Password", href: "/dashboard/field-agent/password", icon: LockKeyhole },
];

/**
 * The items shown in the mobile bottom navigation bar. They mirror the most
 * used parts of the field agent panel and always point at real routes.
 * `__more__` is a sentinel that opens the full menu drawer instead of
 * navigating anywhere.
 */
export const FIELD_AGENT_MOBILE_NAV: NavItem[] = [
  { label: "Home", href: "/dashboard/field-agent", icon: LayoutDashboard },
  { label: "Onboard", href: "/dashboard/field-agent/onboard", icon: PlusCircle },
  { label: "Centres", href: "/dashboard/field-agent/centres", icon: Building2 },
  { label: "Check-in", href: "/dashboard/field-agent/check-in", icon: MapPin },
  { label: "More", href: "__more__", icon: Menu },
];

export const RETAIL_PARTNER_NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard/partner", icon: LayoutDashboard },
  { label: "Service Marketplace", href: "/dashboard/partner/marketplace", icon: Store },
  { label: "New Application", href: "/dashboard/partner/new-application", icon: PlusCircle },
  { label: "My Applications", href: "/dashboard/partner/applications", icon: ClipboardList },
  { label: "Draft Applications", href: "/dashboard/partner/applications/drafts", icon: FileEdit },
  { label: "Customer Management", href: "/dashboard/partner/customers", icon: UsersRound },
  { label: "Document Centre", href: "/dashboard/partner/documents", icon: FileStack },
  { label: "Referral Services", href: "/dashboard/partner/referral", icon: Link2 },
  { label: "Referral Tracking", href: "/dashboard/partner/referral-tracking", icon: Activity },
  { label: "Offline Lead Tracking", href: "/dashboard/partner/offline-leads", icon: ClipboardList },
  { label: "Main Wallet", href: "/dashboard/partner/wallet", icon: Wallet },
  { label: "Add Money", href: "/dashboard/partner/wallet/add-money", icon: WalletCards },
  { label: "Wallet Transactions", href: "/dashboard/partner/wallet/transactions", icon: Receipt },
  { label: "Commission & Earnings", href: "/dashboard/partner/commission", icon: BadgeIndianRupee },
  { label: "Commission Wallet", href: "/dashboard/partner/commission/wallet", icon: WalletCards },
  { label: "Payout Requests", href: "/dashboard/partner/payouts", icon: HandCoins },
  { label: "Service Charge Statements", href: "/dashboard/partner/statements/charges", icon: FileSpreadsheet },
  { label: "Commission Statements", href: "/dashboard/partner/statements/commission", icon: FileSpreadsheet },
  { label: "My Centre Profile", href: "/dashboard/partner/profile", icon: Building2 },
  { label: "KYC & Bank Details", href: "/dashboard/partner/kyc", icon: Landmark },
  { label: "Assigned Field Agent", href: "/dashboard/partner/field-agent", icon: UserSquare2 },
  { label: "Relationship Manager", href: "/dashboard/partner/relationship-manager", icon: Headset },
  { label: "Notifications", href: "/dashboard/partner/notifications", icon: Bell },
  { label: "Support & Help", href: "/dashboard/partner/support", icon: Headset },
  { label: "Reports & Downloads", href: "/dashboard/partner/reports", icon: BarChart3 },
  { label: "Agreement & Terms", href: "/dashboard/partner/terms", icon: FileText },
  { label: "My Account", href: "/dashboard/partner/account", icon: Settings },
  { label: "Change Password", href: "/dashboard/partner/password", icon: LockKeyhole },
];

/**
 * Retail partner navigation is intentionally grouped into a small number of
 * clear main menus. Keep RETAIL_PARTNER_NAV flat for route titles and mobile
 * shortcuts; these groups only control the desktop and drawer presentation.
 */
export const RETAIL_PARTNER_NAV_GROUPS: NavGroup[] = [
  {
    title: "Workspace",
    items: RETAIL_PARTNER_NAV.filter((item) => item.label === "Dashboard"),
  },
  {
    title: "Services & Applications",
    items: RETAIL_PARTNER_NAV.filter((item) =>
      ["Service Marketplace", "New Application", "My Applications", "Draft Applications"].includes(item.label),
    ),
  },
  {
    title: "Customers & Documents",
    items: RETAIL_PARTNER_NAV.filter((item) =>
      ["Customer Management", "Document Centre"].includes(item.label),
    ),
  },
  {
    title: "Referrals & Leads",
    items: RETAIL_PARTNER_NAV.filter((item) =>
      ["Referral Services", "Referral Tracking", "Offline Lead Tracking"].includes(item.label),
    ),
  },
  {
    title: "Wallet & Earnings",
    items: RETAIL_PARTNER_NAV.filter((item) =>
      [
        "Main Wallet",
        "Add Money",
        "Wallet Transactions",
        "Commission & Earnings",
        "Commission Wallet",
        "Payout Requests",
        "Service Charge Statements",
        "Commission Statements",
      ].includes(item.label),
    ),
  },
  {
    title: "Team & Support",
    items: RETAIL_PARTNER_NAV.filter((item) =>
      [
        "Assigned Field Agent",
        "Relationship Manager",
        "Notifications",
        "Support & Help",
        "Reports & Downloads",
      ].includes(item.label),
    ),
  },
  {
    title: "Profile & Settings",
    items: RETAIL_PARTNER_NAV.filter((item) =>
      [
        "My Centre Profile",
        "KYC & Bank Details",
        "Agreement & Terms",
        "My Account",
        "Change Password",
      ].includes(item.label),
    ),
  },
];

/**
 * The partner quick navigation shown at the bottom of the screen on mobile.
 * `__more__` opens the full menu drawer instead of navigating.
 */
export const RETAIL_PARTNER_MOBILE_NAV: NavItem[] = [
  { label: "Home", href: "/dashboard/partner", icon: LayoutDashboard },
  { label: "Marketplace", href: "/dashboard/partner/marketplace", icon: Store },
  { label: "Apply", href: "/dashboard/partner/new-application", icon: PlusCircle },
  { label: "Wallet", href: "/dashboard/partner/wallet", icon: Wallet },
  { label: "More", href: "__more__", icon: Menu },
];

export function navForRole(role?: string | null): NavItem[] {
  switch (role) {
    case "super_admin":
    case "admin_staff":
      return ADMIN_NAV;
    case "finance_manager":
      return FINANCE_NAV;
    case "relationship_manager":
      return RM_NAV;
    case "master_distributor":
      return MASTER_DISTRIBUTOR_NAV;
    case "distributor":
      return DISTRIBUTOR_NAV;
    case "field_agent":
      return FIELD_AGENT_NAV;
    case "retail_partner":
      return RETAIL_PARTNER_NAV;
    default:
      return RETAIL_PARTNER_NAV;
  }
}

export function pageTitleForPath(pathname: string): string {
  const all = [
    ...ADMIN_NAV,
    ...RM_NAV,
    ...MASTER_DISTRIBUTOR_NAV,
    ...DISTRIBUTOR_NAV,
    ...FIELD_AGENT_NAV,
    ...RETAIL_PARTNER_NAV,
  ];
  const match = all
    .filter((item) => {
      const base = item.href.split("#")[0];
      return base === pathname || pathname.startsWith(`${base}/`);
    })
    .sort((a, b) => b.href.length - a.href.length)[0];
  return match?.label ?? "Dashboard";
}
