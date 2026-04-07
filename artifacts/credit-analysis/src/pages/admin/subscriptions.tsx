import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, AlertCircle, Ban, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const API_BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") + "/api";

interface Sub {
  id: number;
  clientName: string;
  email: string;
  plan: string;
  status: string;
  monthlyFee: number;
  startDate: string | null;
  renewalDate: string | null;
  notes: string | null;
  suspended: boolean;
  createdAt: string;
}

const PLAN_COLORS: Record<string, string> = {
  FREE: "secondary",
  PRO: "outline",
  ENTERPRISE: "default",
};

const PLAN_FEES: Record<string, number> = { FREE: 0, PRO: 149, ENTERPRISE: 499 };

const EMPTY_FORM = { clientName: "", email: "", plan: "PRO", monthlyFee: "149", startDate: "", renewalDate: "", notes: "" };

export default function AdminSubscriptions() {
  const { toast } = useToast();
  const [subs, setSubs] = useState<Sub[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Sub | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const r = await fetch(`${API_BASE}/admin/subscriptions`, { credentials: "include" });
    const d = await r.json();
    if (Array.isArray(d)) setSubs(d);
  }

  useEffect(() => { load(); }, []);

  function openNew() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEdit(s: Sub) {
    setEditing(s);
    setForm({ clientName: s.clientName, email: s.email, plan: s.plan, monthlyFee: String(s.monthlyFee), startDate: s.startDate ?? "", renewalDate: s.renewalDate ?? "", notes: s.notes ?? "" });
    setDialogOpen(true);
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const url = editing ? `${API_BASE}/admin/subscriptions/${editing.id}` : `${API_BASE}/admin/subscriptions`;
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ ...form, monthlyFee: parseFloat(form.monthlyFee) || 0 }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed");
      setDialogOpen(false);
      toast({ title: editing ? "Subscription updated" : "Subscription created" });
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteSub(id: number) {
    if (!confirm("Delete this subscription? This cannot be undone.")) return;
    await fetch(`${API_BASE}/admin/subscriptions/${id}`, { method: "DELETE", credentials: "include" });
    toast({ title: "Subscription removed" });
    await load();
  }

  async function toggleSuspend(s: Sub) {
    await fetch(`${API_BASE}/admin/subscriptions/${s.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include",
      body: JSON.stringify({ suspended: !s.suspended, status: s.suspended ? "ACTIVE" : "SUSPENDED" }),
    });
    toast({ title: s.suspended ? "Subscription reactivated" : "Subscription suspended" });
    await load();
  }

  const mrr = subs.filter((s) => !s.suspended && s.status === "ACTIVE").reduce((a, s) => a + s.monthlyFee, 0);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-primary">Subscriptions</h1>
            <p className="text-muted-foreground text-sm mt-1">
              {subs.filter((s) => !s.suspended && s.status === "ACTIVE").length} active clients &mdash; MRR: <span className="font-semibold text-[#C00000]">${mrr.toFixed(2)}</span>
            </p>
          </div>
          <Button onClick={openNew} data-testid="button-new-sub">
            <Plus className="h-4 w-4 mr-2" /> Add Client
          </Button>
        </div>

        {subs.length === 0 ? (
          <Card>
            <CardContent className="pt-8 pb-8 text-center text-muted-foreground text-sm">
              <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-40" />
              No subscriptions yet. Add your first client.
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left">
                    <th className="px-4 py-3 font-medium">Client</th>
                    <th className="px-4 py-3 font-medium">Plan</th>
                    <th className="px-4 py-3 font-medium">MRR</th>
                    <th className="px-4 py-3 font-medium">Renewal</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {subs.map((s) => (
                    <tr key={s.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium">{s.clientName}</p>
                        <p className="text-xs text-muted-foreground">{s.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={PLAN_COLORS[s.plan] as any}>{s.plan}</Badge>
                      </td>
                      <td className="px-4 py-3 font-medium">${s.monthlyFee.toFixed(2)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{s.renewalDate ?? "—"}</td>
                      <td className="px-4 py-3">
                        {s.suspended ? (
                          <Badge variant="destructive">SUSPENDED</Badge>
                        ) : (
                          <Badge variant={s.status === "ACTIVE" ? "default" : "secondary"} className={s.status === "ACTIVE" ? "bg-green-600" : ""}>{s.status}</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 justify-end">
                          <Button size="icon" variant="ghost" onClick={() => openEdit(s)} title="Edit">
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => toggleSuspend(s)} title={s.suspended ? "Reactivate" : "Suspend"}>
                            {s.suspended ? <CheckCircle className="h-3.5 w-3.5 text-green-600" /> : <Ban className="h-3.5 w-3.5 text-[#C00000]" />}
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => deleteSub(s.id)} title="Delete">
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Subscription" : "New Client Subscription"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium mb-1 block">Client Name</label>
                <Input value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} placeholder="Jane Smith" />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">Email</label>
                <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="jane@example.com" type="email" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium mb-1 block">Plan</label>
                <Select value={form.plan} onValueChange={(v) => setForm({ ...form, plan: v, monthlyFee: String(PLAN_FEES[v] ?? 0) })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FREE">FREE — $0/mo</SelectItem>
                    <SelectItem value="PRO">PRO — $149/mo</SelectItem>
                    <SelectItem value="ENTERPRISE">ENTERPRISE — $499/mo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">Monthly Fee ($)</label>
                <Input value={form.monthlyFee} onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })} type="number" min="0" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium mb-1 block">Start Date</label>
                <Input value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} type="date" />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">Renewal Date</label>
                <Input value={form.renewalDate} onChange={(e) => setForm({ ...form, renewalDate: e.target.value })} type="date" />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block">Notes</label>
              <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes" />
            </div>
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving || !form.clientName || !form.email}>{saving ? "Saving…" : editing ? "Update" : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
