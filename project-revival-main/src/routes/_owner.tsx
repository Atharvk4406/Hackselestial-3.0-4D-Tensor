// Layout shared by every page the owner sees after signing in:
// sidebar on the left, header on top, the page itself in the middle.
// Files inside the _owner folder are shown where <Outlet /> is. "_owner" does not appear in the URL.
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { AppHeader } from "@/components/layout/AppHeader";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { SidebarProvider } from "@/components/ui/sidebar";
import { currentUser } from "@/lib/auth-store";

export const Route = createFileRoute("/_owner")({
  beforeLoad: () => {
    if (!currentUser()) throw redirect({ to: "/login" });
  },
  component: OwnerLayout,
});

function OwnerLayout() {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader />
          {/* Extra bottom padding on phones leaves room for the bottom navigation bar. */}
          <main className="flex-1 px-4 pb-24 pt-4 md:px-5 md:pb-10 md:pt-5">
            {/*
              "@container" lets pages decide their layout from the width of this content area
              (classes such as @2xl:table-cell) instead of the whole screen. That way a table
              hides columns correctly whether the sidebar is open, collapsed or absent.
            */}
            <div className="@container mx-auto w-full max-w-7xl">
              <Outlet />
            </div>
          </main>
        </div>
        <MobileBottomNav />
      </div>
    </SidebarProvider>
  );
}
