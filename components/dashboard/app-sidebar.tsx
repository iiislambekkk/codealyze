'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, BookOpenCheck, ChartNoAxesCombined, CodeXml, LayoutDashboard, LibraryBig, Settings2, UsersRound, type LucideIcon } from 'lucide-react';
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarRail } from '@/components/ui/sidebar';

type Role = 'TEACHER' | 'STUDENT';
type NavItem = { label: string; href: string; icon: LucideIcon; exact?: boolean };
const teacherItems: NavItem[] = [
  { label: 'Обзор', href: '/teacher', icon: LayoutDashboard, exact: true },
  { label: 'Классы', href: '/teacher/classes', icon: UsersRound },
  { label: 'Библиотека', href: '/teacher/library', icon: LibraryBig },
  { label: 'Прогресс', href: '/teacher/progress', icon: ChartNoAxesCombined },
];
const studentItems: NavItem[] = [
  { label: 'Мои программы', href: '/student/lessons', icon: BookOpen },
  { label: 'Отдельные задания', href: '/student/assignments', icon: CodeXml },
];

export function AppSidebar({ role, name }: { role: Role; name: string }) {
  const pathname = usePathname();
  const items: NavItem[] = [...(role === 'TEACHER' ? teacherItems : studentItems), { label: 'Настройки', href: '/settings', icon: Settings2 }];

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="border-b px-4 py-4 group-data-[collapsible=icon]:px-2">
        <Link href={role === 'TEACHER' ? '/teacher' : '/student'} className="flex items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-ring">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><BookOpenCheck className="size-5 shrink-0" aria-hidden="true" /></span>
          <span className="font-semibold tracking-tight group-data-[collapsible=icon]:hidden">Codalyze</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Навигация</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1.5">
              {items.map(({ label, href, icon: Icon, exact }) => {
                const active = pathname === href || (!exact && pathname.startsWith(`${href}/`)) || (href === '/student/lessons' && (pathname==='/student'||pathname.startsWith('/student/programs/'))) || (href === '/student' && pathname.startsWith('/student/assignments/'));
                return (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton
                      isActive={active}
                      tooltip={label}
                      className="h-10 gap-3 rounded-lg text-muted-foreground transition-colors hover:text-sidebar-foreground data-active:bg-primary/10 data-active:font-medium data-active:text-primary group-data-[collapsible=icon]:p-2!"
                      render={<Link href={href} aria-current={active ? 'page' : undefined} />}
                    >
                      <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t p-4 text-sm text-muted-foreground group-data-[collapsible=icon]:hidden">{name}</SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
