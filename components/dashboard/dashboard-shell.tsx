import Link from 'next/link';
import type { ReactNode } from 'react';
import { AppSidebar } from '@/components/dashboard/app-sidebar';
import { ThemeToggle } from '@/components/dashboard/theme-toggle';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
type Role = 'TEACHER' | 'STUDENT';
export function DashboardShell({ role, name, email, children }: { role: Role; name: string; email: string; children: ReactNode }) {
 return <SidebarProvider><AppSidebar role={role} name={name} /><SidebarInset className="min-w-0 bg-background"><header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-card px-4 sm:px-8"><div className="flex items-center gap-3"><SidebarTrigger aria-label="Открыть навигацию" /><span className="text-sm font-medium text-muted-foreground">{role === 'TEACHER' ? 'Преподаватель' : 'Ученик'}</span></div><div className="flex items-center gap-2"><ThemeToggle /><DropdownMenu><DropdownMenuTrigger aria-label="Меню аккаунта" className="flex items-center gap-2 rounded-md p-1.5 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"><Avatar><AvatarFallback>{name.slice(0,1).toUpperCase()}</AvatarFallback></Avatar><span className="hidden text-sm font-medium sm:inline">{name}</span></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-56"><DropdownMenuGroup><DropdownMenuLabel><span className="block truncate">{name}</span><span className="block truncate text-xs font-normal text-muted-foreground">{email}</span></DropdownMenuLabel></DropdownMenuGroup><DropdownMenuSeparator /><Link className="block rounded px-2 py-2 text-sm hover:bg-accent" href="/settings">Настройки аккаунта</Link><DropdownMenuSeparator /><SignOutButton variant="menu" /></DropdownMenuContent></DropdownMenu></div></header><div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-8">{children}</div></SidebarInset></SidebarProvider>;
}
