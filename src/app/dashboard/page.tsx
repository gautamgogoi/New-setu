"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { dashboardPathFor, useAuth } from "@/lib/auth";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardIndexPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!loading && user) {
      router.replace(dashboardPathFor(user.role?.slug));
    }
  }, [loading, user, router]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Skeleton className="h-8 w-56" />
    </div>
  );
}
