"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  ArrowDownToLineIcon,
  CircleCheckIcon,
  FileSpreadsheetIcon,
  Loader2Icon,
  RefreshCwIcon,
  RotateCcwIcon,
  UploadIcon,
  WalletIcon,
} from "lucide-react";

import { api, qs, type Paginated } from "@/lib/api";
import { formatDateTime, formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  EmptyState,
  ErrorBanner,
  Field,
  InlineError,
  Pager,
  RefreshButton,
  SectionCard,
  StatCard,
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
import type {
  UpiDashboard,
  UpiOrderDetail,
  UpiOrderSummary,
  UpiReconciliationLog,
  UpiStatementImport,
  UpiStatementTransaction,
} from "@/components/dashboard/upi-types";

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "CREATED", label: "Created" },
  { value: "PENDING", label: "Pending" },
  { value: "VERIFYING", label: "Verifying" },
  { value: "PAID", label: "Paid" },
  { value: "FAILED", label: "Failed" },
  { value: "EXPIRED", label: "Expired" },
  { value: "UNMATCHED", label: "Unmatched" },
  { value: "DUPLICATE", label: "Duplicate" },
  { value: "REFUNDED", label: "Refunded" },
];

const TRANSACTION_STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "matched", label: "Matched" },
  { value: "unmatched", label: "Unmatched" },
  { value: "duplicate", label: "Duplicate" },
  { value: "ignored", label: "Ignored" },
];

function FilterSelect({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 rounded-md border border-input bg-background px-3 text-base"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function PaymentManagerPage() {
  const [tab, setTab] = React.useState("overview");

  const [orderPage, setOrderPage] = React.useState(1);
  const [orderStatus, setOrderStatus] = React.useState("all");
  const [orderSearch, setOrderSearch] = React.useState("");
  const [customer, setCustomer] = React.useState("");
  const [utr, setUtr] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");

  const [transactionPage, setTransactionPage] = React.useState(1);
  const [transactionStatus, setTransactionStatus] = React.useState("all");

  const [logPage, setLogPage] = React.useState(1);
  const [importPage, setImportPage] = React.useState(1);

  const [selected, setSelected] = React.useState<UpiOrderDetail | null>(null);
  const [detailOpen, setDetailOpen] = React.useState(false);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [detailError, setDetailError] = React.useState<string | null>(null);

  const [refundOrder, setRefundOrder] = React.useState<UpiOrderSummary | null>(null);
  const [refundReason, setRefundReason] = React.useState("");
  const [refundError, setRefundError] = React.useState<string | null>(null);
  const [refunding, setRefunding] = React.useState(false);

  const [importOpen, setImportOpen] = React.useState(false);
  const [statementFile, setStatementFile] = React.useState<File | null>(null);
  const [importError, setImportError] = React.useState<string | null>(null);
  const [importing, setImporting] = React.useState(false);

  const [reconciling, setReconciling] = React.useState(false);

  const dashboard = useResource<{ data: UpiDashboard }>("/upi/dashboard");
  const orders = useResource<Paginated<UpiOrderSummary>>(
    `/upi/orders${qs({
      page: orderPage,
      status: orderStatus === "all" ? null : orderStatus,
      order_no: orderSearch,
      customer,
      utr,
      amount,
      date_from: dateFrom,
      date_to: dateTo,
    })}`,
  );
  const transactions = useResource<Paginated<UpiStatementTransaction>>(
    `/upi/transactions${qs({
      page: transactionPage,
      status: transactionStatus === "all" ? null : transactionStatus,
    })}`,
  );
  const imports = useResource<Paginated<UpiStatementImport>>(
    `/upi/imports${qs({ page: importPage })}`,
  );
  const logs = useResource<Paginated<UpiReconciliationLog>>(
    `/upi/logs${qs({ page: logPage })}`,
  );

  const stats = dashboard.data?.data;

  const openOrder = async (order: UpiOrderSummary) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailError(null);
    setSelected(null);
    try {
      const result = await api<{ data: UpiOrderDetail }>(`/upi/orders/${order.id}`);
      setSelected(result.data);
    } catch (error) {
      setDetailError(
        error instanceof Error ? error.message : "Could not load this order.",
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const runReconcile = async () => {
    setReconciling(true);
    try {
      const result = await api<{ data: { matched?: number; unmatched?: number } }>(
        "/upi/reconcile",
        { method: "POST", body: {} },
      );
      toast.success(
        `Reconciliation finished — ${result.data?.matched ?? 0} matched, ${
          result.data?.unmatched ?? 0
        } unmatched.`,
      );
      await Promise.all([
        dashboard.reload(),
        orders.reload(),
        transactions.reload(),
        logs.reload(),
      ]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Reconciliation failed");
    } finally {
      setReconciling(false);
    }
  };

  const submitImport = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!statementFile) {
      setImportError("Choose a CSV, XLS, XLSX or ODS statement to import.");
      return;
    }
    setImportError(null);
    setImporting(true);

    const form = new FormData();
    form.append("statement", statementFile);
    form.append("process_now", "true");

    try {
      const result = await api<{ data: { result?: { matched?: number } } }>(
        "/upi/imports",
        { method: "POST", formData: form },
      );
      toast.success(
        `Statement imported — ${result.data?.result?.matched ?? 0} transaction(s) matched.`,
      );
      setImportOpen(false);
      setStatementFile(null);
      await Promise.all([imports.reload(), dashboard.reload(), transactions.reload()]);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not import the statement.";
      setImportError(message);
      toast.error(message);
    } finally {
      setImporting(false);
    }
  };

  const submitRefund = async () => {
    if (!refundOrder) return;
    if (!refundReason.trim()) {
      setRefundError("Give a reason for the refund so it can be audited.");
      return;
    }
    setRefundError(null);
    setRefunding(true);
    try {
      await api(`/upi/orders/${refundOrder.id}/refund`, {
        method: "POST",
        body: { reason: refundReason.trim() },
      });
      toast.success("Payment refunded and the wallet credit reversed.");
      setRefundOrder(null);
      setRefundReason("");
      await Promise.all([orders.reload(), dashboard.reload()]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not refund the payment.";
      setRefundError(message);
      toast.error(message);
    } finally {
      setRefunding(false);
    }
  };

  const orderRows = orders.data?.data ?? [];
  const transactionRows = transactions.data?.data ?? [];
  const importRows = imports.data?.data ?? [];
  const logRows = logs.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Payment Manager
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            UPI QR collections, bank statement reconciliation and wallet credits. A payment is
            only marked paid after it is independently verified against a bank statement.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => void runReconcile()} disabled={reconciling}>
            {reconciling ? (
              <Loader2Icon className="size-4 animate-spin" aria-hidden />
            ) : (
              <RefreshCwIcon className="size-4" aria-hidden />
            )}
            {reconciling ? "Reconciling…" : "Run reconciliation"}
          </Button>
          <Button
            onClick={() => {
              setImportError(null);
              setStatementFile(null);
              setImportOpen(true);
            }}
          >
            <UploadIcon className="size-4" aria-hidden />
            Import statement
          </Button>
        </div>
      </div>

      {dashboard.error ? (
        <ErrorBanner message={dashboard.error} onRetry={() => void dashboard.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total collected"
          value={formatINR(stats?.total_amount_collected ?? null)}
          icon={WalletIcon}
        />
        <StatCard
          label="Successful payments"
          value={stats?.successful_payments ?? 0}
          trend={`${stats?.pending_payments ?? 0} pending`}
          icon={CircleCheckIcon}
        />
        <StatCard
          label="Unmatched transactions"
          value={stats?.unmatched_transactions ?? 0}
          trend={`${stats?.duplicate_transactions ?? 0} duplicate`}
          icon={FileSpreadsheetIcon}
        />
        <StatCard
          label="Wallet credits"
          value={formatINR(stats?.wallet_credits ?? null)}
          trend={`${stats?.wallet_credit_count ?? 0} credits issued`}
        />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="transactions">Bank transactions</TabsTrigger>
          <TabsTrigger value="imports">Statement imports</TabsTrigger>
          <TabsTrigger value="logs">Audit log</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <SectionCard
            title="Recent collection orders"
            description="The eight most recently created UPI orders."
            actions={
              <RefreshButton onClick={() => void dashboard.reload()} pending={dashboard.loading} />
            }
          >
            {dashboard.loading && !stats ? (
              <TableSkeleton rows={5} cols={5} />
            ) : (stats?.recent_orders.length ?? 0) === 0 ? (
              <EmptyState
                title="No collection orders yet"
                description="Orders appear here as soon as a payment link is issued."
              />
            ) : (
              <TableWrap>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Created</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats?.recent_orders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="text-sm font-medium">{order.order_no}</TableCell>
                        <TableCell className="text-sm">{order.customer_name ?? "—"}</TableCell>
                        <TableCell className="text-sm">{formatINR(order.amount)}</TableCell>
                        <TableCell>
                          <StatusBadge status={order.status} />
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDateTime(order.created_at)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableWrap>
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="orders" className="mt-4 space-y-4">
          <SectionCard title="Filters" description="Narrow orders by status, customer, UTR or date.">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Field label="Order or reference" htmlFor="filter-order">
                <Input
                  id="filter-order"
                  value={orderSearch}
                  onChange={(event) => {
                    setOrderSearch(event.target.value);
                    setOrderPage(1);
                  }}
                  placeholder="SSPAY2026…"
                  className="h-11 text-base"
                />
              </Field>
              <Field label="Customer" htmlFor="filter-customer">
                <Input
                  id="filter-customer"
                  value={customer}
                  onChange={(event) => {
                    setCustomer(event.target.value);
                    setOrderPage(1);
                  }}
                  placeholder="Name or mobile"
                  className="h-11 text-base"
                />
              </Field>
              <Field label="UTR" htmlFor="filter-utr">
                <Input
                  id="filter-utr"
                  value={utr}
                  onChange={(event) => {
                    setUtr(event.target.value);
                    setOrderPage(1);
                  }}
                  placeholder="Transaction reference"
                  className="h-11 text-base"
                />
              </Field>
              <Field label="Exact amount" htmlFor="filter-amount">
                <Input
                  id="filter-amount"
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    setOrderPage(1);
                  }}
                  inputMode="decimal"
                  placeholder="2500.00"
                  className="h-11 text-base"
                />
              </Field>
              <FilterSelect
                id="filter-status"
                label="Status"
                value={orderStatus}
                onChange={(value) => {
                  setOrderStatus(value);
                  setOrderPage(1);
                }}
                options={STATUS_OPTIONS}
              />
              <Field label="From date" htmlFor="filter-from">
                <Input
                  id="filter-from"
                  type="date"
                  value={dateFrom}
                  onChange={(event) => {
                    setDateFrom(event.target.value);
                    setOrderPage(1);
                  }}
                  className="h-11 text-base"
                />
              </Field>
              <Field label="To date" htmlFor="filter-to">
                <Input
                  id="filter-to"
                  type="date"
                  value={dateTo}
                  onChange={(event) => {
                    setDateTo(event.target.value);
                    setOrderPage(1);
                  }}
                  className="h-11 text-base"
                />
              </Field>
              <div className="flex items-end">
                <Button
                  variant="outline"
                  onClick={() => {
                    setOrderSearch("");
                    setCustomer("");
                    setUtr("");
                    setAmount("");
                    setDateFrom("");
                    setDateTo("");
                    setOrderStatus("all");
                    setOrderPage(1);
                  }}
                  className="min-h-11"
                >
                  Clear filters
                </Button>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Collection orders"
            description="Select an order to see its transactions and reconciliation history."
            actions={
              <RefreshButton onClick={() => void orders.reload()} pending={orders.loading} />
            }
          >
            {orders.error ? (
              <ErrorBanner message={orders.error} onRetry={() => void orders.reload()} />
            ) : orders.loading && orderRows.length === 0 ? (
              <TableSkeleton rows={6} cols={6} />
            ) : orderRows.length === 0 ? (
              <EmptyState
                title="No orders match these filters"
                description="Adjust the filters or clear them to see every order."
              />
            ) : (
              <>
                <TableWrap>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Order</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>UTR</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orderRows.map((order) => (
                        <TableRow key={order.id}>
                          <TableCell className="text-sm font-medium">{order.order_no}</TableCell>
                          <TableCell className="text-sm">
                            <span>{order.customer_name ?? "—"}</span>
                            {order.customer_mobile ? (
                              <span className="block text-xs text-muted-foreground">
                                {order.customer_mobile}
                              </span>
                            ) : null}
                          </TableCell>
                          <TableCell className="text-sm">{formatINR(order.amount)}</TableCell>
                          <TableCell className="text-sm">{order.utr ?? "—"}</TableCell>
                          <TableCell>
                            <StatusBadge status={order.status} />
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDateTime(order.created_at)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void openOrder(order)}
                              >
                                View
                              </Button>
                              {order.status === "PAID" ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setRefundOrder(order);
                                    setRefundReason("");
                                    setRefundError(null);
                                  }}
                                >
                                  <RotateCcwIcon className="size-4" aria-hidden />
                                  Refund
                                </Button>
                              ) : null}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableWrap>
                {orders.data?.meta ? (
                  <div className="mt-4">
                    <Pager
                      currentPage={orders.data.meta.current_page}
                      lastPage={orders.data.meta.last_page}
                      total={orders.data.meta.total}
                      onPageChange={setOrderPage}
                    />
                  </div>
                ) : null}
              </>
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="transactions" className="mt-4">
          <SectionCard
            title="Imported bank transactions"
            description="Every credit read from an imported statement, with its match result."
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <FilterSelect
                  id="txn-status"
                  label="Status"
                  value={transactionStatus}
                  onChange={(value) => {
                    setTransactionStatus(value);
                    setTransactionPage(1);
                  }}
                  options={TRANSACTION_STATUS_OPTIONS}
                />
                <RefreshButton
                  onClick={() => void transactions.reload()}
                  pending={transactions.loading}
                />
              </div>
            }
          >
            {transactions.error ? (
              <ErrorBanner
                message={transactions.error}
                onRetry={() => void transactions.reload()}
              />
            ) : transactions.loading && transactionRows.length === 0 ? (
              <TableSkeleton rows={6} cols={6} />
            ) : transactionRows.length === 0 ? (
              <EmptyState
                title="No bank transactions imported"
                description="Import a bank statement to reconcile credits against open orders."
              />
            ) : (
              <>
                <TableWrap>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>UTR</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Reference</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Notes</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactionRows.map((txn) => (
                        <TableRow key={txn.id}>
                          <TableCell className="text-sm font-medium">{txn.utr ?? "—"}</TableCell>
                          <TableCell className="text-sm">
                            {txn.transaction_date ?? "—"}
                          </TableCell>
                          <TableCell className="text-sm">{formatINR(txn.amount)}</TableCell>
                          <TableCell className="text-sm">{txn.reference_no ?? "—"}</TableCell>
                          <TableCell>
                            <StatusBadge status={txn.status} />
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {txn.failure_reason ?? txn.match_method ?? "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableWrap>
                {transactions.data?.meta ? (
                  <div className="mt-4">
                    <Pager
                      currentPage={transactions.data.meta.current_page}
                      lastPage={transactions.data.meta.last_page}
                      total={transactions.data.meta.total}
                      onPageChange={setTransactionPage}
                    />
                  </div>
                ) : null}
              </>
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="imports" className="mt-4">
          <SectionCard
            title="Statement imports"
            description="Each uploaded statement and the result of reconciling it."
            actions={
              <RefreshButton onClick={() => void imports.reload()} pending={imports.loading} />
            }
          >
            {imports.error ? (
              <ErrorBanner message={imports.error} onRetry={() => void imports.reload()} />
            ) : imports.loading && importRows.length === 0 ? (
              <TableSkeleton rows={5} cols={6} />
            ) : importRows.length === 0 ? (
              <EmptyState
                title="No statements imported yet"
                description="Upload a CSV, XLS, XLSX or ODS bank statement to reconcile credits."
                action={
                  <Button onClick={() => setImportOpen(true)}>
                    <UploadIcon className="size-4" aria-hidden />
                    Import statement
                  </Button>
                }
              />
            ) : (
              <>
                <TableWrap>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Import</TableHead>
                        <TableHead>File</TableHead>
                        <TableHead>Rows</TableHead>
                        <TableHead>Matched</TableHead>
                        <TableHead>Unmatched</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Processed</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {importRows.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="text-sm font-medium">{item.import_no}</TableCell>
                          <TableCell className="text-sm">{item.file_name}</TableCell>
                          <TableCell className="text-sm">
                            {item.imported_rows}/{item.total_rows}
                          </TableCell>
                          <TableCell className="text-sm">{item.matched_rows}</TableCell>
                          <TableCell className="text-sm">{item.unmatched_rows}</TableCell>
                          <TableCell>
                            <StatusBadge status={item.status} />
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDateTime(item.processed_at ?? item.created_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableWrap>
                {imports.data?.meta ? (
                  <div className="mt-4">
                    <Pager
                      currentPage={imports.data.meta.current_page}
                      lastPage={imports.data.meta.last_page}
                      total={imports.data.meta.total}
                      onPageChange={setImportPage}
                    />
                  </div>
                ) : null}
              </>
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="logs" className="mt-4">
          <SectionCard
            title="Reconciliation log"
            description="Every matching, duplicate and failure recorded during reconciliation."
            actions={
              <RefreshButton onClick={() => void logs.reload()} pending={logs.loading} />
            }
          >
            {logs.error ? (
              <ErrorBanner message={logs.error} onRetry={() => void logs.reload()} />
            ) : logs.loading && logRows.length === 0 ? (
              <TableSkeleton rows={6} cols={4} />
            ) : logRows.length === 0 ? (
              <EmptyState
                title="No reconciliation activity"
                description="Matching activity is recorded here as statements are imported."
              />
            ) : (
              <>
                <TableWrap>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Action</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Message</TableHead>
                        <TableHead>Order</TableHead>
                        <TableHead>When</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {logRows.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="text-sm font-medium">{log.action}</TableCell>
                          <TableCell>
                            <StatusBadge status={log.status} />
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {log.message ?? "—"}
                          </TableCell>
                          <TableCell className="text-sm">
                            {log.payment_order_id ? `#${log.payment_order_id}` : "—"}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDateTime(log.created_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableWrap>
                {logs.data?.meta ? (
                  <div className="mt-4">
                    <Pager
                      currentPage={logs.data.meta.current_page}
                      lastPage={logs.data.meta.last_page}
                      total={logs.data.meta.total}
                      onPageChange={setLogPage}
                    />
                  </div>
                ) : null}
              </>
            )}
          </SectionCard>
        </TabsContent>
      </Tabs>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Order details</DialogTitle>
            <DialogDescription>
              {selected ? `Order ${selected.order_no}` : "Loading order details…"}
            </DialogDescription>
          </DialogHeader>

          {detailLoading ? (
            <TableSkeleton rows={4} cols={2} />
          ) : detailError ? (
            <ErrorBanner message={detailError} />
          ) : selected ? (
            <div className="space-y-4">
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">Amount</dt>
                  <dd className="font-medium">{formatINR(selected.amount)}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">Status</dt>
                  <dd>
                    <StatusBadge status={selected.status} />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">VPA</dt>
                  <dd className="font-medium">{selected.upi_vpa ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">Receipt</dt>
                  <dd className="font-medium">{selected.receipt_no ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                    Verified at
                  </dt>
                  <dd className="font-medium">{formatDateTime(selected.verified_at)}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">Purpose</dt>
                  <dd className="font-medium">
                    {selected.purpose.replace(/_/g, " ")}
                  </dd>
                </div>
              </dl>

              {selected.qr_payload ? (
                <div className="flex flex-col gap-2">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    QR payload
                  </p>
                  <code className="block break-all rounded-md bg-muted px-3 py-2 text-xs">
                    {selected.qr_payload}
                  </code>
                </div>
              ) : null}

              <div className="flex flex-col gap-2">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Transactions
                </p>
                {(selected.transactions ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No transactions recorded yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {selected.transactions?.map((txn) => (
                      <li
                        key={txn.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
                      >
                        <span className="font-medium">{txn.utr ?? txn.transaction_no}</span>
                        <span className="text-muted-foreground">{formatINR(txn.amount)}</span>
                        <StatusBadge status={txn.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Reconciliation history
                </p>
                {(selected.logs ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No reconciliation entries yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {selected.logs?.map((log, index) => (
                      <li key={`${log.action}-${index}`} className="text-sm">
                        <span className="font-medium">{log.action}</span>{" "}
                        <span className="text-muted-foreground">
                          {log.message} · {formatDateTime(log.created_at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(refundOrder)}
        onOpenChange={(open) => {
          if (!open) setRefundOrder(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Refund this payment?</DialogTitle>
            <DialogDescription>
              The wallet credit for order {refundOrder?.order_no ?? ""} of{" "}
              {formatINR(refundOrder?.amount ?? null)} will be reversed with a compensating ledger
              entry. The original entries stay in the ledger.
            </DialogDescription>
          </DialogHeader>

          <Field label="Reason" htmlFor="refund-reason" required error={refundError ?? undefined}>
            <Input
              id="refund-reason"
              value={refundReason}
              onChange={(event) => {
                setRefundReason(event.target.value);
                if (refundError) setRefundError(null);
              }}
              placeholder="Why is this payment being reversed?"
              className="h-11 text-base"
            />
          </Field>

          <DialogFooter>
            <Button variant="outline" onClick={() => setRefundOrder(null)} disabled={refunding}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void submitRefund()} disabled={refunding}>
              {refunding ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" aria-hidden />
                  Refunding…
                </>
              ) : (
                "Refund payment"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Import a bank statement</DialogTitle>
            <DialogDescription>
              Upload the CSV, XLS, XLSX or ODS statement for the credits you received. Credits are
              matched against open orders by amount, UTR and reference.
            </DialogDescription>
          </DialogHeader>

          <form
            id="statement-import-form"
            onSubmit={submitImport}
            noValidate
            className="space-y-4"
          >
            <Field
              label="Statement file"
              htmlFor="statement-file"
              required
              error={importError ?? undefined}
              hint="Maximum 10 MB. Column headings are detected automatically."
            >
              <Input
                id="statement-file"
                type="file"
                accept=".csv,.txt,.xls,.xlsx,.ods"
                onChange={(event) => setStatementFile(event.target.files?.[0] ?? null)}
                className="h-11 text-base file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-sm"
              />
            </Field>
            <InlineError message={importError} />
          </form>

          <DialogFooter>
            <Button variant="outline" onClick={() => setImportOpen(false)} disabled={importing}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="statement-import-form"
              disabled={importing}
            >
              {importing ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" aria-hidden />
                  Importing…
                </>
              ) : (
                <>
                  <ArrowDownToLineIcon className="size-4" aria-hidden />
                  Import and reconcile
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
