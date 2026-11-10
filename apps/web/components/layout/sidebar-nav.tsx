"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SessionUser } from "@atlantech-pos/types";
import { hasPermission } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";
import { useNavBadges } from "@/hooks/use-nav-badges";
import { NavDot } from "./nav-dot";
import { NAV_ITEMS } from "./nav-items";

export function SidebarNav({
  user,
  onNavigate,
}: {
  user?: SessionUser;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { t } = useI18n();
  const badges = useNavBadges();

  const visible = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(user, item.permission),
  );
  // Group order follows first appearance in NAV_ITEMS.
  const groups: { name: string; items: typeof visible }[] = [];
  for (const item of [...visible].sort(
    (a, b) => groupRank(a.group) - groupRank(b.group),
  )) {
    const name = item.group ?? "More";
    const last = groups[groups.length - 1];
    if (last && last.name === name) last.items.push(item);
    else groups.push({ name, items: [item] });
  }

  return (
    <nav className="flex flex-col gap-2 px-3" aria-label="Main">
      {groups.map((grp) => (
        <div key={grp.name} className="flex flex-col gap-0.5">
          {grp.name !== "Overview" && (
            <p className="px-3 pb-0.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/45">
              {grp.name}
            </p>
          )}
          {grp.items.map((item) => {
            const isActive = pathname?.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                )}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={2} />
                {t(item.labelKey)}
                {badges.nav[item.href] && !isActive ? <NavDot /> : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

const GROUP_ORDER = ["Overview", "Service", "Catalog", "Business", "Admin"];
function groupRank(g?: string) {
  const i = GROUP_ORDER.indexOf(g ?? "");
  return i === -1 ? GROUP_ORDER.length : i;
}
