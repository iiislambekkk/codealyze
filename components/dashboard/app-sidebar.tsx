"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenCheck, LayoutDashboard } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton,
  SidebarMenuItem, SidebarRail,
} from "@/components/ui/sidebar";

type Role = "TEACHER" | "STUDENT";

const navigation = {
  TEACHER: [
    { label: "Главная", href: "/teacher", icon: LayoutDashboard },
  ],
  STUDENT: [
    { label: "Главная", href: "/student", icon: LayoutDashboard },
  ],
} satisfies Record<Role, { label: string; href?: string; icon: typeof LayoutDashboard }[]>;

export function AppSidebar({ role, name }: { role: Role; name: string }) {
  const pathname = usePathname();
  const roleLabel = role === "TEACHER" ? "Преподаватель" : "Учащийся";

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="border-b border-sidebar-border px-4 py-4 group-data-[collapsible=icon]:px-2">
        <Link href={role === "TEACHER" ? "/teacher" : "/student"} className="flex items-center gap-3 overflow-hidden">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"><BookOpenCheck className="size-5" /></div>
          <div className="min-w-0 group-data-[collapsible=icon]:hidden"><p className="font-semibold tracking-tight">Codalyze</p><p className="text-xs text-muted-foreground">Рабочее пространство</p></div>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Меню</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigation[role].map(({ label, href, icon: Icon }) => {
                const active = href === pathname;
                return <SidebarMenuItem key={label}>
                  <SidebarMenuButton isActive={active} tooltip={label} aria-disabled={!href || undefined} className={!href ? "cursor-default opacity-60" : undefined} render={href ? <Link href={href} aria-current={active ? "page" : undefined} /> : undefined}>
                    <Icon /><span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>;
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-4 group-data-[collapsible=icon]:px-2">
        <div className="flex items-center gap-3 overflow-hidden"><div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-sm font-medium">{name.slice(0, 1).toUpperCase()}</div><div className="min-w-0 group-data-[collapsible=icon]:hidden"><p className="truncate text-sm font-medium">{name}</p><p className="text-xs text-muted-foreground">{roleLabel}</p></div></div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
