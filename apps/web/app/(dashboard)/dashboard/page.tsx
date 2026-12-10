"use client";

import { BranchNotice } from "@/components/layout/branch-notice";
import {
  ArrowRightLeft,
  Building2,
  ChefHat,
  ClipboardList,
  Flame,
  Globe,
  Layers,
  ReceiptText,
  Store,
  Timer,
  TrendingUp,
  Trash2,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { OrderDetailDialog } from "@/components/orders/order-detail-dialog";
import { RefundDialog } from "@/components/orders/refund-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useBranch } from "@/hooks/use-branch";
import { useManagedOrders } from "@/hooks/use-orders";
import { openEntity } from "@/lib/entity-events";
import {
  useDashboardOverview,
  useDashboardSummary,
  useDashboardTrends,
} from "@/hooks/use-dashboard";
import { formatCurrency } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { cn } from "@/lib/utils";

const ONLINE_ORDER_TYPES = new Set(["QR_ORDER", "KIOSK"]);

function StatCard({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  icon: typeof Wallet;
  accent?: "success" | "warning";
}) {
  return (
    <Card className="flex h-full flex-col gap-2 p-4 sm:gap-3 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
        <div
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-9 sm:w-9",
            accent === "success" && "bg-success/10 text-success",
            accent === "warning" && "bg-warning/10 text-warning",
            !accent && "bg-primary/10 text-primary",
          )}
        >
          <Icon className="h-[18px] w-[18px]" />
        </div>
      </div>
      <span className="truncate text-2xl font-semibold tabular-nums tracking-tight text-foreground sm:text-3xl">
        {value}
      </span>
    </Card>
  );
}

function TableStatusRow({ label, count, dotClass }: { label: string; count: number; dotClass: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-sm">
      <div className="flex items-center gap-2">
        <span className={cn("h-2 w-2 rounded-full", dotClass)} />
        <span className="text-muted-foreground">{label}</span>
      </div>
      <span className="font-medium tabular-nums text-foreground">{count}</span>
    </div>
  );
}

export default function DashboardPage() {
  const { branchId, setBranchId } = useBranch();
  const { data, isLoading } = useDashboardSummary(branchId);
  const { data: trends, isLoading: trendsLoading } = useDashboardTrends(branchId);
  const { data: overview, isError: overviewError } = useDashboardOverview(branchId, !!branchId);
  const [viewingOrderId, setViewingOrderId] = useState<string | null>(null);

  const showMainAdminOverview = !overviewError && overview?.canViewMultiBranch;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" description="Real-time overview of today&apos;s service" />

      <OrderDetailDialog
        branchId={branchId}
        orderId={viewingOrderId}
        open={!!viewingOrderId}
        onOpenChange={(open) => !open && setViewingOrderId(null)}
      />

      <BranchNotice />

      <PendingOrdersBanner branchId={branchId} />

      {showMainAdminOverview && overview && (
        <Card className="flex flex-col gap-4 border-primary/25 p-4 sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground sm:text-lg">
                  Main Admin — Combined &amp; Branch-Wise Overview
                </h2>
                <p className="text-xs text-muted-foreground">
                  All active restaurant branches combined plus individual branch breakdown
                </p>
              </div>
            </div>
            <Badge variant="secondary" className="w-fit">
              {overview.branches.length} Active {overview.branches.length === 1 ? "Branch" : "Branches"}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-muted/30 p-3.5">
              <p className="text-xs font-medium text-muted-foreground">Combined Revenue Today</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
                {formatCurrency(overview.combined.todayRevenue)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3.5">
              <p className="text-xs font-medium text-muted-foreground">Combined Orders Today</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
                {overview.combined.todayOrders}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3.5">
              <p className="text-xs font-medium text-muted-foreground">Paid Bills Today</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
                {overview.combined.paidOrdersToday}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3.5">
              <p className="text-xs font-medium text-muted-foreground">Combined Active KOTs</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
                {overview.combined.activeKitchenQueue}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {overview.branches.map((branchRow) => {
              const isSelected = branchRow.branchId === branchId;
              return (
                <div
                  key={branchRow.branchId}
                  className={cn(
                    "flex flex-col justify-between gap-3 rounded-xl border p-4 transition",
                    isSelected ? "border-primary bg-primary/5" : "border-border bg-card",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-primary" />
                      <div>
                        <p className="text-sm font-semibold text-foreground">{branchRow.branchName}</p>
                        <p className="text-xs text-muted-foreground">
                          {branchRow.todayOrders} orders today · {branchRow.paidOrdersToday} paid
                        </p>
                      </div>
                    </div>
                    {isSelected ? (
                      <Badge>Active View</Badge>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setBranchId(branchRow.branchId)}
                        className="gap-1.5"
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" />
                        Switch
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-sm">
                    <span className="text-muted-foreground">Today&apos;s Revenue</span>
                    <span className="font-semibold tabular-nums text-foreground">
                      {formatCurrency(branchRow.todayRevenue)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Active Kitchen Queue</span>
                    <span className="font-medium tabular-nums text-foreground">
                      {branchRow.activeKitchenQueue} KOTs
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <QuickActions />

      {isLoading || !data ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[104px] rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard
            label="Today's Revenue"
            value={formatCurrency(data.todayRevenue)}
            icon={Wallet}
            accent="success"
          />
          <Link href="/orders" className="block h-full rounded-xl transition hover:opacity-90" title="Manage orders">
            <StatCard label="Today's Orders" value={String(data.todayOrders)} icon={ReceiptText} />
          </Link>
          <StatCard
            label="Occupied Tables"
            value={String(data.tables.occupied)}
            icon={ClipboardList}
          />
          <StatCard
            label="Kitchen Queue"
            value={String(
              data.kitchenQueue.new + data.kitchenQueue.accepted + data.kitchenQueue.preparing,
            )}
            icon={Flame}
            accent="warning"
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <TrendChart
          className="lg:col-span-2"
          title="Revenue — last 14 days"
          icon={TrendingUp}
          data={trends?.revenue ?? []}
          valueKey="amount"
          color="var(--success)"
          valueFormatter={(v) => formatCurrency(v)}
          isLoading={trendsLoading}
          emptyMessage="No paid orders in the last 14 days yet."
        />
        <TrendChart
          title="Food waste cost — last 14 days"
          icon={Trash2}
          data={trends?.waste ?? []}
          valueKey="cost"
          color="var(--warning)"
          valueFormatter={(v) => formatCurrency(v)}
          isLoading={trendsLoading}
          emptyMessage="No waste logged in the last 14 days — nice."
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="flex flex-col gap-1 p-6 lg:col-span-1">
          <h2 className="mb-3 text-[18px] font-medium text-foreground">Tables</h2>
          {data && (
            <>
              <TableStatusRow label="Available" count={data.tables.available} dotClass="bg-success" />
              <TableStatusRow label="Occupied" count={data.tables.occupied} dotClass="bg-primary" />
              <TableStatusRow label="Reserved" count={data.tables.reserved} dotClass="bg-warning" />
              <TableStatusRow label="Cleaning" count={data.tables.cleaning} dotClass="bg-muted-foreground" />
            </>
          )}
        </Card>

        <Card className="flex flex-col gap-1 p-6 lg:col-span-1">
          <h2 className="mb-3 flex items-center gap-2 text-[18px] font-medium text-foreground">
            <ChefHat className="h-[18px] w-[18px] text-muted-foreground" />
            Kitchen queue
          </h2>
          {data && (
            <>
              <TableStatusRow label="New" count={data.kitchenQueue.new} dotClass="bg-primary" />
              <TableStatusRow label="Accepted" count={data.kitchenQueue.accepted} dotClass="bg-warning" />
              <TableStatusRow label="Preparing" count={data.kitchenQueue.preparing} dotClass="bg-warning" />
              <TableStatusRow label="Ready" count={data.kitchenQueue.ready} dotClass="bg-success" />
            </>
          )}
        </Card>

        <Card className="flex flex-col gap-3 p-6 lg:col-span-1">
          <h2 className="flex items-center gap-2 text-[18px] font-medium text-foreground">
            <Timer className="h-[18px] w-[18px] text-muted-foreground" />
            Recent transactions
          </h2>
          <div className="flex flex-col divide-y divide-border">
            {data?.recentOrders.length === 0 && (
              <p className="py-4 text-sm text-muted-foreground">No sales yet today.</p>
            )}
            {data?.recentOrders.map((order) => {
              const isOnline = ONLINE_ORDER_TYPES.has(order.type);
              return (
                <div
                  key={order.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setViewingOrderId(order.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setViewingOrderId(order.id);
                    }
                  }}
                  className="flex cursor-pointer items-center justify-between py-2.5 text-left text-sm transition hover:opacity-80"
                  title="View order details"
                >
                  <div className="flex flex-col">
                    <span className="font-medium text-foreground">#{order.orderNumber}</span>
                    <Badge
                      variant="secondary"
                      className={cn(
                        "mt-0.5 w-fit text-[11px] font-normal",
                        isOnline && "bg-primary/10 text-primary",
                      )}
                    >
                      {order.type.replace("_", " ")}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="font-medium tabular-nums text-foreground">
                      {formatCurrency(order.totalAmount)}
                    </span>
                    <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      <RefundDialog
                        branchId={branchId}
                        orderId={order.id}
                        orderNumber={order.orderNumber}
                        maxAmount={Number(order.totalAmount)}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="flex flex-col gap-3 p-6 lg:col-span-1">
          <h2 className="flex items-center gap-2 text-[18px] font-medium text-foreground">
            <ReceiptText className="h-[18px] w-[18px] text-muted-foreground" />
            Order channels
          </h2>
          <p className="text-xs text-muted-foreground">Today, self-serve vs staff-entered</p>
          {data && (
            <>
              <div className="flex items-center justify-between py-1.5 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Globe className="h-3.5 w-3.5" />
                  Online (QR / kiosk)
                </div>
                <span className="font-medium tabular-nums text-foreground">
                  {data.channels.online}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Store className="h-3.5 w-3.5" />
                  Offline (dine-in / takeaway / phone)
                </div>
                <span className="font-medium tabular-nums text-foreground">
                  {data.channels.offline}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full bg-primary transition-all"
                  style={{
                    width: `${
                      data.channels.online + data.channels.offline === 0
                        ? 0
                        : (data.channels.online / (data.channels.online + data.channels.offline)) * 100
                    }%`,
                  }}
                />
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

// Online orders waiting for a decision — shown on top so they can't be missed.
function PendingOrdersBanner({ branchId }: { branchId: string | null }) {
  const { data } = useManagedOrders(branchId, "pending");
  if (!data || data.length === 0) return null;
  return (
    <Card className="flex flex-col gap-3 border-primary/40 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-semibold text-foreground">
          {data.length} online order{data.length === 1 ? "" : "s"} waiting for you
        </p>
        <p className="text-xs text-muted-foreground">Accept or reject so the kitchen can start.</p>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => openEntity("Order", data[0].id)}
          className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
        >
          Review #{data[0].orderNumber}
        </button>
        <Link href="/orders" className="rounded-lg border border-border px-3 py-1.5 text-sm">
          All orders
        </Link>
      </div>
    </Card>
  );
}
