import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pay | SetuServe",
  description: "Complete your SetuServe payment using any UPI app.",
  robots: { index: false, follow: false },
};

export default function PayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-brand-surface">
      {children}
    </div>
  );
}
