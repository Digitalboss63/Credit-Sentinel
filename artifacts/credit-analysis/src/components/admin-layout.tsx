import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, Users, Activity, LogOut, ShieldCheck, ArrowLeft } from "lucide-react";
import { Button } from "./ui/button";

const API_BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") + "/api";

const nav = [
  { name: "Overview", href: "/admin", icon: LayoutDashboard },
  { name: "Subscriptions", href: "/admin/subscriptions", icon: Users },
  { name: "Activity Log", href: "/admin/activity", icon: Activity },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const [location, navigate] = useLocation();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE}/admin/me`, { credentials: "include" })
      .then((r) => { if (!r.ok) navigate("/admin/login"); })
      .catch(() => navigate("/admin/login"))
      .finally(() => setChecking(false));
  }, []);

  async function logout() {
    await fetch(`${API_BASE}/admin/logout`, { method: "POST", credentials: "include" });
    navigate("/admin/login");
  }

  if (checking) return <div className="min-h-screen flex items-center justify-center"><div className="animate-pulse text-muted-foreground text-sm">Verifying access…</div></div>;

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="w-56 bg-[#1F3864] text-white flex flex-col">
        <div className="p-4 border-b border-white/10">
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck className="h-5 w-5 text-red-400" />
            <span className="font-bold text-sm">Admin Back Office</span>
          </div>
          <p className="text-xs text-white/50">Credit Sentinel</p>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {nav.map((item) => {
            const active = location === item.href || (item.href !== "/admin" && location.startsWith(item.href));
            return (
              <Link key={item.name} href={item.href}>
                <a className={[
                  "flex items-center gap-2 px-3 py-2 rounded text-sm transition-colors",
                  active ? "bg-white/20 text-white font-medium" : "text-white/70 hover:bg-white/10 hover:text-white",
                ].join(" ")}>
                  <item.icon className="h-4 w-4" />
                  {item.name}
                </a>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1">
          <Link href="/">
            <a className="flex items-center gap-2 px-3 py-2 rounded text-sm text-white/70 hover:bg-white/10 hover:text-white transition-colors">
              <ArrowLeft className="h-4 w-4" />
              Back to App
            </a>
          </Link>
          <Button variant="ghost" size="sm" onClick={logout} className="w-full justify-start text-white/70 hover:text-white hover:bg-white/10">
            <LogOut className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </aside>

      <main className="flex-1 p-8 overflow-auto">{children}</main>
    </div>
  );
}
