import { useParams, Link } from "wouter";
import { 
  useGetAccount, 
  useGetAccountViolations, 
  useGetAccountProcessSteps, 
  useCompleteProcessStep, 
  useGenerateDocument,
  getGetAccountProcessStepsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, FileText, CheckCircle2, ChevronLeft, Loader2, ArrowRight } from "lucide-react";
import { useState } from "react";

export default function AccountDetail() {
  const { id } = useParams();
  const accountId = Number(id);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [docType, setDocType] = useState<string>("");
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: account, isLoading: isLoadingAccount } = useGetAccount(accountId);
  const { data: violations, isLoading: isLoadingViolations } = useGetAccountViolations(accountId);
  const { data: steps, isLoading: isLoadingSteps } = useGetAccountProcessSteps(accountId);
  
  const completeStep = useCompleteProcessStep();
  const generateDoc = useGenerateDocument();

  const handleCompleteStep = (stepId: number) => {
    completeStep.mutate({ id: accountId, stepId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAccountProcessStepsQueryKey(accountId) });
        toast({ title: "Step marked complete" });
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.error || "Failed to complete step" });
      }
    });
  };

  const handleGenerateDoc = () => {
    if (!docType) {
      toast({ variant: "destructive", title: "Error", description: "Please select a document type" });
      return;
    }
    generateDoc.mutate({ data: { accountId, documentType: docType } }, {
      onSuccess: () => {
        setDialogOpen(false);
        toast({ title: "Document generated", description: "Document has been added to the library." });
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.error || "Failed to generate document" });
      }
    });
  };

  if (isLoadingAccount) return <div className="space-y-4"><Skeleton className="h-10 w-1/4" /><Skeleton className="h-64 w-full" /></div>;
  if (!account) return <div>Account not found</div>;

  const groupedSteps = steps?.reduce((acc, step) => {
    if (!acc[step.phaseName]) acc[step.phaseName] = [];
    acc[step.phaseName].push(step);
    return acc;
  }, {} as Record<string, typeof steps>);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-4">
        <Link href="/accounts" className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 hover:bg-accent hover:text-accent-foreground h-9 w-9 border">
          <ChevronLeft className="h-4 w-4" />
        </Link>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight text-primary">{account.creditorName}</h1>
            <Badge variant={account.priority === 'IMMEDIATE' ? 'destructive' : 'default'}>{account.priority}</Badge>
          </div>
          <p className="text-muted-foreground mt-1">Account #{account.accountNumber} • Balance: ${account.balance?.toLocaleString() || '0'}</p>
        </div>
        <div className="ml-auto flex gap-2">
          <Link href={`/questionnaire/${account.id}`} className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2" data-testid="link-questionnaire">
            <CheckCircle2 className="h-4 w-4 mr-2" />
            Questionnaire
          </Link>
          
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-generate-doc">
                <FileText className="h-4 w-4 mr-2" />
                Generate Document
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Generate Legal Document</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <Select onValueChange={setDocType} value={docType}>
                  <SelectTrigger data-testid="select-doc-type">
                    <SelectValue placeholder="Select Document Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FDCPA Validation Demand">FDCPA Validation Demand</SelectItem>
                    <SelectItem value="FCRA Bureau Dispute">FCRA Bureau Dispute</SelectItem>
                    <SelectItem value="TILA Rescission Notice">TILA Rescission Notice</SelectItem>
                    <SelectItem value="Arbitration Demand">Arbitration Demand</SelectItem>
                    <SelectItem value="CFPB Complaint">CFPB Complaint</SelectItem>
                    <SelectItem value="Notice of Dispute">Notice of Dispute</SelectItem>
                    <SelectItem value="Qualified Written Request">Qualified Written Request</SelectItem>
                    <SelectItem value="Private Promissory Note">Private Promissory Note</SelectItem>
                    <SelectItem value="Notice of Dishonor">Notice of Dishonor</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={handleGenerateDoc} className="w-full" disabled={generateDoc.isPending} data-testid="button-confirm-generate">
                  {generateDoc.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Generate
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base">Account Profile</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-y-2">
                <span className="text-muted-foreground">Type</span>
                <span className="font-medium text-right">{account.debtType}</span>
                <span className="text-muted-foreground">Secured</span>
                <span className="font-medium text-right">{account.secured ? 'Yes' : 'No'}</span>
                <span className="text-muted-foreground">Holder</span>
                <span className="font-medium text-right">{account.currentHolder}</span>
                <span className="text-muted-foreground">Bureaus</span>
                <span className="font-medium text-right">{account.bureaus}</span>
                <span className="text-muted-foreground">SOL Status</span>
                <span className="font-medium text-right">{account.solStatus}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-destructive/20">
            <CardHeader className="pb-3 border-b bg-destructive/5">
              <CardTitle className="text-base text-destructive flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                Identified Violations
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 p-0">
              {isLoadingViolations ? (
                <div className="p-4 space-y-2"><Skeleton className="h-10 w-full"/><Skeleton className="h-10 w-full"/></div>
              ) : violations?.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground text-sm">No violations identified.</div>
              ) : (
                <div className="divide-y">
                  {violations?.map(v => (
                    <div key={v.id} className="p-4 space-y-2 hover:bg-slate-50 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <Badge variant="outline" className={`font-mono text-xs ${v.severity === 'HIGH' ? 'text-destructive border-destructive/30 bg-destructive/10' : 'text-amber-700 border-amber-300 bg-amber-50'}`}>
                          {v.statute}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{v.violationType}</span>
                      </div>
                      <p className="text-sm font-medium leading-snug">{v.description}</p>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <ArrowRight className="h-3 w-3" />
                        {v.actionRequired}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-2">
          <Card className="h-full">
            <CardHeader className="border-b">
              <CardTitle>Dispute Process Strategy</CardTitle>
              <CardDescription>Executing structured administrative and legal processes.</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              {isLoadingSteps ? (
                <div className="space-y-4"><Skeleton className="h-20 w-full"/><Skeleton className="h-20 w-full"/></div>
              ) : !steps?.length ? (
                <div className="text-center py-8 text-muted-foreground">No process steps generated.</div>
              ) : (
                <div className="space-y-8">
                  {Object.entries(groupedSteps || {}).map(([phase, phaseSteps]) => (
                    <div key={phase} className="space-y-4">
                      <h3 className="font-bold text-lg text-primary flex items-center gap-2">
                        <span className="bg-primary/10 text-primary px-2 py-1 rounded text-sm">Phase</span>
                        {phase}
                      </h3>
                      <div className="space-y-3 pl-2 border-l-2 border-primary/20">
                        {phaseSteps.map(step => (
                          <div key={step.id} className={`p-4 rounded-lg border relative overflow-hidden transition-all ${step.completed ? 'bg-success/30 border-green-200' : 'bg-card hover:border-primary/40 shadow-sm'}`}>
                            {step.completed && <div className="absolute top-0 right-0 w-2 h-full bg-green-500" />}
                            <div className="flex gap-4">
                              <div className="flex-shrink-0 mt-1">
                                <Checkbox 
                                  checked={step.completed} 
                                  onCheckedChange={() => handleCompleteStep(step.id)}
                                  disabled={step.completed || completeStep.isPending}
                                  data-testid={`checkbox-step-${step.id}`}
                                  className="h-5 w-5 border-primary data-[state=checked]:bg-green-600 data-[state=checked]:border-green-600"
                                />
                              </div>
                              <div className="flex-1 space-y-1">
                                <h4 className={`font-semibold ${step.completed ? 'text-green-800' : 'text-foreground'}`}>
                                  {step.stepNumber}. {step.title}
                                </h4>
                                <p className="text-sm text-muted-foreground">{step.description}</p>
                                <div className="text-xs font-mono text-primary/70 bg-primary/5 inline-block px-2 py-1 rounded mt-2">
                                  Authority: {step.legalAuthority}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
