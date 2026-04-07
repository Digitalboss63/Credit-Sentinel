import { useGetAccountsSummary, useListAccounts } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetAccountsSummary();
  const { data: accounts, isLoading: isLoadingAccounts } = useListAccounts();

  const priorityAccounts = accounts?.filter(a => ['IMMEDIATE', 'URGENT'].includes(a.priority)) || [];

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">Command Center</h1>
          <p className="text-muted-foreground mt-1">Overview of all active credit dispute cases.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Accounts</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? <Skeleton className="h-8 w-20" /> : (
              <div className="text-2xl font-bold">{summary?.totalAccounts || 0}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Balance</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? <Skeleton className="h-8 w-28" /> : (
              <div className="text-2xl font-bold">${summary?.totalBalance?.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) || '0.00'}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Immediate Action</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : (
              <div className="text-2xl font-bold text-destructive">{summary?.immediateCount || 0}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Violations Identified</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : (
              <div className="text-2xl font-bold text-secondary">
                {((summary?.fcraViolationCount || 0) + (summary?.fdcpaViolationCount || 0) + (summary?.tilaViolationCount || 0))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>High Priority Accounts</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoadingAccounts ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : priorityAccounts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No high priority accounts need immediate action.
            </div>
          ) : (
            <div className="divide-y">
              {priorityAccounts.map(account => (
                <div key={account.id} className="py-4 flex justify-between items-center">
                  <div>
                    <p className="font-semibold">{account.creditorName}</p>
                    <p className="text-sm text-muted-foreground">Acc: {account.accountNumber} • Bal: ${account.balance?.toLocaleString() || '0'}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <Badge variant={account.priority === 'IMMEDIATE' ? 'destructive' : 'default'}>
                      {account.priority}
                    </Badge>
                    <Link href={`/accounts/${account.id}`} className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2">
                      Review
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <footer className="mt-12 text-center text-sm text-muted-foreground pb-8">
        Without Prejudice — UCC 1-308
      </footer>
    </div>
  );
}
