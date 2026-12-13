import type { Metadata } from "next";

import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export const metadata: Metadata = {
  title: {
    default: "SetuServe — Connecting Services. Empowering Businesses.",
    template: "%s | SetuServe",
  },
  description:
    "SetuServe is a PAN-India digital service marketplace connecting CSC centres, banking points, digital seva kendras, cyber cafes, loan agents and consultants with customers.",
};

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
