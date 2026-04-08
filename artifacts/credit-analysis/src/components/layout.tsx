import { Link, useLocation } from "wouter";
import { LayoutDashboard, Upload, Users, FileText, LogOut, Settings, Shield } from "lucide-react";
import { useClerk, useUser } from "@clerk/react";
import { Button } from "./ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarProvider,
  SidebarTrigger,
} from "./ui/sidebar";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { signOut } = useClerk();
  const { user } = useUser();

  const navigation = [
    { name: "Dashboard", href: "/", icon: LayoutDashboard },
    { name: "Upload Report", href: "/upload", icon: Upload },
    { name: "Accounts", href: "/accounts", icon: Users },
    { name: "Documents", href: "/documents", icon: FileText },
    { name: "Detention Response", href: "/detention", icon: Shield },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <Sidebar>
          <SidebarHeader className="p-4">
            <h2 className="text-xl font-bold text-sidebar-foreground">Credit Sentinel</h2>
            <p className="text-xs text-sidebar-foreground/70">Legal Operations</p>
          </SidebarHeader>

          <SidebarContent>
            <SidebarMenu>
              {navigation.map((item) => {
                const isActive =
                  location === item.href ||
                  (location.startsWith(item.href) && item.href !== "/");
                return (
                  <SidebarMenuItem key={item.name}>
                    <SidebarMenuButton asChild isActive={isActive} tooltip={item.name}>
                      <Link href={item.href} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        <span>{item.name}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="p-4 border-t border-sidebar-border">
            {user && (
              <div className="mb-3">
                <p className="text-xs font-medium text-sidebar-foreground truncate">
                  {user.fullName || user.username || "Agent"}
                </p>
                <p className="text-xs text-sidebar-foreground/60 truncate">
                  {user.primaryEmailAddress?.emailAddress}
                </p>
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-2 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
              onClick={() => signOut({ redirectUrl: "/home" })}
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </SidebarFooter>
        </Sidebar>

        <main className="flex-1 flex flex-col min-w-0">
          <header className="h-14 flex items-center gap-4 border-b bg-card px-6 lg:hidden">
            <SidebarTrigger />
            <h1 className="font-semibold">Credit Sentinel</h1>
          </header>
          <div className="flex-1 p-6 overflow-auto">{children}</div>
        </main>
      </div>
    </SidebarProvider>
  );
}
