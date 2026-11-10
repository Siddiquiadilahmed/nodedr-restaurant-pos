import { LifeBuoy } from "lucide-react";

export function BrandFooter() {
  return (
    <div className="flex items-center justify-between gap-2 border-t border-sidebar-border px-4 py-2.5">
      <a
        href="https://pos.atlantechglobal.com/"
        target="_blank"
        rel="noopener noreferrer"
        className="truncate text-xs font-medium text-sidebar-foreground/60 hover:text-sidebar-foreground hover:underline"
      >
        Atlantech Global POS
      </a>
      <a
        href="https://pos.atlantechglobal.com/contact"
        target="_blank"
        rel="noopener noreferrer"
        className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      >
        <LifeBuoy className="h-3.5 w-3.5" />
        Support
      </a>
    </div>
  );
}
