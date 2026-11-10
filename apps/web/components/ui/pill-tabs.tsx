"use client";

import { cn } from "@/lib/utils";

/**
 * Segmented pill tabs used for in-page sections (Team, Accounting, Marketing,
 * Orders). One component = one size, one active style, a 40px touch target,
 * and horizontal scrolling instead of wrapping on phones.
 */
export function PillTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  className,
  size = "md",
  capitalize = true,
}: {
  tabs: readonly (T | { value: T; label: React.ReactNode })[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
  className?: string;
  size?: "sm" | "md";
  /** Title-case the labels (for lowercase tab keys). Turn off when labels are already cased. */
  capitalize?: boolean;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn("-mx-1 flex gap-2 overflow-x-auto px-1 pb-1", className)}
    >
      {tabs.map((t) => {
        const v = typeof t === "string" ? t : t.value;
        const text = typeof t === "string" ? t : t.label;
        const active = v === value;
        return (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(v)}
            className={cn(
              "shrink-0 rounded-full border font-medium transition-colors",
              capitalize && "capitalize",
              size === "md" ? "h-9 px-4 text-sm" : "h-8 px-3 text-[13px]",
              active
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}
