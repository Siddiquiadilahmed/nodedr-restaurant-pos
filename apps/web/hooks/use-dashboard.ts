"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export interface DashboardSummary {
  todayRevenue: number;
  todayOrders: number;
  channels: { online: number; offline: number };
  tables: {
    available: number;
    occupied: number;
    reserved: number;
    cleaning: number;
    outOfService: number;
  };
  kitchenQueue: { new: number; accepted: number; preparing: number; ready: number };
  recentOrders: {
    id: string;
    orderNumber: string;
    type: string;
    totalAmount: string;
    billedAt: string;
  }[];
}

export function useDashboardSummary(branchId: string | null) {
  return useQuery({
    queryKey: ["dashboard", "summary", branchId],
    queryFn: () => api.get<DashboardSummary>(`/dashboard/summary?branchId=${branchId}`),
    enabled: !!branchId,
    refetchInterval: 15_000,
  });
}

export interface DashboardTrends {
  revenue: { date: string; amount: number }[];
  waste: { date: string; cost: number }[];
}

export function useDashboardTrends(branchId: string | null) {
  return useQuery({
    queryKey: ["dashboard", "trends", branchId],
    queryFn: () => api.get<DashboardTrends>(`/dashboard/trends?branchId=${branchId}`),
    enabled: !!branchId,
    refetchInterval: 60_000,
  });
}

export interface BranchSalesBreakdownItem {
  branchId: string;
  branchName: string;
  branchCode: string;
  todayRevenue: number;
  todayOrders: number;
  paidOrdersToday: number;
  activeKitchenQueue: number;
}

export interface DashboardOverview {
  canViewMultiBranch: boolean;
  selectedBranchId: string | null;
  combined: {
    todayRevenue: number;
    todayOrders: number;
    paidOrdersToday: number;
    activeKitchenQueue: number;
  };
  branches: BranchSalesBreakdownItem[];
}

export function useDashboardOverview(branchId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["dashboard", "overview", branchId],
    queryFn: () =>
      api.get<DashboardOverview>(
        branchId
          ? `/dashboard/overview?branchId=${encodeURIComponent(branchId)}`
          : `/dashboard/overview`,
      ),
    enabled,
    refetchInterval: 15_000,
  });
}
