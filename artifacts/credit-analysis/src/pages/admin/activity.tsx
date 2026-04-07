import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Activity } from "lucide-react";

const API_BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") + "/api";

interface Log {
  id: number;
  action: string;
  entityType: string | null;
  entityId: number | null;
  metadata: string | null;
  ipAddress: string | null;
  createdAt: string;
}

const ACTION_LABELS: Record<string, string> = {
  ADMIN_LOGIN: "Admin login",
  ADMIN_LOGOUT: "Admin logout",
  ADMIN_LOGIN_FAILED: "Failed login attempt",
  SUBSCRIPTION_CREATED: "Subscription created",
  SUBSCRIPTION_UPDATED: "Subscription updated",
  SUBSCRIPTION_DELETED: "Subscription deleted",
};

function badgeVariant(action: string) {
  if (action.includes("FAILED") || action.includes("DELETE")) return "destructive";
  if (action.includes("LOGIN")) return "secondary";
  if (action.includes("CREATED")) return "default";
  return "outline";
}

export default function AdminActivity() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch(`${API_BASE}/admin/activity?limit=100`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d)) setLogs(d); });
  }, []);

  const filtered = search
    ? logs.filter((l) => l.action.toLowerCase().includes(search.toLowerCase()) || (ACTION_LABELS[l.action] ?? "").toLowerCase().includes(search.toLowerCase()))
    : logs;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-primary">Activity Log</h1>
            <p className="text-muted-foreground text-sm mt-1">All system and admin events, newest first.</p>
          </div>
          <Input
            placeholder="Filter events…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-xs"
          />
        </div>

        <Card>
          <CardContent className="p-0">
            {filtered.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                <Activity className="h-8 w-8 mx-auto mb-2 opacity-30" />
                No events recorded yet.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left">
                    <th className="px-4 py-3 font-medium">Event</th>
                    <th className="px-4 py-3 font-medium">Entity</th>
                    <th className="px-4 py-3 font-medium">IP</th>
                    <th className="px-4 py-3 font-medium">Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((log) => (
                    <tr key={log.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-2">
                          <Badge variant={badgeVariant(log.action) as any} className="text-xs shrink-0">
                            {log.action.includes("FAILED") ? "ALERT" : log.entityType ?? "SYS"}
                          </Badge>
                          <span>{ACTION_LABELS[log.action] ?? log.action}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2 text-muted-foreground">
                        {log.entityId ? `#${log.entityId}` : "—"}
                      </td>
                      <td className="px-4 py-2 text-muted-foreground text-xs font-mono">{log.ipAddress ?? "—"}</td>
                      <td className="px-4 py-2 text-muted-foreground text-xs">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
