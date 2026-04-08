import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, ArrowRight, Users, User, Shield } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const API = import.meta.env.BASE_URL?.replace(/\/$/, "") + "/api";

type SenderRole = "detainee" | "family_support" | "jailhouse_lawyer_support";
type Path = "inside" | "outside" | null;

function StepIndicator({ step, total }: { step: number; total: number }) {
  return (
    <div className="flex items-center gap-2 mb-6">
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className={`h-2 rounded-full flex-1 transition-all ${i < step ? "bg-[#1F3864]" : "bg-slate-200"}`}
        />
      ))}
      <span className="text-xs text-muted-foreground ml-1">{step}/{total}</span>
    </div>
  );
}

export default function NewDetentionCase() {
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const [step, setStep] = useState(1);
  const [path, setPath] = useState<Path>(null);
  const [senderRole, setSenderRole] = useState<SenderRole>("detainee");

  const [form, setForm] = useState({
    detaineeFullName: "",
    mailingAddress: "",
    city: "",
    state: "",
    zip: "",
    facilityName: "",
    facilityAddress: "",
    county: "",
    stateOfCase: "",
    bookingDate: "",
    releaseDate: "",
    caseNumber: "",
    charges: "",
    courtName: "",
    clerkAddress: "",
    supporterName: "",
    supporterAddress: "",
    supporterPhone: "",
    relationshipToDetainee: "",
  });

  const set = (field: string, value: string) => setForm(f => ({ ...f, [field]: value }));

  const createCase = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API}/detention/cases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, senderRole }),
      });
      if (!res.ok) throw new Error("Failed to create case");
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Case opened", description: `${data.detaineeFullName}'s case is ready.` });
      navigate(`/detention/${data.id}`);
    },
    onError: () => toast({ title: "Error", description: "Could not create case.", variant: "destructive" }),
  });

  // Step 1 — Choose path
  if (step === 1) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-[#1F3864]">Detention Response</h1>
          <p className="text-muted-foreground mt-1">Answer one question to get started.</p>
        </div>
        <StepIndicator step={1} total={3} />

        <p className="text-xl font-semibold text-[#1F3864]">Who are you helping?</p>

        <div className="grid gap-4">
          <button
            onClick={() => { setPath("inside"); setSenderRole("detainee"); setStep(2); }}
            className="flex items-center gap-4 p-5 rounded-xl border-2 border-[#1F3864] bg-[#1F3864]/5 hover:bg-[#1F3864]/10 text-left transition"
          >
            <User className="h-8 w-8 text-[#1F3864] flex-shrink-0" />
            <div>
              <div className="font-bold text-[#1F3864] text-lg">Myself — I am in jail</div>
              <div className="text-sm text-muted-foreground mt-0.5">You are the person who is detained</div>
            </div>
            <ArrowRight className="h-5 w-5 text-[#1F3864] ml-auto" />
          </button>

          <button
            onClick={() => { setPath("outside"); setSenderRole("family_support"); setStep(2); }}
            className="flex items-center gap-4 p-5 rounded-xl border-2 border-slate-300 hover:border-[#1F3864] bg-white hover:bg-[#1F3864]/5 text-left transition"
          >
            <Users className="h-8 w-8 text-slate-500 flex-shrink-0" />
            <div>
              <div className="font-bold text-slate-800 text-lg">A family member or someone else</div>
              <div className="text-sm text-muted-foreground mt-0.5">You are helping from outside</div>
            </div>
            <ArrowRight className="h-5 w-5 text-slate-400 ml-auto" />
          </button>

          <button
            onClick={() => { setPath("outside"); setSenderRole("jailhouse_lawyer_support"); setStep(2); }}
            className="flex items-center gap-4 p-5 rounded-xl border-2 border-slate-300 hover:border-[#1F3864] bg-white hover:bg-[#1F3864]/5 text-left transition"
          >
            <Shield className="h-8 w-8 text-slate-500 flex-shrink-0" />
            <div>
              <div className="font-bold text-slate-800 text-lg">I am helping as a jailhouse lawyer or support person</div>
              <div className="text-sm text-muted-foreground mt-0.5">You are assisting someone's case from inside or outside</div>
            </div>
            <ArrowRight className="h-5 w-5 text-slate-400 ml-auto" />
          </button>
        </div>
      </div>
    );
  }

  // Step 2 — Detainee information
  if (step === 2) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <button onClick={() => setStep(1)} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <h1 className="text-2xl font-bold text-[#1F3864]">Person in Jail</h1>
          <p className="text-muted-foreground text-sm mt-1">Enter the detainee's information. Only the name is required to start.</p>
        </div>
        <StepIndicator step={2} total={3} />

        <Card>
          <CardHeader><CardTitle className="text-base">Detainee Information</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Full Name <span className="text-red-500">*</span></Label>
              <Input value={form.detaineeFullName} onChange={e => set("detaineeFullName", e.target.value)} placeholder="First Middle Last" className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Facility Name</Label>
                <Input value={form.facilityName} onChange={e => set("facilityName", e.target.value)} placeholder="County Jail, Detention Center..." className="mt-1" />
              </div>
              <div>
                <Label>County</Label>
                <Input value={form.county} onChange={e => set("county", e.target.value)} placeholder="County name" className="mt-1" />
              </div>
            </div>
            <div>
              <Label>Facility Address</Label>
              <Input value={form.facilityAddress} onChange={e => set("facilityAddress", e.target.value)} placeholder="Street address of the jail" className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>State of Case</Label>
                <Input value={form.stateOfCase} onChange={e => set("stateOfCase", e.target.value)} placeholder="GA" className="mt-1" />
              </div>
              <div>
                <Label>Booking Date</Label>
                <Input type="date" value={form.bookingDate} onChange={e => set("bookingDate", e.target.value)} className="mt-1" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Release Date (if released)</Label>
                <Input type="date" value={form.releaseDate} onChange={e => set("releaseDate", e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Case Number (if known)</Label>
                <Input value={form.caseNumber} onChange={e => set("caseNumber", e.target.value)} placeholder="Optional" className="mt-1" />
              </div>
            </div>
            <div>
              <Label>Charges (if known)</Label>
              <Input value={form.charges} onChange={e => set("charges", e.target.value)} placeholder="List any known charges" className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Court Name</Label>
                <Input value={form.courtName} onChange={e => set("courtName", e.target.value)} placeholder="Optional" className="mt-1" />
              </div>
              <div>
                <Label>Court/Clerk Address</Label>
                <Input value={form.clerkAddress} onChange={e => set("clerkAddress", e.target.value)} placeholder="Optional" className="mt-1" />
              </div>
            </div>
            <div>
              <Label>Detainee Mailing Address</Label>
              <Input value={form.mailingAddress} onChange={e => set("mailingAddress", e.target.value)} placeholder="Street address (where to send replies)" className="mt-1" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>City</Label>
                <Input value={form.city} onChange={e => set("city", e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>State</Label>
                <Input value={form.state} onChange={e => set("state", e.target.value)} placeholder="GA" className="mt-1" />
              </div>
              <div>
                <Label>ZIP</Label>
                <Input value={form.zip} onChange={e => set("zip", e.target.value)} className="mt-1" />
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-between">
          <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
          <Button
            className="bg-[#1F3864] hover:bg-[#162d52] text-white"
            disabled={!form.detaineeFullName.trim()}
            onClick={() => setStep(3)}
          >
            Continue <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </div>
      </div>
    );
  }

  // Step 3 — Outside helper info (or confirm for inside)
  if (step === 3) {
    const isOutside = path === "outside";

    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <button onClick={() => setStep(2)} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <h1 className="text-2xl font-bold text-[#1F3864]">
            {isOutside ? "Your Information" : "Confirm and Open Case"}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isOutside ? "Tell us who you are so letters can be signed correctly." : "Everything looks good. Open the case to start generating letters."}
          </p>
        </div>
        <StepIndicator step={3} total={3} />

        {isOutside && (
          <Card>
            <CardHeader><CardTitle className="text-base">Your Information (the person sending letters)</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Your Full Name <span className="text-red-500">*</span></Label>
                <Input value={form.supporterName} onChange={e => set("supporterName", e.target.value)} placeholder="Your name" className="mt-1" />
              </div>
              <div>
                <Label>Your Address</Label>
                <Input value={form.supporterAddress} onChange={e => set("supporterAddress", e.target.value)} placeholder="Your mailing address" className="mt-1" />
              </div>
              <div>
                <Label>Your Phone</Label>
                <Input value={form.supporterPhone} onChange={e => set("supporterPhone", e.target.value)} placeholder="(xxx) xxx-xxxx" className="mt-1" />
              </div>
              <div>
                <Label>Your Relationship to the Detainee</Label>
                <Input value={form.relationshipToDetainee} onChange={e => set("relationshipToDetainee", e.target.value)} placeholder="e.g. mother, attorney, friend" className="mt-1" />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Case summary */}
        <Card className="bg-slate-50">
          <CardContent className="pt-4 pb-3 space-y-1 text-sm">
            <div><span className="font-medium">Detainee:</span> {form.detaineeFullName}</div>
            {form.facilityName && <div><span className="font-medium">Facility:</span> {form.facilityName}</div>}
            {form.county && <div><span className="font-medium">County:</span> {form.county}</div>}
            {form.bookingDate && <div><span className="font-medium">Booked:</span> {form.bookingDate}</div>}
            {form.caseNumber && <div><span className="font-medium">Case #:</span> {form.caseNumber}</div>}
            <div><span className="font-medium">Sender:</span> {senderRole === "detainee" ? "The detainee" : senderRole === "family_support" ? "Family / support person" : "Jailhouse lawyer / support"}</div>
          </CardContent>
        </Card>

        <div className="flex justify-between">
          <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
          <Button
            className="bg-[#1F3864] hover:bg-[#162d52] text-white min-w-36"
            disabled={createCase.isPending || (isOutside && !form.supporterName.trim())}
            onClick={() => createCase.mutate()}
          >
            {createCase.isPending ? "Opening..." : "Open Case →"}
          </Button>
        </div>
      </div>
    );
  }

  return null;
}
