// Left-hand navigation. On desktop it can shrink to icons; on phones it slides in as a drawer.
import { Link, useRouterState } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import { Logo } from "@/components/common/Logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { centre } from "@/data/centre";
import { navGroups, navItems } from "./nav-items";
import { currentUser, signOut } from "@/lib/auth-store";
import { api } from "@/lib/api";

export function AppSidebar() {
  const { state, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed";
  const currentPath = useRouterState({ select: (router) => router.location.pathname });

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-12 justify-center border-b border-sidebar-border px-3">
        <Logo showName={!collapsed} className="text-sidebar-accent-foreground" />
      </SidebarHeader>

      <SidebarContent className="gap-0 py-2">
        {navGroups.map((group) => (
          <SidebarGroup key={group} className="py-1.5">
            <SidebarGroupLabel className="label-caps h-7 opacity-60 [--label-color:var(--sidebar-foreground)]">
              {group}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {navItems
                  .filter((item) => item.group === group)
                  .map((item) => {
                    const active = currentPath === item.to;
                    return (
                      <SidebarMenuItem key={item.to}>
                        <SidebarMenuButton
                          asChild
                          isActive={active}
                          tooltip={item.title}
                          className="relative h-9"
                        >
                          {/* Closing the drawer on click matters on phones, where the sidebar covers the page. */}
                          <Link to={item.to} onClick={() => setOpenMobile(false)}>
                            {/* Thin marigold bar marking the page you are on. */}
                            {active && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-highlight"
                              />
                            )}
                            <item.icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                            <span>{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-2">
        {!collapsed && (
          <div className="min-w-0 px-2 pt-1">
            <p className="truncate text-sm font-medium text-sidebar-accent-foreground">
              {centre.ownerName}
            </p>
            <p className="truncate text-xs text-sidebar-foreground/80">Owner · {centre.name}</p>
          </div>
        )}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Log out" className="h-9">
              <Link
                to="/login"
                onClick={() => {
                  const token = currentUser()?.token;
                  if (token) void api.logout(token).catch(() => undefined);
                  signOut();
                  setOpenMobile(false);
                }}
              >
                <LogOut className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Log out</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
