// Bottom bar for phones: the four screens, plus "More" for the full menu and log out.
import { Link, useRouterState } from "@tanstack/react-router";
import { Menu } from "lucide-react";

import { useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { navItems } from "./nav-items";

// The top border becomes brand-coloured on the page you are on.
const itemClasses =
  "flex min-w-0 flex-1 flex-col items-center gap-1 border-t-2 border-transparent py-2 text-[11px] font-medium";

export function MobileBottomNav() {
  const { setOpenMobile } = useSidebar();
  const currentPath = useRouterState({ select: (router) => router.location.pathname });

  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {navItems.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          className={cn(
            itemClasses,
            currentPath === item.to ? "border-brand text-foreground" : "text-muted-foreground",
          )}
        >
          <item.icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
          <span className="max-w-full truncate px-1">{item.shortTitle}</span>
        </Link>
      ))}
      <button
        type="button"
        onClick={() => setOpenMobile(true)}
        className={cn(itemClasses, "text-muted-foreground")}
      >
        <Menu className="size-5" strokeWidth={1.75} aria-hidden="true" />
        <span>More</span>
      </button>
    </nav>
  );
}
