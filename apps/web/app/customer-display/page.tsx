"use client";

import { useEffect, useMemo, useState } from "react";
import { useManagedOrders, type ManagedOrder } from "@/hooks/use-orders";
import { useBranch } from "@/hooks/use-branch";

function useDisplayBranchId(): string | null {
  try {
    const { branchId } = useBranch();
    if (branchId) return branchId;
  } catch {
    // Fallback if rendered outside BranchProvider
  }
  if (typeof window !== "undefined") {
    return localStorage.getItem("atlantech_branch_id");
  }
  return null;
}

function formatOrderCode(orderNumber: string): string {
  const match = orderNumber.match(/^\d{8}-(.+)$/);
  return match ? match[1] : orderNumber;
}

function formatOrderLabel(order: ManagedOrder): string {
  if (order.table?.number) return `Table ${order.table.number}`;
  if (!order.type) return "Order";
  return order.type
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatWaitHint(createdAt: string, nowMs: number): string {
  const diffMins = Math.max(1, Math.round((nowMs - new Date(createdAt).getTime()) / 60000));
  if (diffMins < 60) return `${diffMins}m ago`;
  const hrs = Math.floor(diffMins / 60);
  if (hrs < 24) return `${hrs}h ${diffMins % 60}m ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function getOrderDisplayStage(order: ManagedOrder): "SERVED" | "READY" | "PREPARING" {
  const activeKots = (order.kots ?? []).filter(
    (kot) => kot.status !== "CANCELLED" && kot.status !== "REJECTED",
  );

  if (activeKots.length > 0) {
    if (activeKots.every((kot) => kot.status === "SERVED")) {
      return "SERVED";
    }
    const hasInProgressKot = activeKots.some(
      (kot) => kot.status === "NEW" || kot.status === "ACCEPTED" || kot.status === "PREPARING",
    );
    const hasReadyKot = activeKots.some((kot) => kot.status === "READY");
    if (!hasInProgressKot && hasReadyKot) {
      return "READY";
    }
    return "PREPARING";
  }

  return order.status === "READY" ? "READY" : "PREPARING";
}

function OrderQueueBoard({ orders }: { orders: ManagedOrder[] }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const { readyOrders, preparingOrders } = useMemo(() => {
    const cutoffMs = nowMs - 24 * 60 * 60 * 1000;
    const recent = orders.filter((o) => {
      const t = new Date(o.createdAt).getTime();
      return Number.isNaN(t) || t >= cutoffMs;
    });

    const ready: ManagedOrder[] = [];
    const preparing: ManagedOrder[] = [];
    for (const o of recent) {
      const stage = getOrderDisplayStage(o);
      if (stage === "SERVED") {
        continue;
      }
      if (stage === "READY") {
        ready.push(o);
      } else {
        preparing.push(o);
      }
    }
    return { readyOrders: ready, preparingOrders: preparing };
  }, [orders, nowMs]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div>
          <p className="text-3xl font-semibold tracking-tight">Order Status</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Watch your order number below — we&apos;ll call it as soon as it&apos;s ready
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset */}
        <img src="/brand-lockup.png" alt="Atlantech Global" className="h-10 w-auto" />
      </div>

      <div className="grid flex-1 grid-cols-1 gap-8 md:grid-cols-2">
        <section className="flex flex-col rounded-3xl border border-border bg-card/60 p-6">
          <div className="mb-5 flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-2xl font-semibold">Preparing</h2>
            <span className="rounded-full bg-muted px-3 py-1 text-sm font-medium tabular-nums">
              {preparingOrders.length}
            </span>
          </div>

          {preparingOrders.length > 0 ? (
            <div className="grid grid-cols-2 gap-4">
              {preparingOrders.map((order, idx) => (
                <div
                  key={order.id}
                  className="flex min-w-0 flex-col justify-between rounded-2xl border border-border bg-background p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-3xl font-bold tabular-nums" title={order.orderNumber}>
                      #{formatOrderCode(order.orderNumber)}
                    </p>
                    <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {formatOrderLabel(order)}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="truncate">
                      {(order.kots ?? []).some((k) => k.status === "PREPARING")
                        ? "In kitchen"
                        : `~#${idx + 1} in queue`}
                    </span>
                    <span className="shrink-0 tabular-nums">{formatWaitHint(order.createdAt, nowMs)}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="my-auto text-center text-muted-foreground">No orders currently being prepared</p>
          )}
        </section>

        <section className="flex flex-col rounded-3xl border border-emerald-500/40 bg-emerald-500/5 p-6">
          <div className="mb-5 flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-2xl font-semibold text-emerald-500">Ready</h2>
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-semibold tabular-nums text-emerald-500">
              {readyOrders.length}
            </span>
          </div>

          {readyOrders.length > 0 ? (
            <div className="grid grid-cols-2 gap-4">
              {readyOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex min-w-0 flex-col justify-between rounded-2xl border-2 border-emerald-500/60 bg-background p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className="truncate text-4xl font-extrabold tabular-nums text-emerald-500"
                      title={order.orderNumber}
                    >
                      #{formatOrderCode(order.orderNumber)}
                    </p>
                    <span className="shrink-0 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-500">
                      {formatOrderLabel(order)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-medium uppercase tracking-wide text-emerald-500/90">
                    Ready to collect
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="my-auto text-center text-muted-foreground">No orders waiting for pickup</p>
          )}
        </section>
      </div>
    </div>
  );
}

/**
 * Open this on the customer-facing screen (or second monitor):
 * /customer-display. Shows active orders in Preparing and Ready columns,
 * or falls back to Welcome when there are no active orders.
 */
export default function CustomerDisplayPage() {
  const branchId = useDisplayBranchId();
  const { data: activeOrders = [] } = useManagedOrders(branchId, "active");

  return (
    <main className="relative flex min-h-screen flex-col bg-background p-10 text-foreground">
      {activeOrders.length > 0 ? (
        <OrderQueueBoard orders={activeOrders} />
      ) : (
        <div className="m-auto text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset */}
          <img src="/brand-lockup.png" alt="Atlantech Global" className="mx-auto mb-8 h-24 w-auto" />
          <p className="text-5xl font-semibold tracking-tight">Welcome</p>
          <p className="mt-3 text-xl text-muted-foreground">Your order will appear here</p>
        </div>
      )}
    </main>
  );
}