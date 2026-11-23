import type { ReactNode } from "react";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { ThemeToggle } from "@/components/dashboard/theme-toggle";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage } from "@/components/ui/breadcrumb";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

type Role = "TEACHER" | "STUDENT";

export function DashboardShell({ role, name, email, children }: { role: Role; name: string; email: string; children: ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar role={role} name={name} />
      <SidebarInset className="min-w-0 bg-muted/20">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b bg-background/90 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3"><SidebarTrigger className="-ml-1" /><Separator orientation="vertical" className="h-5" /><Breadcrumb><BreadcrumbList><BreadcrumbItem><BreadcrumbPage>Главная</BreadcrumbPage></BreadcrumbItem></BreadcrumbList></Breadcrumb></div>
          <div className="flex items-center gap-1"><ThemeToggle /><DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg p-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"><Avatar><AvatarFallback>{name.slice(0, 1).toUpperCase()}</AvatarFallback></Avatar><span className="hidden max-w-36 truncate text-sm font-medium sm:inline">{name}</span></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60"><DropdownMenuLabel className="font-normal"><p className="truncate text-sm font-medium">{name}</p><p className="truncate text-xs text-muted-foreground">{email}</p></DropdownMenuLabel><DropdownMenuSeparator /><DropdownMenuItem render={<span className="cursor-default" />}>Тема меняется кнопкой вверху</DropdownMenuItem><DropdownMenuSeparator /><SignOutButton variant="menu" /></DropdownMenuContent>
          </DropdownMenu></div>
        </header>
        <div className="flex flex-1 flex-col px-4 py-8 sm:px-6 lg:px-10">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
