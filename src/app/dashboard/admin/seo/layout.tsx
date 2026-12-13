import { SeoSubNav } from "@/components/dashboard/seo-sub-nav";

export default function SeoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <SeoSubNav />
      {children}
    </div>
  );
}
