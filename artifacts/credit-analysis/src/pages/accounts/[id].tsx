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
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle, FileText, CheckCircle2, ChevronLeft, Loader2, ArrowRight, Lock, CheckCheck, ChevronDown, ChevronUp, Info, Printer } from "lucide-react";
import { useState } from "react";

export default function AccountDetail() {
  const { id } = useParams();
  const accountId = Number(id);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [docType, setDocType] = useState<string>("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [markingId, setMarkingId] = useState<number | null>(null);

  // Report config
  const [reportMode, setReportMode] = useState<"personal" | "agent">("personal");
  const [reportClientName, setReportClientName] = useState("");
  const [reportCaseRef, setReportCaseRef] = useState("");
  const [reportAgentName, setReportAgentName] = useState("");
  const [reportSections, setReportSections] = useState({
    cover: true,
    summary: true,
    profile: true,
    violations: true,
    steps: true,
    step_detail: true,
  });

  function toggleSection(key: keyof typeof reportSections) {
    setReportSections(s => ({ ...s, [key]: !s[key] }));
  }

  function openReport() {
    const selected = Object.entries(reportSections).filter(([, v]) => v).map(([k]) => k);
    const params = new URLSearchParams();
    params.set("sections", selected.join(","));
    params.set("mode", reportMode);
    if (reportClientName) params.set("clientName", reportClientName);
    if (reportCaseRef)    params.set("caseRef", reportCaseRef);
    if (reportAgentName)  params.set("agent", reportAgentName);
    window.open(`/accounts/${accountId}/report?${params.toString()}`, "_blank");
    setReportDialogOpen(false);
  }

  const { data: account, isLoading: isLoadingAccount } = useGetAccount(accountId);
  const { data: violations, isLoading: isLoadingViolations } = useGetAccountViolations(accountId);
  const { data: steps, isLoading: isLoadingSteps } = useGetAccountProcessSteps(accountId);
  
  const completeStep = useCompleteProcessStep();
  const generateDoc = useGenerateDocument();

  const handleCompleteStep = (stepId: number) => {
    setMarkingId(stepId);
    completeStep.mutate({ id: accountId, stepId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAccountProcessStepsQueryKey(accountId) });
        toast({ title: "Step complete", description: "Move on to the next step below." });
        setMarkingId(null);
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.error || "Failed to complete step" });
        setMarkingId(null);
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

  const allSteps = steps || [];
  const completedSteps = allSteps.filter(s => s.completed);
  const pendingSteps = allSteps.filter(s => !s.completed);
  const currentStep = pendingSteps[0] ?? null;
  const upcomingSteps = pendingSteps.slice(1);
  const progressPct = allSteps.length ? Math.round((completedSteps.length / allSteps.length) * 100) : 0;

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

          {/* ── PRINT REPORT DIALOG ── */}
          <Dialog open={reportDialogOpen} onOpenChange={setReportDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="button-print-report">
                <Printer className="h-4 w-4 mr-2" />
                Print Report
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Print Report</DialogTitle>
              </DialogHeader>
              <div className="space-y-5 pt-2">

                {/* ── MODE TOGGLE ── */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Who is this report for?</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setReportMode("personal")}
                      className={`rounded-lg border p-3 text-left transition-all ${reportMode === "personal" ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-muted hover:border-primary/40"}`}
                    >
                      <p className="font-semibold text-sm">Myself</p>
                      <p className="text-xs text-muted-foreground mt-0.5">I am disputing my own credit</p>
                    </button>
                    <button
                      onClick={() => setReportMode("agent")}
                      className={`rounded-lg border p-3 text-left transition-all ${reportMode === "agent" ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-muted hover:border-primary/40"}`}
                    >
                      <p className="font-semibold text-sm">My Client</p>
                      <p className="text-xs text-muted-foreground mt-0.5">I am a Credit Recovery Agent</p>
                    </button>
                  </div>
                </div>

                {/* ── PERSONAL FIELDS ── */}
                {reportMode === "personal" && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Your Details (optional)</p>
                    <div>
                      <Label className="text-xs mb-1 block">Your Name</Label>
                      <Input placeholder="e.g. John Doe" value={reportClientName} onChange={e => setReportClientName(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs mb-1 block">Case / File Reference</Label>
                      <Input placeholder="e.g. CS-2026-0042" value={reportCaseRef} onChange={e => setReportCaseRef(e.target.value)} />
                    </div>
                  </div>
                )}

                {/* ── AGENT FIELDS ── */}
                {reportMode === "agent" && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Agent & Client Details</p>
                    <div>
                      <Label className="text-xs mb-1 block">Client Name</Label>
                      <Input placeholder="e.g. Jane Doe" value={reportClientName} onChange={e => setReportClientName(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs mb-1 block">Case / File Reference</Label>
                      <Input placeholder="e.g. CS-2026-0042" value={reportCaseRef} onChange={e => setReportCaseRef(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs mb-1 block">Credit Recovery Agent / Attorney / Firm</Label>
                      <Input placeholder="e.g. J. Smith Credit Recovery" value={reportAgentName} onChange={e => setReportAgentName(e.target.value)} />
                    </div>
                  </div>
                )}

                {/* ── SECTIONS ── */}
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sections to Include</p>
                  <div className="space-y-2.5">
                    {([
                      ["cover",       "Cover Page"],
                      ["summary",     "AI Analysis Summary"],
                      ["profile",     "Account Profile"],
                      ["violations",  "Identified Legal Violations"],
                      ["steps",       "Dispute Process Strategy (step list)"],
                      ["step_detail", "Include full step descriptions & legal authorities"],
                    ] as [keyof typeof reportSections, string][]).map(([key, label]) => (
                      <div key={key} className="flex items-start gap-3">
                        <Checkbox
                          id={`section-${key}`}
                          checked={reportSections[key]}
                          onCheckedChange={() => toggleSection(key)}
                          disabled={key === "step_detail" && !reportSections.steps}
                          className="mt-0.5"
                        />
                        <Label htmlFor={`section-${key}`} className={`text-sm leading-snug cursor-pointer ${key === "step_detail" ? "pl-3 text-muted-foreground" : ""} ${key === "step_detail" && !reportSections.steps ? "opacity-40" : ""}`}>
                          {label}
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">The report opens in a new tab. Use your browser's Print or Save as PDF.</p>

                <Button onClick={openReport} className="w-full" data-testid="button-open-report">
                  <Printer className="mr-2 h-4 w-4" />
                  Open Report
                </Button>
              </div>
            </DialogContent>
          </Dialog>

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
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle>Dispute Process Strategy</CardTitle>
                  <CardDescription className="mt-1">Work through each step in order. Click "Mark as Done" when you have completed a step — the next step will then become active.</CardDescription>
                </div>
                {allSteps.length > 0 && (
                  <div className="text-right shrink-0 ml-4">
                    <p className="text-sm font-semibold text-primary">{completedSteps.length} / {allSteps.length} done</p>
                    <p className="text-xs text-muted-foreground">{progressPct}% complete</p>
                  </div>
                )}
              </div>
              {allSteps.length > 0 && (
                <Progress value={progressPct} className="mt-3 h-2" />
              )}
            </CardHeader>

            <CardContent className="pt-6">
              {isLoadingSteps ? (
                <div className="space-y-4"><Skeleton className="h-20 w-full"/><Skeleton className="h-20 w-full"/></div>
              ) : !allSteps.length ? (
                <div className="text-center py-8 text-muted-foreground">No process steps generated.</div>
              ) : (
                <div className="space-y-6">

                  {/* ── ALL DONE STATE ── */}
                  {progressPct === 100 && (
                    <div className="flex flex-col items-center justify-center py-10 gap-3 text-center">
                      <CheckCheck className="h-12 w-12 text-green-600" />
                      <p className="text-lg font-bold text-green-800">All Steps Complete</p>
                      <p className="text-sm text-muted-foreground max-w-sm">All dispute process steps for this account have been executed. Generate your final documents using the button above.</p>
                    </div>
                  )}

                  {/* ── HOW THIS WORKS BANNER ── */}
                  {progressPct < 100 && (
                    <div className="flex items-start gap-3 bg-primary/5 border border-primary/15 rounded-lg p-3 text-sm text-primary/80">
                      <Info className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                      <span>Steps must be completed <strong>in order</strong>. Only your current step is active. When you finish it, click <strong>Mark as Done</strong> and the next step unlocks automatically.</span>
                    </div>
                  )}

                  {/* ── CURRENT ACTIVE STEP ── */}
                  {currentStep && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-widest text-primary/60">Current Step — Do This Now</p>
                      <div className="rounded-xl border-2 border-primary bg-primary/5 p-5 shadow-md relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-1.5 h-full bg-primary rounded-l-xl" />
                        <div className="pl-3 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-xs font-mono text-primary/60 mb-1">{currentStep.phaseName}</p>
                              <h4 className="font-bold text-foreground text-base leading-snug">
                                Step {currentStep.stepNumber}. {currentStep.title}
                              </h4>
                            </div>
                            <Badge className="bg-primary/10 text-primary border-primary/20 shrink-0">Active</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground leading-relaxed">{currentStep.description}</p>
                          <div className="text-xs font-mono text-primary/70 bg-white border border-primary/10 inline-block px-2 py-1 rounded">
                            Authority: {currentStep.legalAuthority}
                          </div>
                          <div className="pt-1">
                            <Button
                              size="sm"
                              onClick={() => handleCompleteStep(currentStep.id)}
                              disabled={markingId === currentStep.id}
                              data-testid={`checkbox-step-${currentStep.id}`}
                              className="bg-green-600 hover:bg-green-700 text-white"
                            >
                              {markingId === currentStep.id
                                ? <><Loader2 className="mr-2 h-3 w-3 animate-spin" />Saving...</>
                                : <><CheckCircle2 className="mr-2 h-3 w-3" />Mark as Done</>
                              }
                            </Button>
                            <p className="text-xs text-muted-foreground mt-2">Only click once you have fully completed this step.</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ── UPCOMING STEPS ── */}
                  {upcomingSteps.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground/60">Upcoming Steps — Locked Until Prior Step is Done</p>
                      <div className="space-y-2">
                        {upcomingSteps.map((step, idx) => (
                          <div key={step.id} className={`rounded-lg border p-4 bg-muted/30 ${idx === 0 ? 'opacity-70' : 'opacity-40'}`}>
                            <div className="flex items-start gap-3">
                              <Lock className="h-4 w-4 text-muted-foreground/50 mt-0.5 shrink-0" />
                              <div className="space-y-1">
                                <p className="text-xs font-mono text-muted-foreground/60">{step.phaseName}</p>
                                <h4 className="font-semibold text-muted-foreground text-sm">
                                  Step {step.stepNumber}. {step.title}
                                </h4>
                                {idx === 0 && (
                                  <p className="text-xs text-muted-foreground">{step.description}</p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ── COMPLETED STEPS (COLLAPSIBLE) ── */}
                  {completedSteps.length > 0 && (
                    <div className="space-y-2">
                      <button
                        onClick={() => setShowCompleted(v => !v)}
                        className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-green-700/70 hover:text-green-700 transition-colors"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        {completedSteps.length} Completed Step{completedSteps.length !== 1 ? 's' : ''}
                        {showCompleted ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                      {showCompleted && (
                        <div className="space-y-2">
                          {completedSteps.map(step => (
                            <div key={step.id} className="rounded-lg border border-green-200 bg-green-50 p-4 flex items-start gap-3 opacity-80">
                              <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 shrink-0" />
                              <div>
                                <h4 className="font-semibold text-green-800 text-sm line-through decoration-green-400">
                                  Step {step.stepNumber}. {step.title}
                                </h4>
                                <p className="text-xs text-green-700/70 mt-0.5">{step.phaseName}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
