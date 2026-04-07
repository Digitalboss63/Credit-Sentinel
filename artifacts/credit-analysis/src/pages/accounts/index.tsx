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
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Eye } from "lucide-react";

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

export default function AccountsList() {
  const { data: accounts, isLoading } = useListAccounts();
  const createAccount = useCreateAccount();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const form = useForm<z.infer<typeof createAccountSchema>>({
    resolver: zodResolver(createAccountSchema),
    defaultValues: {
      creditorName: "",
      accountNumber: "",
      balance: 0,
      debtType: "CREDIT_CARD",
      secured: false,
      currentHolder: "",
      arbitrationClause: false,
      solStatus: "ACTIVE",
      bureaus: "EXPERIAN",
      priority: "HIGH",
      status: "OPEN",
      tilaViolation: false,
      fcraViolation: false,
      fdcpaViolation: false,
    },
  });

  const getPriorityBadge = (priority: string) => {
    switch(priority) {
      case 'IMMEDIATE': return <Badge variant="destructive">IMMEDIATE</Badge>;
      case 'URGENT': return <Badge className="bg-amber-500 hover:bg-amber-600">URGENT</Badge>;
      case 'HIGH': return <Badge className="bg-green-600 hover:bg-green-700">HIGH</Badge>;
      case 'PROTECT': return <Badge className="bg-blue-600 hover:bg-blue-700">PROTECT</Badge>;
      case 'MONITOR': return <Badge className="bg-purple-600 hover:bg-purple-700">MONITOR</Badge>;
      default: return <Badge variant="outline">{priority}</Badge>;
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

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">Account Registry</h1>
          <p className="text-muted-foreground mt-1">Master list of all extracted tradelines and disputed accounts.</p>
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
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 grid grid-cols-2 gap-4">
                <div className="col-span-2 grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="creditorName" render={({ field }) => (
                    <FormItem><FormLabel>Creditor Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                  <FormField control={form.control} name="accountNumber" render={({ field }) => (
                    <FormItem><FormLabel>Account Number</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="balance" render={({ field }) => (
                  <FormItem><FormLabel>Balance</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage/></FormItem>
                )} />
                <FormField control={form.control} name="currentHolder" render={({ field }) => (
                  <FormItem><FormLabel>Current Holder</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage/></FormItem>
                )} />
                <FormField control={form.control} name="priority" render={({ field }) => (
                  <FormItem><FormLabel>Priority</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select priority" /></SelectTrigger></FormControl>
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
                <div className="col-span-2 flex justify-end mt-4">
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

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead>Creditor</TableHead>
                <TableHead>Account #</TableHead>
                <TableHead>Balance</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Violations</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({length: 5}).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-16 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : accounts?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No accounts found. Upload a credit report or create one manually.
                  </TableCell>
                </TableRow>
              ) : (
                accounts?.map((account) => (
                  <TableRow key={account.id} className="hover:bg-slate-50/50">
                    <TableCell className="font-medium text-primary">{account.creditorName}</TableCell>
                    <TableCell className="text-muted-foreground font-mono text-xs">{account.accountNumber}</TableCell>
                    <TableCell>${account.balance?.toLocaleString() || '0'}</TableCell>
                    <TableCell>{account.debtType}</TableCell>
                    <TableCell>{getPriorityBadge(account.priority)}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {account.fcraViolation && <Badge variant="outline" className="text-xs border-red-200 text-red-700 bg-red-50">FCRA</Badge>}
                        {account.fdcpaViolation && <Badge variant="outline" className="text-xs border-orange-200 text-orange-700 bg-orange-50">FDCPA</Badge>}
                        {account.tilaViolation && <Badge variant="outline" className="text-xs border-blue-200 text-blue-700 bg-blue-50">TILA</Badge>}
                        {!account.fcraViolation && !account.fdcpaViolation && !account.tilaViolation && <span className="text-muted-foreground text-sm">None</span>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/accounts/${account.id}`} className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-8 px-3" data-testid={`link-view-account-${account.id}`}>
                        <Eye className="h-4 w-4 mr-2" />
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
    </div>
  );
}
