import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, Users, FileText, AlertCircle, Activity } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const API_BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") + "/api";

interface Stats {
  accounts: number;
  documents: number;
  totalSubscriptions: number;
  activeSubscriptions: number;
  mrr: number;
  recentActivity: {
    id: number;
    action: string;
    entityType: string | null;
    createdAt: string;
  }[];
}

function StatCard({ title, value, sub, icon: Icon, accent }: { title: string; value: string | number; sub?: string; icon: any; accent?: boolean }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className={["text-3xl font-bold mt-1", accent ? "text-[#C00000]" : "text-primary"].join(" ")}>{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
          </div>
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
            <Icon className="h-5 w-5 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function actionLabel(action: string) {
  const map: Record<string, string> = {
    ADMIN_LOGIN: "Admin login",
    ADMIN_LOGOUT: "Admin logout",
    ADMIN_LOGIN_FAILED: "Failed login attempt",
    SUBSCRIPTION_CREATED: "Subscription created",
    SUBSCRIPTION_UPDATED: "Subscription updated",
    SUBSCRIPTION_DELETED: "Subscription deleted",
  };
  return map[action] ?? action;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${API_BASE}/admin/stats`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { if (d.error) setError(d.error); else setStats(d); })
      .catch(() => setError("Failed to load stats"));
  }, []);

  return (
    <AdminLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-primary">Command Overview</h1>
          <p className="text-muted-foreground text-sm mt-1">Revenue, usage, and system activity at a glance.</p>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-destructive text-sm">
            <AlertCircle className="h-4 w-4" /> {error}
          </div>
        )}

        {stats && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="Monthly Recurring Revenue" value={`$${stats.mrr.toFixed(2)}`} icon={DollarSign} accent />
              <StatCard title="Active Subscribers" value={stats.activeSubscriptions} sub={`${stats.totalSubscriptions} total`} icon={Users} />
              <StatCard title="Total Accounts" value={stats.accounts} sub="tradelines tracked" icon={AlertCircle} />
              <StatCard title="Documents Generated" value={stats.documents} icon={FileText} />
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />
                  Recent Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                {stats.recentActivity.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No activity yet.</p>
                ) : (
                  <div className="divide-y">
                    {stats.recentActivity.map((log) => (
                      <div key={log.id} className="flex items-center justify-between py-2">
                        <div className="flex items-center gap-3">
                          <Badge
                            variant={log.action.includes("FAILED") ? "destructive" : "outline"}
                            className="text-xs"
                          >
                            {log.action.includes("FAILED") ? "ALERT" : log.entityType ?? "SYS"}
                          </Badge>
                          <span className="text-sm">{actionLabel(log.action)}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
