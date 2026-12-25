// Top bar: the button that opens/closes the sidebar, the centre name and the page you are on.
import { useRouterState } from "@tanstack/react-router";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { centre } from "@/data/centre";
import { navItems } from "./nav-items";

export function AppHeader() {
  const currentPath = useRouterState({ select: (router) => router.location.pathname });
  const currentPage = navItems.find((item) => item.to === currentPath);

  return (
    <header className="sticky top-0 z-20 flex h-12 items-center gap-2 border-b bg-card px-3 md:px-5">
      <SidebarTrigger
        aria-label="Toggle navigation menu"
        className="size-8 shrink-0 text-muted-foreground"
      />
      <span aria-hidden="true" className="h-4 w-px shrink-0 bg-border" />
      <p className="min-w-0 flex-1 truncate pl-1 text-sm">
        {/* The centre name is dropped on phones so the page name always fits. */}
        <span className="hidden text-muted-foreground sm:inline">
          {centre.name}
          <span className="px-1.5 text-muted-foreground/60">/</span>
        </span>
        <span className="font-medium">{currentPage?.title ?? centre.name}</span>
      </p>
    </header>
  );
}
