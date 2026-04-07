import { useState } from "react";
import { Link } from "wouter";
import { useListAccounts, useCreateAccount, getListAccountsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Eye, AlertTriangle, Shield, Building2 } from "lucide-react";

const API_BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") + "/api";

const createAccountSchema = z.object({
  creditorName: z.string().min(1, "Required"),
  accountNumber: z.string().min(1, "Required"),
  balance: z.coerce.number().optional(),
  debtType: z.string().min(1, "Required"),
  secured: z.boolean().default(false),
  currentHolder: z.string().min(1, "Required"),
  arbitrationClause: z.boolean().default(false),
  solStatus: z.string().min(1, "Required"),
  bureaus: z.string().min(1, "Required"),
  priority: z.string().min(1, "Required"),
  status: z.string().min(1, "Required"),
  tilaViolation: z.boolean().default(false),
  fcraViolation: z.boolean().default(false),
  fdcpaViolation: z.boolean().default(false),
});

const BUREAUS = [
  {
    code: "EXP",
    label: "Experian",
    address: "Experian, P.O. Box 4500, Allen, TX 75013",
    dispute: "disputes@experian.com | (888) 397-3742",
    color: "bg-blue-600",
  },
  {
    code: "TU",
    label: "TransUnion",
    address: "TransUnion Consumer Solutions, P.O. Box 2000, Chester, PA 19016",
    dispute: "transunion.com/credit-disputes | (800) 916-8800",
    color: "bg-purple-700",
  },
  {
    code: "EFX",
    label: "Equifax",
    address: "Equifax Information Services LLC, P.O. Box 740256, Atlanta, GA 30374",
    dispute: "equifax.com/personal/credit-report-services | (866) 349-5191",
    color: "bg-red-700",
  },
];

export default function AccountsList() {
  const { data: accounts, isLoading } = useListAccounts();
  const createAccount = useCreateAccount();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("all");

  const form = useForm<z.infer<typeof createAccountSchema>>({
    resolver: zodResolver(createAccountSchema),
    defaultValues: {
      creditorName: "",
      accountNumber: "",
      balance: 0,
      debtType: "Credit Card",
      secured: false,
      currentHolder: "",
      arbitrationClause: false,
      solStatus: "Active",
      bureaus: "EXP",
      priority: "HIGH",
      status: "Collection",
      tilaViolation: false,
      fcraViolation: false,
      fdcpaViolation: false,
    },
  });

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "IMMEDIATE": return <Badge variant="destructive" className="text-xs">IMMEDIATE</Badge>;
      case "URGENT":    return <Badge className="bg-amber-500 hover:bg-amber-600 text-xs">URGENT</Badge>;
      case "HIGH":      return <Badge className="bg-green-600 hover:bg-green-700 text-xs">HIGH</Badge>;
      case "PROTECT":   return <Badge className="bg-blue-600 hover:bg-blue-700 text-xs">PROTECT</Badge>;
      case "MONITOR":   return <Badge className="bg-purple-600 hover:bg-purple-700 text-xs">MONITOR</Badge>;
      default:          return <Badge variant="outline" className="text-xs">{priority}</Badge>;
    }
  };

  const getBureauBadge = (bureau: string) => {
    switch (bureau) {
      case "EXP": return <Badge className="bg-blue-600 hover:bg-blue-600 text-xs font-mono">EXP</Badge>;
      case "TU":  return <Badge className="bg-purple-700 hover:bg-purple-700 text-xs font-mono">TU</Badge>;
      case "EFX": return <Badge className="bg-red-700 hover:bg-red-700 text-xs font-mono">EFX</Badge>;
      default:    return <Badge variant="outline" className="text-xs font-mono">{bureau}</Badge>;
    }
  };

  function onSubmit(values: z.infer<typeof createAccountSchema>) {
    createAccount.mutate({ data: values }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAccountsQueryKey() });
        setOpen(false);
        form.reset();
        toast({ title: "Account created successfully" });
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.error || "Failed to create account" });
      }
    });
  }

  const filtered = (accounts ?? []).filter((a) => {
    if (activeTab === "all") return true;
    return (a.bureaus ?? "").toUpperCase() === activeTab.toUpperCase();
  });

  const counts = {
    all: (accounts ?? []).length,
    EXP: (accounts ?? []).filter(a => a.bureaus === "EXP").length,
    TU:  (accounts ?? []).filter(a => a.bureaus === "TU").length,
    EFX: (accounts ?? []).filter(a => a.bureaus === "EFX").length,
  };

  // Cross-bureau view: group by normalized creditor name
  const crossBureau = (() => {
    const map = new Map<string, { EXP: any | null; TU: any | null; EFX: any | null }>();
    for (const a of accounts ?? []) {
      // Normalize name: take first two words
      const key = a.creditorName.split(/[\s\/\-]/g).slice(0, 2).join(" ").toUpperCase();
      if (!map.has(key)) map.set(key, { EXP: null, TU: null, EFX: null });
      const entry = map.get(key)!;
      const b = (a.bureaus ?? "").toUpperCase() as "EXP" | "TU" | "EFX";
      if (b === "EXP" || b === "TU" || b === "EFX") {
        // Keep highest priority entry if multiple
        if (!entry[b] || (a.balance ?? 0) > (entry[b]?.balance ?? 0)) entry[b] = a;
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => {
        const pOrder = ["IMMEDIATE","URGENT","HIGH","PROTECT","MONITOR"];
        const pA = pOrder.indexOf(
          (a[1].EXP ?? a[1].TU ?? a[1].EFX)?.priority ?? "MONITOR"
        );
        const pB = pOrder.indexOf(
          (b[1].EXP ?? b[1].TU ?? b[1].EFX)?.priority ?? "MONITOR"
        );
        return pA - pB;
      });
  })();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">Account Registry</h1>
          <p className="text-muted-foreground mt-1">
            {counts.all} tradelines — EXP: {counts.EXP} · TU: {counts.TU} · EFX: {counts.EFX}
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-new-account">
              <Plus className="mr-2 h-4 w-4" />
              New Account
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Manually Add Account</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="creditorName" render={({ field }) => (
                  <FormItem><FormLabel>Creditor Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage/></FormItem>
                )} />
                <FormField control={form.control} name="accountNumber" render={({ field }) => (
                  <FormItem><FormLabel>Account Number</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage/></FormItem>
                )} />
                <FormField control={form.control} name="balance" render={({ field }) => (
                  <FormItem><FormLabel>Balance</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage/></FormItem>
                )} />
                <FormField control={form.control} name="bureaus" render={({ field }) => (
                  <FormItem><FormLabel>Bureau</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="EXP">Experian</SelectItem>
                        <SelectItem value="TU">TransUnion</SelectItem>
                        <SelectItem value="EFX">Equifax</SelectItem>
                      </SelectContent>
                    </Select>
                  <FormMessage/></FormItem>
                )} />
                <FormField control={form.control} name="priority" render={({ field }) => (
                  <FormItem><FormLabel>Priority</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="IMMEDIATE">Immediate</SelectItem>
                        <SelectItem value="URGENT">Urgent</SelectItem>
                        <SelectItem value="HIGH">High</SelectItem>
                        <SelectItem value="PROTECT">Protect</SelectItem>
                        <SelectItem value="MONITOR">Monitor</SelectItem>
                      </SelectContent>
                    </Select>
                  <FormMessage/></FormItem>
                )} />
                <FormField control={form.control} name="currentHolder" render={({ field }) => (
                  <FormItem><FormLabel>Current Holder</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage/></FormItem>
                )} />
                <div className="col-span-2 flex justify-end mt-2">
                  <Button type="submit" disabled={createAccount.isPending}>
                    {createAccount.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Create Account
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Reporting Agency Targets */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Building2 className="h-4 w-4 text-primary" />
          <span className="font-semibold text-sm text-primary uppercase tracking-wide">Reporting Agency Dispute Targets</span>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {BUREAUS.map((b) => (
            <Card key={b.code} className="border border-slate-200">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Badge className={`${b.color} text-white text-xs font-mono`}>{b.code}</Badge>
                  <span className="font-semibold text-sm">{b.label}</span>
                </div>
                <p className="text-xs text-muted-foreground mb-1">{b.address}</p>
                <p className="text-xs text-muted-foreground mb-3">{b.dispute}</p>
                <div className="text-xs font-medium text-[#1F3864] bg-[#E8F0FE] rounded p-2">
                  {counts[b.code as keyof typeof counts]} tradelines reported
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-slate-100">
          <TabsTrigger value="all">All Accounts ({counts.all})</TabsTrigger>
          <TabsTrigger value="EXP">Experian ({counts.EXP})</TabsTrigger>
          <TabsTrigger value="TU">TransUnion ({counts.TU})</TabsTrigger>
          <TabsTrigger value="EFX">Equifax ({counts.EFX})</TabsTrigger>
          <TabsTrigger value="cross">Cross-Bureau View</TabsTrigger>
        </TabsList>

        {/* Per-Bureau Account Table */}
        {["all", "EXP", "TU", "EFX"].map((tab) => (
          <TabsContent key={tab} value={tab}>
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-[#1F3864]">
                    <TableRow>
                      <TableHead className="text-white text-xs">Bureau</TableHead>
                      <TableHead className="text-white text-xs">Creditor</TableHead>
                      <TableHead className="text-white text-xs">Acct #</TableHead>
                      <TableHead className="text-white text-xs">Balance</TableHead>
                      <TableHead className="text-white text-xs">Status</TableHead>
                      <TableHead className="text-white text-xs">Priority</TableHead>
                      <TableHead className="text-white text-xs">Violations</TableHead>
                      <TableHead className="text-white text-xs text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                          {Array.from({ length: 8 }).map((_, j) => (
                            <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : filtered.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                          No accounts found for this bureau.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filtered
                        .sort((a, b) => {
                          const order = ["IMMEDIATE","URGENT","HIGH","PROTECT","MONITOR"];
                          return order.indexOf(a.priority ?? "MONITOR") - order.indexOf(b.priority ?? "MONITOR");
                        })
                        .map((account) => (
                          <TableRow
                            key={account.id}
                            className={`hover:bg-slate-50/50 ${
                              account.priority === "IMMEDIATE" ? "border-l-2 border-red-500" :
                              account.priority === "URGENT"    ? "border-l-2 border-amber-500" :
                              account.priority === "PROTECT"   ? "border-l-2 border-blue-500" : ""
                            }`}
                          >
                            <TableCell>{getBureauBadge(account.bureaus ?? "")}</TableCell>
                            <TableCell className="font-medium text-primary text-sm">{account.creditorName}</TableCell>
                            <TableCell className="text-muted-foreground font-mono text-xs">{account.accountNumber || "—"}</TableCell>
                            <TableCell className="font-mono text-sm">
                              {account.balance != null ? `$${Number(account.balance).toLocaleString()}` : "—"}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">{account.status || "—"}</TableCell>
                            <TableCell>{getPriorityBadge(account.priority ?? "")}</TableCell>
                            <TableCell>
                              <div className="flex gap-1 flex-wrap">
                                {account.fcraViolation  && <Badge variant="outline" className="text-xs border-red-200 text-red-700 bg-red-50">FCRA</Badge>}
                                {account.fdcpaViolation && <Badge variant="outline" className="text-xs border-orange-200 text-orange-700 bg-orange-50">FDCPA</Badge>}
                                {account.tilaViolation  && <Badge variant="outline" className="text-xs border-blue-200 text-blue-700 bg-blue-50">TILA</Badge>}
                                {!account.fcraViolation && !account.fdcpaViolation && !account.tilaViolation && (
                                  <span className="text-muted-foreground text-xs">None</span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <Link
                                href={`/accounts/${account.id}`}
                                className="inline-flex items-center justify-center rounded-md text-xs font-medium border border-input bg-background hover:bg-accent hover:text-accent-foreground h-7 px-2"
                                data-testid={`link-view-account-${account.id}`}
                              >
                                <Eye className="h-3 w-3 mr-1" />
                                View
                              </Link>
                            </TableCell>
                          </TableRow>
                        ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        ))}

        {/* Cross-Bureau View */}
        <TabsContent value="cross">
          <Card>
            <CardHeader className="bg-[#1F3864] rounded-t-lg py-3 px-4">
              <CardTitle className="text-white text-sm font-semibold">Cross-Bureau Comparison — Discrepancies highlighted in red</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-slate-100">
                  <TableRow>
                    <TableHead className="text-xs font-bold text-[#1F3864]">Creditor</TableHead>
                    <TableHead className="text-xs font-bold text-blue-700">EXP Balance</TableHead>
                    <TableHead className="text-xs font-bold text-purple-700">TU Balance</TableHead>
                    <TableHead className="text-xs font-bold text-red-700">EFX Balance</TableHead>
                    <TableHead className="text-xs font-bold text-[#1F3864]">Priority</TableHead>
                    <TableHead className="text-xs font-bold text-[#1F3864]">Flag</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 8 }).map((_, i) => (
                      <TableRow key={i}>
                        {Array.from({ length: 6 }).map((_, j) => (
                          <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : (
                    crossBureau.map(([name, entry]) => {
                      const expBal = entry.EXP?.balance != null ? `$${Number(entry.EXP.balance).toLocaleString()}` : "—";
                      const tuBal  = entry.TU?.balance  != null ? `$${Number(entry.TU.balance).toLocaleString()}`  : "—";
                      const efxBal = entry.EFX?.balance != null ? `$${Number(entry.EFX.balance).toLocaleString()}` : "—";
                      const balSet = new Set([expBal, tuBal, efxBal].filter(v => v !== "—"));
                      const hasDiscrepancy = balSet.size > 1;
                      const bureausPresent = [
                        entry.EXP ? "EXP" : null,
                        entry.TU  ? "TU"  : null,
                        entry.EFX ? "EFX" : null,
                      ].filter(Boolean);
                      const missingBureau = bureausPresent.length < 3;
                      const representative = entry.EXP ?? entry.TU ?? entry.EFX;
                      const flag = hasDiscrepancy
                        ? "BALANCE DISCREPANCY"
                        : bureausPresent.length === 1
                        ? `${bureausPresent[0]} ONLY`
                        : bureausPresent.length === 2
                        ? `NOT ON ${["EXP","TU","EFX"].find(b => !bureausPresent.includes(b))}`
                        : "All 3 bureaus";

                      return (
                        <TableRow
                          key={name}
                          className={`${hasDiscrepancy ? "bg-red-50 border-l-2 border-red-500" : missingBureau ? "bg-amber-50" : ""}`}
                        >
                          <TableCell className="text-sm font-medium text-primary">{name}</TableCell>
                          <TableCell className="font-mono text-sm text-blue-700">{expBal}</TableCell>
                          <TableCell className="font-mono text-sm text-purple-700">{tuBal}</TableCell>
                          <TableCell className="font-mono text-sm text-red-700">{efxBal}</TableCell>
                          <TableCell>{getPriorityBadge(representative?.priority ?? "MONITOR")}</TableCell>
                          <TableCell>
                            <span className={`text-xs font-semibold ${
                              hasDiscrepancy ? "text-red-700" :
                              bureausPresent.length === 1 ? "text-amber-700" :
                              bureausPresent.length === 2 ? "text-amber-600" :
                              "text-green-700"
                            }`}>
                              {flag}
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Discrepancy legend */}
          <div className="flex gap-6 mt-3 text-xs text-muted-foreground px-1">
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-red-50 border-l-2 border-red-500 rounded" /> Balance discrepancy between bureaus</div>
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-amber-50 rounded border border-amber-300" /> Account missing from one or more bureaus</div>
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-white rounded border border-green-300" /> Consistent across all 3 bureaus</div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Data Broker Notice */}
      <Card className="border-amber-300 bg-amber-50">
        <CardContent className="p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-amber-900 text-sm">Data Broker Targets — Pending Additional Context</div>
            <div className="text-xs text-amber-800 mt-1">
              Data brokers (LexisNexis, Acxiom, CoreLogic, Innovis, ChexSystems) compile and disseminate personal information without explicit consumer consent. These entities are subject to FCRA § 1681b permissible purpose challenges and state privacy law opt-out demands. Provide additional context to build targeted dispute letters for each data broker.
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
