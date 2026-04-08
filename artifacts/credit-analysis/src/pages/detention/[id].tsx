import { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ArrowLeft, FileText, Send, Clock, AlertTriangle, ChevronRight,
  Download, CheckCircle2, Package, ArrowRight, Plus
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const API = import.meta.env.BASE_URL?.replace(/\/$/, "") + "/api";

const INSIDE_DOCS: { key: string; label: string; desc: string }[] = [
  { key: "detention_notice",  label: "Notice I Am Being Held",     desc: "Formal notice to the jail and/or court." },
  { key: "case_info_request", label: "Request for Case Information", desc: "Ask the court for your case status and hearing dates." },
  { key: "habeas_simple",     label: "Simple Habeas Request",       desc: "Ask the court to review your detention." },
  { key: "detention_followup",label: "Follow-Up Notice",            desc: "Follow up when no one has responded." },
];

const OUTSIDE_DOCS: { key: string; label: string; desc: string }[] = [
  { key: "family_case_info_request",     label: "Family Request for Case Info",  desc: "Ask the court for information about the case." },
  { key: "family_detention_notice",      label: "Family Notice of Detention",    desc: "Put the jail/court on notice from outside." },
  { key: "family_records_request_jail",  label: "Jail Records Request",          desc: "Request the detainee's jail records." },
  { key: "family_records_request_court", label: "Court Records Request",         desc: "Request all court documents for the case." },
  { key: "family_state_complaint",       label: "State Complaint Letter",        desc: "File a complaint with the state attorney general." },
  { key: "family_federal_complaint",     label: "Federal Complaint Letter",      desc: "Contact the DOJ about civil rights concerns." },
];

const POST_RELEASE_DOCS: { key: string; label: string; desc: string }[] = [
  { key: "records_request_jail",  label: "Post-Release Jail Records",     desc: "Request all records from your detention." },
  { key: "records_request_court", label: "Post-Release Court Records",    desc: "Get a full copy of your case file." },
  { key: "discrepancy_report",    label: "Detention Discrepancy Report",  desc: "Document errors or inconsistencies in your records." },
];

const DELIVERY_METHODS = [
  { value: "mail",       label: "Regular Mail" },
  { value: "certified",  label: "Certified Mail" },
  { value: "hand",       label: "Hand Delivered" },
  { value: "staff",      label: "Given to Staff" },
];

const LOG_STATUSES = [
  { value: "sent",        label: "Sent" },
  { value: "delivered",   label: "Delivered" },
  { value: "no response", label: "No Response" },
  { value: "responded",   label: "Responded" },
];

export default function DetentionCaseDetail() {
  const [, params] = useRoute("/detention/:id");
  const caseId = params ? parseInt(params.id) : 0;
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [generatingDoc, setGeneratingDoc] = useState<string | null>(null);
  const [viewingDoc, setViewingDoc] = useState<any>(null);
  const [logDialogDoc, setLogDialogDoc] = useState<any>(null);
  const [logForm, setLogForm] = useState({ recipient: "", address: "", dateSent: new Date().toISOString().slice(0, 10), deliveryMethod: "certified", trackingNumber: "", status: "sent" });

  const { data: c, isLoading } = useQuery({
    queryKey: ["detention-case", caseId],
    queryFn: () => fetch(`${API}/detention/cases/${caseId}`).then(r => r.json()),
    enabled: !!caseId,
  });

  const { data: docs = [] } = useQuery({
    queryKey: ["detention-docs", caseId],
    queryFn: () => fetch(`${API}/detention/cases/${caseId}/documents`).then(r => r.json()),
    enabled: !!caseId,
  });

  const { data: timeline = [] } = useQuery({
    queryKey: ["detention-timeline", caseId],
    queryFn: () => fetch(`${API}/detention/cases/${caseId}/timeline`).then(r => r.json()),
    enabled: !!caseId,
  });

  const { data: mailLogs = [] } = useQuery({
    queryKey: ["detention-mail-logs", caseId],
    queryFn: () => fetch(`${API}/detention/cases/${caseId}/mail-logs`).then(r => r.json()),
    enabled: !!caseId,
  });

  const { data: nextStep } = useQuery({
    queryKey: ["detention-next-step", caseId],
    queryFn: () => fetch(`${API}/detention/cases/${caseId}/next-step`).then(r => r.json()),
    enabled: !!caseId,
  });

  const generateDoc = useMutation({
    mutationFn: (docType: string) =>
      fetch(`${API}/detention/cases/${caseId}/documents/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ docType }),
      }).then(r => r.json()),
    onSuccess: (doc) => {
      qc.invalidateQueries({ queryKey: ["detention-docs", caseId] });
      qc.invalidateQueries({ queryKey: ["detention-timeline", caseId] });
      qc.invalidateQueries({ queryKey: ["detention-next-step", caseId] });
      setGeneratingDoc(null);
      setViewingDoc(doc);
      toast({ title: "Document ready", description: doc.docName });
    },
    onError: () => { setGeneratingDoc(null); toast({ title: "Error", description: "Could not generate document.", variant: "destructive" }); },
  });

  const logMail = useMutation({
    mutationFn: (data: any) =>
      fetch(`${API}/detention/cases/${caseId}/mail-logs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["detention-mail-logs", caseId] });
      qc.invalidateQueries({ queryKey: ["detention-timeline", caseId] });
      qc.invalidateQueries({ queryKey: ["detention-next-step", caseId] });
      setLogDialogDoc(null);
      toast({ title: "Logged", description: "Letter recorded as sent." });
    },
  });

  const updateLogStatus = useMutation({
    mutationFn: ({ logId, status }: { logId: number; status: string }) =>
      fetch(`${API}/detention/mail-logs/${logId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["detention-mail-logs", caseId] });
      qc.invalidateQueries({ queryKey: ["detention-timeline", caseId] });
    },
  });

  function handleGenerate(docType: string) {
    setGeneratingDoc(docType);
    generateDoc.mutate(docType);
  }

  function downloadPdf(docId: number) {
    window.open(`${API}/detention/documents/${docId}/download/pdf`, "_blank");
  }

  function downloadEvidencePacket(type = "full") {
    window.open(`${API}/detention/cases/${caseId}/evidence-packet?type=${type}`, "_blank");
  }

  if (isLoading) return <div className="space-y-4 max-w-4xl mx-auto"><Skeleton className="h-32 w-full" /><Skeleton className="h-64 w-full" /></div>;
  if (!c) return <div className="text-center py-16 text-muted-foreground">Case not found.</div>;

  const isReleased = !!c.releaseDate;
  const senderPath = c.senderRole === "detainee" ? "inside" : "outside";

  const insideDocs = senderPath === "inside" ? INSIDE_DOCS : [];
  const outsideDocs = senderPath === "outside" ? OUTSIDE_DOCS : OUTSIDE_DOCS;
  const postReleaseDocs = POST_RELEASE_DOCS;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Back */}
      <button onClick={() => navigate("/detention")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All Cases
      </button>

      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold text-[#1F3864]">{c.detaineeFullName}</h1>
            {c.patternFlag && <Badge className="bg-red-600 text-white">Pattern Flagged</Badge>}
            {!isReleased && <Badge className="bg-amber-500 text-white">Still Detained</Badge>}
            {isReleased && <Badge variant="outline">Released</Badge>}
          </div>
          <div className="text-sm text-muted-foreground mt-1 flex flex-wrap gap-3">
            {c.facilityName && <span>{c.facilityName}</span>}
            {c.county && <span>{c.county} County</span>}
            {c.bookingDate && <span>Booked {c.bookingDate}</span>}
            {c.daysHeld != null && !isReleased && <span className="text-amber-700 font-medium">{c.daysHeld} days held</span>}
            {c.caseNumber && <span>Case #{c.caseNumber}</span>}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => downloadEvidencePacket("full")} className="gap-1.5">
          <Package className="h-4 w-4" /> Evidence Packet
        </Button>
      </div>

      {/* Pattern Flag Alert */}
      {c.patternFlag && (
        <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          <AlertTriangle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-700">Pattern Detected — Action Needed</p>
            <p className="text-sm text-red-600 mt-0.5">
              This case shows signs of prolonged detention without a trial date.
              This may be a civil rights concern. Consider filing a complaint.
            </p>
          </div>
        </div>
      )}

      {/* Next Step */}
      {nextStep && nextStep.nextSteps?.length > 0 && (
        <Card className="border-[#1F3864] bg-[#1F3864]/5">
          <CardHeader className="pb-2 pt-4">
            <CardTitle className="text-sm font-semibold text-[#1F3864] flex items-center gap-2">
              <ArrowRight className="h-4 w-4" /> Next Step
            </CardTitle>
          </CardHeader>
          <CardContent className="pb-4 space-y-2">
            {nextStep.nextSteps.map((s: any, i: number) => (
              <div key={i} className="flex items-center justify-between gap-3 bg-white rounded-md px-3 py-2 border">
                <div>
                  <p className="text-sm font-medium">{s.action}</p>
                  <p className="text-xs text-muted-foreground">{s.reason}</p>
                </div>
                {s.docType && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs flex-shrink-0"
                    disabled={generatingDoc === s.docType}
                    onClick={() => handleGenerate(s.docType)}
                  >
                    {generatingDoc === s.docType ? "Generating..." : "Generate"}
                  </Button>
                )}
                {!s.docType && s.action.includes("Evidence") && (
                  <Button size="sm" variant="outline" className="text-xs flex-shrink-0" onClick={() => downloadEvidencePacket("full")}>
                    Download
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Main Tabs */}
      <Tabs defaultValue="documents">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="documents">
            <FileText className="h-3.5 w-3.5 mr-1.5" /> Documents
          </TabsTrigger>
          <TabsTrigger value="mail">
            <Send className="h-3.5 w-3.5 mr-1.5" /> Mail Tracking
          </TabsTrigger>
          <TabsTrigger value="timeline">
            <Clock className="h-3.5 w-3.5 mr-1.5" /> Timeline
          </TabsTrigger>
        </TabsList>

        {/* Documents Tab */}
        <TabsContent value="documents" className="space-y-4 mt-4">

          {/* Generated documents */}
          {docs.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground">Generated Documents</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {docs.map((d: any) => (
                  <div key={d.id} className="flex items-center justify-between gap-3 p-3 bg-slate-50 rounded-md border">
                    <div>
                      <p className="text-sm font-medium">{d.docName}</p>
                      <p className="text-xs text-muted-foreground">{new Date(d.createdAt).toLocaleDateString()}</p>
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                      <Button size="sm" variant="outline" className="text-xs" onClick={() => setViewingDoc(d)}>View</Button>
                      <Button size="sm" variant="outline" className="text-xs" onClick={() => downloadPdf(d.id)}>
                        <Download className="h-3 w-3 mr-1" /> PDF
                      </Button>
                      <Button size="sm" className="text-xs bg-[#1F3864] text-white hover:bg-[#162d52]" onClick={() => setLogDialogDoc(d)}>
                        Log as Sent
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Inside Path */}
          {senderPath === "inside" && (
            <DocGroup
              title="Letters for the Person in Jail"
              docs={INSIDE_DOCS}
              generatingDoc={generatingDoc}
              onGenerate={handleGenerate}
            />
          )}

          {/* Outside Path */}
          <DocGroup
            title={senderPath === "outside" ? "Letters for Family / Support Person" : "Letters from Outside (Family)"}
            docs={OUTSIDE_DOCS}
            generatingDoc={generatingDoc}
            onGenerate={handleGenerate}
          />

          {/* Post Release */}
          <DocGroup
            title="Post-Release Documents"
            docs={POST_RELEASE_DOCS}
            generatingDoc={generatingDoc}
            onGenerate={handleGenerate}
          />
        </TabsContent>

        {/* Mail Tracking Tab */}
        <TabsContent value="mail" className="space-y-4 mt-4">
          {mailLogs.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-10 text-center">
                <Send className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">No letters logged yet. Generate a document and click "Log as Sent".</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="pt-4 space-y-3">
                {mailLogs.map((m: any) => (
                  <div key={m.id} className="flex items-start justify-between gap-3 p-3 bg-slate-50 rounded-md border">
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium">{m.docType.replace(/_/g, " ").replace(/\b\w/g, (l: string) => l.toUpperCase())}</p>
                      <p className="text-xs text-muted-foreground">To: {m.recipient} · {m.deliveryMethod} · {m.dateSent}</p>
                      {m.trackingNumber && <p className="text-xs text-muted-foreground">Tracking: {m.trackingNumber}</p>}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Select value={m.status} onValueChange={(v) => updateLogStatus.mutate({ logId: m.id, status: v })}>
                        <SelectTrigger className="h-7 text-xs w-36">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {LOG_STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Timeline Tab */}
        <TabsContent value="timeline" className="mt-4">
          {timeline.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-10 text-center">
                <Clock className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">No timeline events yet.</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="pt-4">
                <div className="relative space-y-0">
                  {timeline.map((e: any, i: number) => (
                    <div key={e.id} className="flex gap-3 pb-4">
                      <div className="flex flex-col items-center">
                        <div className="w-2.5 h-2.5 rounded-full bg-[#1F3864] mt-1 flex-shrink-0" />
                        {i < timeline.length - 1 && <div className="w-px flex-1 bg-slate-200 mt-1" />}
                      </div>
                      <div className="pb-1">
                        <p className="text-sm font-medium leading-tight">{e.description}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{e.eventDate}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Evidence Packet Row */}
      <Card className="bg-[#1F3864]/5 border-[#1F3864]/20">
        <CardContent className="py-4">
          <p className="text-sm font-semibold text-[#1F3864] mb-3">Evidence Packets</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => downloadEvidencePacket("detention")} className="text-xs">
              <Package className="h-3.5 w-3.5 mr-1.5" /> Detention Packet
            </Button>
            <Button size="sm" variant="outline" onClick={() => downloadEvidencePacket("complaint")} className="text-xs">
              <Package className="h-3.5 w-3.5 mr-1.5" /> Complaint Packet
            </Button>
            <Button size="sm" className="bg-[#1F3864] text-white hover:bg-[#162d52] text-xs" onClick={() => downloadEvidencePacket("full")}>
              <Package className="h-3.5 w-3.5 mr-1.5" /> Full Evidence Packet
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* View Document Dialog */}
      <Dialog open={!!viewingDoc} onOpenChange={() => setViewingDoc(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{viewingDoc?.docName}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1">
            <pre className="text-sm whitespace-pre-wrap font-mono px-1 leading-relaxed">{viewingDoc?.content}</pre>
          </ScrollArea>
          <div className="flex gap-2 pt-3 border-t">
            {viewingDoc && (
              <>
                <Button size="sm" variant="outline" onClick={() => downloadPdf(viewingDoc.id)}>
                  <Download className="h-4 w-4 mr-1.5" /> Download PDF
                </Button>
                <Button size="sm" className="bg-[#1F3864] text-white hover:bg-[#162d52]" onClick={() => { setLogDialogDoc(viewingDoc); setViewingDoc(null); }}>
                  Log as Sent
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Log as Sent Dialog */}
      <Dialog open={!!logDialogDoc} onOpenChange={() => setLogDialogDoc(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Log as Sent</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{logDialogDoc?.docName}</p>
            <div>
              <Label>Sent To (Recipient) <span className="text-red-500">*</span></Label>
              <Input value={logForm.recipient} onChange={e => setLogForm(f => ({ ...f, recipient: e.target.value }))} placeholder="Jail, Court, Attorney General..." className="mt-1" />
            </div>
            <div>
              <Label>Recipient Address</Label>
              <Input value={logForm.address} onChange={e => setLogForm(f => ({ ...f, address: e.target.value }))} className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Date Sent</Label>
                <Input type="date" value={logForm.dateSent} onChange={e => setLogForm(f => ({ ...f, dateSent: e.target.value }))} className="mt-1" />
              </div>
              <div>
                <Label>How It Was Sent</Label>
                <Select value={logForm.deliveryMethod} onValueChange={v => setLogForm(f => ({ ...f, deliveryMethod: v }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DELIVERY_METHODS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Tracking Number (optional)</Label>
              <Input value={logForm.trackingNumber} onChange={e => setLogForm(f => ({ ...f, trackingNumber: e.target.value }))} className="mt-1" />
            </div>
            <Button
              className="w-full bg-[#1F3864] hover:bg-[#162d52] text-white"
              disabled={!logForm.recipient || logMail.isPending}
              onClick={() => logMail.mutate({
                docType: logDialogDoc?.docType,
                documentId: logDialogDoc?.id,
                recipient: logForm.recipient,
                address: logForm.address,
                dateSent: logForm.dateSent,
                deliveryMethod: logForm.deliveryMethod,
                trackingNumber: logForm.trackingNumber,
                status: "sent",
              })}
            >
              {logMail.isPending ? "Saving..." : "Save Mail Log"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DocGroup({ title, docs, generatingDoc, onGenerate }: {
  title: string;
  docs: { key: string; label: string; desc: string }[];
  generatingDoc: string | null;
  onGenerate: (k: string) => void;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {docs.map(d => (
          <div key={d.key} className="flex items-center justify-between gap-3 p-3 rounded-md border hover:bg-slate-50 transition">
            <div>
              <p className="text-sm font-medium">{d.label}</p>
              <p className="text-xs text-muted-foreground">{d.desc}</p>
            </div>
            <Button
              size="sm"
              className="bg-[#1F3864] hover:bg-[#162d52] text-white text-xs flex-shrink-0"
              disabled={generatingDoc === d.key}
              onClick={() => onGenerate(d.key)}
            >
              {generatingDoc === d.key ? "Generating..." : "Generate"}
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
