export const NAV_LINKS = [
  { href: "/about", label: "About" },
  { href: "/services", label: "Services" },
  { href: "/become-a-partner", label: "Become a Partner" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/blog", label: "Blog" },
  { href: "/track", label: "Track Service" },
  { href: "/contact", label: "Contact" },
] as const;

export type FooterLink = {
  href: string;
  label: string;
  external?: boolean;
};

export type FooterSection = {
  id: string;
  title: string;
  links: FooterLink[];
};

/**
 * The legal policy categories the Admin Panel publishes into the footer.
 *
 * The `category` value is stored on the policy itself, so an administrator
 * can move a policy from one footer column to another without touching the
 * website code.
 */
export const LEGAL_FOOTER_CATEGORIES = [
  { id: "privacy", category: "privacy", title: "Privacy & Data Protection" },
  { id: "legal", category: "legal", title: "Legal & Compliance" },
  { id: "payments", category: "payments", title: "Payments & Financial Policies" },
  { id: "agreements", category: "agreements", title: "Partner & Business Agreements" },
] as const;

export const FOOTER_SECTIONS: FooterSection[] = [
  {
    id: "company",
    title: "Company",
    links: [
      { href: "/about", label: "About SetuServe" },
      { href: "/our-team", label: "Our Team" },
      { href: "/how-it-works", label: "How It Works" },
      { href: "/blog", label: "News & Updates" },
      { href: "/careers", label: "Careers" },
      { href: "/contact", label: "Contact Us" },
    ],
  },
  {
    id: "services",
    title: "Our Services",
    links: [
      { href: "/services", label: "All Services" },
      { href: "/services#credit-services", label: "Credit Services" },
      { href: "/services#loan-services", label: "Loan Services" },
      { href: "/services#taxation", label: "Taxation" },
      { href: "/services#gst", label: "GST Services" },
      { href: "/services#business-registration", label: "Business Registration" },
      { href: "/services#documentation", label: "Documentation" },
    ],
  },
  {
    id: "partners",
    title: "Partner Network",
    links: [
      { href: "/become-a-partner", label: "Become a Partner" },
      { href: "/partner-registration", label: "Partner Registration" },
      { href: "/partner-benefits", label: "Partner Benefits" },
      { href: "/become-a-field-agent", label: "Become a Field Agent" },
      { href: "/investor-relations", label: "Investor Relations" },
      { href: "/login", label: "Partner Login" },
    ],
  },
  {
    id: "support",
    title: "Support Centre",
    links: [
      { href: "/help-support", label: "Help & Support" },
      { href: "/faq", label: "Frequently Asked Questions" },
      { href: "/track", label: "Track Your Service" },
      { href: "/raise-a-ticket", label: "Raise a Ticket" },
      { href: "/report-fraud", label: "Report Fraud" },
      { href: "/legal", label: "Legal Policy Index" },
    ],
  },
  {
    id: "grievance",
    title: "Grievance Redressal Centre",
    links: [
      { href: "/grievance?type=customer", label: "Customer Grievance" },
      { href: "/grievance?type=partner", label: "Partner Grievance" },
      { href: "/grievance?type=investor", label: "Investor Grievance" },
      { href: "/grievance?type=merchant", label: "Merchant Grievance" },
      { href: "/grievance?type=field_agent", label: "Field Agent Grievance" },
      { href: "/grievance?type=privacy", label: "Privacy Grievance" },
      { href: "/grievance?type=payment_dispute", label: "Payment Dispute" },
      { href: "/grievance/track", label: "Track Complaint" },
    ],
  },
];

/**
 * The contact details of the company.
 *
 * The dedicated mailboxes are the addresses SetuServe uses for support,
 * legal, privacy, grievance and investor correspondence. They are published
 * here so a visitor always has the right address; the footer also states
 * that the dedicated mailboxes are being activated, because a mailbox that
 * is not yet live must not be presented as a working channel.
 */
export const FOOTER_CONTACT = {
  website: "https://www.setuserve.com",
  websiteLabel: "www.setuserve.com",
  operator: "Scorecare Solutions OPC Private Limited",
  emails: [
    { label: "Support", value: "support@setuserve.com" },
    { label: "Legal", value: "legal@setuserve.com" },
    { label: "Privacy", value: "privacy@setuserve.com" },
    { label: "Grievance", value: "grievance@setuserve.com" },
    { label: "Investors", value: "investors@setuserve.com" },
  ],
};

/**
 * The social networks of the company.
 *
 * The addresses are managed from the Admin Panel. A network without a
 * published address is shown as a plain label, so the footer never points at
 * a page that does not exist.
 */
export const FOOTER_SOCIAL_NETWORKS = [
  { network: "facebook", label: "Facebook" },
  { network: "instagram", label: "Instagram" },
  { network: "linkedin", label: "LinkedIn" },
  { network: "youtube", label: "YouTube" },
] as const;
