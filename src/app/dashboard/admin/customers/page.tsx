"use client";

import * as React from "react";
import { Eye } from "lucide-react";

import { api, qs, type Paginated } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  EmptyState,
  ErrorBanner,
  Pager,
  RefreshButton,
  SearchInput,
  StatusBadge,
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
import type { Application, Customer } from "@/components/dashboard/types";

export default function CustomersPage() {
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<number | null>(null);

  const customers = useResource<Paginated<Customer>>(`/customers${qs({ search: search.trim(), page })}`);
  const detail = useResource<Customer>(selected ? `/customers/${selected}` : null);
  const applications = useResource<Paginated<Application>>(
    selected ? `/customers/${selected}/applications` : null,
  );

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      setPage(1);
    });
  }, [search]);

  const rows = customers.data?.data ?? [];
  const meta = customers.data?.meta;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Customers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Applicants across every partner centre.
        </p>
      </div>

      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="customer-search">Search</Label>
              <SearchInput
                id="customer-search"
                value={search}
                onChange={setSearch}
                placeholder="Name, email or mobile…"
              />
            </div>
            <RefreshButton onClick={() => void customers.reload()} pending={customers.loading} />
          </div>

          {customers.error ? (
            <ErrorBanner message={customers.error} onRetry={() => void customers.reload()} />
          ) : customers.loading && rows.length === 0 ? (
            <TableSkeleton cols={5} />
          ) : rows.length === 0 ? (
            <EmptyState title="No customers found" description="Try a different search." />
          ) : (
            <>
              <TableWrap>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer</TableHead>
                      <TableHead>Mobile</TableHead>
                      <TableHead>Applications</TableHead>
                      <TableHead>Registered</TableHead>
                      <TableHead className="text-right">Open</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((customer) => (
                      <TableRow key={customer.id}>
                        <TableCell>
                          <p className="font-medium">{customer.name ?? "Unnamed"}</p>
                          <p className="text-xs text-muted-foreground">{customer.email ?? "—"}</p>
                        </TableCell>
                        <TableCell className="text-sm">{customer.mobile ?? "—"}</TableCell>
                        <TableCell className="text-sm">{customer.applications_count ?? 0}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDate(customer.created_at)}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelected(customer.id)}
                              aria-label={`View ${customer.name ?? "customer"}`}
                            >
                              <Eye className="size-4" aria-hidden />
                              View
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableWrap>
              <Pager
                currentPage={meta?.current_page ?? 1}
                lastPage={meta?.last_page ?? 1}
                total={meta?.total ?? 0}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Sheet open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Customer details</SheetTitle>
            <SheetDescription>{detail.data?.name ?? "Loading customer…"}</SheetDescription>
          </SheetHeader>
          <div className="space-y-4 px-4 pb-6">
            {detail.loading ? (
              <TableSkeleton rows={3} cols={2} />
            ) : detail.error ? (
              <ErrorBanner message={detail.error} onRetry={() => void detail.reload()} />
            ) : detail.data ? (
              <>
                <Card>
                  <CardContent className="grid grid-cols-2 gap-3 pt-6 text-sm">
                    <div>
                      <p className="text-muted-foreground">Email</p>
                      <p className="font-medium">{detail.data.email ?? "—"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Mobile</p>
                      <p className="font-medium">{detail.data.mobile ?? "—"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Registered</p>
                      <p className="font-medium">{formatDate(detail.data.created_at)}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Applications</p>
                      <p className="font-medium">{detail.data.applications_count ?? 0}</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="space-y-3 pt-6">
                    <p className="text-sm font-medium">Applications</p>
                    {applications.loading ? (
                      <TableSkeleton rows={3} cols={2} />
                    ) : (applications.data?.data?.length ?? 0) === 0 ? (
                      <p className="text-sm text-muted-foreground">No applications yet.</p>
                    ) : (
                      <ul className="space-y-2">
                        {applications.data?.data.map((app) => (
                          <li
                            key={app.id}
                            className="flex items-center justify-between gap-3 rounded-lg border p-3"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">
                                {app.application_code ?? `#${app.id}`}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {formatINR(app.loan_amount ?? 0)}
                              </p>
                            </div>
                            <StatusBadge status={app.status} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
