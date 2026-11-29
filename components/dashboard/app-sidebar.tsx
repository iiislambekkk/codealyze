'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpenCheck, LayoutDashboard, Settings } from 'lucide-react';
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarRail } from '@/components/ui/sidebar';
type Role = 'TEACHER' | 'STUDENT';
export function AppSidebar({ role, name }: { role: Role; name: string }) {
 const pathname = usePathname();
 const items = role === 'TEACHER' ? [{label:'Обзор',href:'/teacher'},{label:'Классы',href:'/teacher/classes'}] : [{label:'Мои задания',href:'/student'}];
 items.push({label:'Настройки',href:'/settings'});
 return <Sidebar collapsible="icon" variant="inset"><SidebarHeader className="border-b px-4 py-4 group-data-[collapsible=icon]:px-2"><Link href={role === 'TEACHER' ? '/teacher' : '/student'} className="flex items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-ring"><span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"><BookOpenCheck className="size-5 shrink-0" /></span><span className="font-semibold group-data-[collapsible=icon]:hidden">Codalyze</span></Link></SidebarHeader><SidebarContent><SidebarGroup><SidebarGroupLabel>Навигация</SidebarGroupLabel><SidebarGroupContent><SidebarMenu>{items.map(item => <SidebarMenuItem key={item.href}><SidebarMenuButton isActive={pathname === item.href} tooltip={item.label} render={<Link href={item.href} aria-current={pathname === item.href ? 'page' : undefined} />}>{item.href === '/settings' ? <Settings /> : <LayoutDashboard />}<span>{item.label}</span></SidebarMenuButton></SidebarMenuItem>)}</SidebarMenu></SidebarGroupContent></SidebarGroup></SidebarContent><SidebarFooter className="border-t p-4 text-sm text-muted-foreground group-data-[collapsible=icon]:hidden">{name}</SidebarFooter><SidebarRail /></Sidebar>;
}

