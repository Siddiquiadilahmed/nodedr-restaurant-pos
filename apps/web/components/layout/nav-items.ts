import {
  CalendarClock,
  Clock,
  Truck,
  Users,
  Landmark,
  BarChart3,
  Megaphone,
  Wrench,
  ChefHat,
  LayoutDashboard,
  ClipboardList,
  LayoutGrid,
  Package,
  Settings,
  ShoppingCart,
  UsersRound,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  labelKey: string;
  href: string;
  icon: LucideIcon;
  permission?: string;
  group?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { labelKey: "nav.dashboard", href: "/dashboard", group: "Overview", icon: LayoutDashboard, permission: "dashboard.sales.view" },
  { labelKey: "nav.pos", href: "/pos", group: "Service", icon: ShoppingCart, permission: "orders.create" },
  { labelKey: "nav.orders", href: "/orders", group: "Service", icon: ClipboardList, permission: "orders.create" },
  { labelKey: "nav.tables", href: "/tables", group: "Service", icon: LayoutGrid, permission: "tables.view" },
  {
    labelKey: "nav.reservations",
    href: "/reservations", group: "Service",
    icon: CalendarClock,
    permission: "reservations.manage",
  },
  { labelKey: "nav.menu", href: "/menu", group: "Catalog", icon: UtensilsCrossed, permission: "menu.view" },
  { labelKey: "nav.kds", href: "/kds", group: "Service", icon: ChefHat, permission: "kds.manage" },
  { labelKey: "nav.customers", href: "/customers", group: "Business", icon: UsersRound, permission: "customers.manage" },
  { labelKey: "nav.inventory", href: "/inventory", group: "Catalog", icon: Package, permission: "inventory.manage" },
  { labelKey: "nav.delivery", href: "/delivery", group: "Business", icon: Truck, permission: "delivery.manage" },
  { labelKey: "nav.team", href: "/team", group: "Admin", icon: Users, permission: "staff.manage" },
  { labelKey: "nav.accounting", href: "/accounting", group: "Business", icon: Landmark, permission: "accounting.manage" },
  { labelKey: "nav.reports", href: "/reports", group: "Business", icon: BarChart3, permission: "reports.access" },
  { labelKey: "nav.marketing", href: "/marketing", group: "Business", icon: Megaphone, permission: "marketing.manage" },
  { labelKey: "nav.operations", href: "/operations", group: "Admin", icon: Wrench, permission: "operations.manage" },
  { labelKey: "nav.attendance", href: "/attendance", group: "Admin", icon: Clock },
  { labelKey: "nav.settings", href: "/settings", group: "Admin", icon: Settings, permission: "settings.manage" },
];
