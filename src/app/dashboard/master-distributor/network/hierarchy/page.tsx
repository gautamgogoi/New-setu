"use client";

import * as React from "react";
import { ChevronRight, Store, UsersRound } from "lucide-react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import type {
  MdHierarchyNode,
  MdHierarchyPayload,
} from "@/components/dashboard/master-distributor-types";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatCard,
  StatusBadge,
  useResource,
} from "@/components/dashboard/shared";

function NodeCard({ node, depth }: { node: MdHierarchyNode; depth: number }) {
  const Icon = node.type === "distributor" ? UsersRound : Store;

  return (
    <li>
      <div
        className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3"
        style={{ marginLeft: `${depth * 20}px` }}
      >
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{node.name ?? "Unnamed"}</p>
          <p className="font-mono text-xs text-muted-foreground">{node.code ?? "—"}</p>
        </div>
        <StatusBadge status={node.status} />
        {node.children.length > 0 ? (
          <span className="text-xs text-muted-foreground">
            {node.children.length} member{node.children.length === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>
      {node.children.length > 0 ? (
        <ul className="mt-2 space-y-2">
          {node.children.map((child) => (
            <NodeCard key={`${child.type}-${child.id}`} node={child} depth={depth + 1} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export default function MasterDistributorHierarchyPage() {
  const hierarchy = useResource<MdHierarchyPayload>("/master-distributor/network/hierarchy");

  const counts = hierarchy.data?.counts;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Network Hierarchy"
        description="How your distributors and retail partners are connected."
        actions={
          <RefreshButton onClick={() => void hierarchy.reload()} pending={hierarchy.loading} />
        }
      />

      {hierarchy.error ? (
        <ErrorBanner message={hierarchy.error} onRetry={() => void hierarchy.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Distributors" value={counts?.distributors ?? 0} />
        <StatCard label="Distributor retail partners" value={counts?.distributor_partners ?? 0} />
        <StatCard label="Direct retail partners" value={counts?.direct_partners ?? 0} />
      </div>

      <SectionCard
        title="Distribution tree"
        description="Distributors first, then the retail partners attached to each of them."
      >
        {hierarchy.loading && !hierarchy.data ? (
          <p className="text-sm text-muted-foreground">Loading the network…</p>
        ) : (hierarchy.data?.tree.length ?? 0) === 0 ? (
          <EmptyState
            title="No network yet"
            description="Onboard distributors and retail partners to see the structure here."
          />
        ) : (
          <ul className="space-y-2">
            {hierarchy.data?.tree.map((node) => (
              <NodeCard key={`${node.type}-${node.id}`} node={node} depth={0} />
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard
        title="Direct retail partners"
        description="Retail partners that report directly to your master distributor account."
      >
        {hierarchy.loading && !hierarchy.data ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (hierarchy.data?.direct_partners.length ?? 0) === 0 ? (
          <EmptyState
            title="No direct retail partners"
            description="Direct retail partners appear here once they are onboarded."
          />
        ) : (
          <ul className="space-y-2">
            {hierarchy.data?.direct_partners.map((node) => (
              <li key={`direct-${node.id}`}>
                <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3">
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{node.name ?? "Unnamed"}</p>
                    <p className="font-mono text-xs text-muted-foreground">{node.code ?? "—"}</p>
                  </div>
                  <StatusBadge status={node.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
