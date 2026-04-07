import { Link } from "wouter";
import { PublicNav } from "@/components/public-nav";
import { Button } from "@/components/ui/button";
import {
  Upload, Brain, FileText, ShieldCheck,
  Scale, CheckCircle2, ArrowRight, Lock, Zap, Building2
} from "lucide-react";

const features = [
  {
    icon: Upload,
    title: "Instant Report Ingestion",
    description: "Upload any Equifax, Experian, or TransUnion PDF or Word doc. Our system extracts every tradeline automatically.",
  },
  {
    icon: Brain,
    title: "AI Violation Detection",
    description: "GPT-4 scans each account for FCRA, FDCPA, TILA, UCC, and MLA violations — with statute citations.",
  },
  {
    icon: Scale,
    title: "12-Phase Dispute Strategy",
    description: "Every creditor gets a structured, step-by-step legal dispute roadmap generated automatically.",
  },
  {
    icon: FileText,
    title: "Legal Document Generation",
    description: "Produce ready-to-send demand letters, bureau disputes, CFPB complaints, and arbitration notices in one click.",
  },
  {
    icon: ShieldCheck,
    title: "Fact-Finding Questionnaires",
    description: "Account-specific questions surface client facts that strengthen your legal position.",
  },
  {
    icon: Lock,
    title: "Secure Admin Back Office",
    description: "Full audit logging, subscription management, and client records — secured with rate-limited auth.",
  },
];

const stats = [
  { value: "15+", label: "Legal Violation Types Detected" },
  { value: "12", label: "Dispute Process Phases" },
  { value: "9", label: "Legal Document Types" },
  { value: "3", label: "Credit Bureaus Covered" },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white">
      <PublicNav />

      {/* ── HERO ── */}
      <section className="bg-[#1F3864] pt-32 pb-24 px-6 text-white">
        <div className="max-w-5xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-4 py-1.5 text-sm font-medium text-white/80 mb-2">
            <Zap className="h-3.5 w-3.5 text-[#C00000]" />
            Built for Attorneys, Paralegals &amp; Credit Recovery Agents
          </div>
          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-tight">
            AI-Powered Credit Dispute<br />
            <span className="text-[#C00000]">Legal Operations Platform</span>
          </h1>
          <p className="text-lg md:text-xl text-white/70 max-w-2xl mx-auto leading-relaxed">
            Upload a credit report. Credit Sentinel identifies every legal violation, generates a 12-phase dispute strategy per creditor, and produces court-ready documents — automatically.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link href="/sign-up">
              <Button size="lg" className="bg-[#C00000] hover:bg-[#a00000] text-white border-0 px-8 h-12 text-base font-semibold">
                Start Free
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href="/pricing">
              <Button size="lg" variant="outline" className="border-white/30 text-white bg-transparent hover:bg-white/10 px-8 h-12 text-base">
                View Pricing
              </Button>
            </Link>
          </div>
          <p className="text-xs text-white/40 pt-2">Without Prejudice — UCC 1-308</p>
        </div>
      </section>

      {/* ── STATS ── */}
      <section className="bg-[#2E4057] py-10 px-6">
        <div className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {stats.map(s => (
            <div key={s.label}>
              <p className="text-3xl font-extrabold text-white">{s.value}</p>
              <p className="text-sm text-white/60 mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section id="features" className="py-24 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#1F3864] tracking-tight">Everything You Need to Dispute at Scale</h2>
            <p className="text-muted-foreground mt-3 text-lg max-w-2xl mx-auto">Credit Sentinel handles the analysis, strategy, and document production. You focus on client relationships and outcomes.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map(f => (
              <div key={f.title} className="p-6 rounded-xl border border-slate-100 hover:border-[#1F3864]/20 hover:shadow-md transition-all group">
                <div className="h-11 w-11 rounded-lg bg-[#1F3864]/8 flex items-center justify-center mb-4 group-hover:bg-[#C00000]/10 transition-colors">
                  <f.icon className="h-5 w-5 text-[#1F3864] group-hover:text-[#C00000] transition-colors" />
                </div>
                <h3 className="font-bold text-[#1F3864] text-lg mb-2">{f.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="py-24 px-6 bg-slate-50">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#1F3864]">How It Works</h2>
            <p className="text-muted-foreground mt-3 text-lg">From credit report to ready-to-send documents in minutes.</p>
          </div>
          <div className="space-y-6">
            {[
              { step: "01", title: "Upload the Credit Report", desc: "Drop a PDF or Word file from any of the three bureaus. Our system extracts every tradeline, balance, and account status." },
              { step: "02", title: "AI Identifies Violations", desc: "GPT-4 reviews each account against FCRA § 1681, FDCPA § 809, TILA, UCC Article 3, and MLA — flagging every actionable violation with statute citations." },
              { step: "03", title: "Work Through the 12-Phase Strategy", desc: "Each account gets a step-by-step dispute roadmap. Complete steps in order. The platform tracks your progress and locks steps until prior ones are done." },
              { step: "04", title: "Generate Legal Documents", desc: "Click once to produce demand letters, bureau disputes, arbitration notices, CFPB complaints, and more — ready to print and send." },
            ].map(row => (
              <div key={row.step} className="flex gap-6 items-start bg-white rounded-xl border p-6 shadow-sm">
                <div className="shrink-0 h-12 w-12 rounded-full bg-[#1F3864] flex items-center justify-center text-white font-extrabold text-sm">
                  {row.step}
                </div>
                <div>
                  <h3 className="font-bold text-[#1F3864] text-lg">{row.title}</h3>
                  <p className="text-muted-foreground text-sm mt-1 leading-relaxed">{row.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PRICING TEASER ── */}
      <section className="py-24 px-6 bg-white">
        <div className="max-w-3xl mx-auto text-center space-y-6">
          <h2 className="text-3xl md:text-4xl font-extrabold text-[#1F3864]">Simple, Transparent Pricing</h2>
          <p className="text-muted-foreground text-lg">Start free. Upgrade when your caseload grows.</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/pricing">
              <Button size="lg" className="bg-[#1F3864] hover:bg-[#162d52] text-white px-8 h-12 text-base font-semibold">
                See All Plans
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href="/sign-up">
              <Button size="lg" variant="outline" className="border-[#1F3864]/30 text-[#1F3864] hover:bg-[#1F3864]/5 px-8 h-12 text-base">
                Try for Free
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="bg-[#1F3864] py-10 px-6 text-white/50">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-2 text-white/70 font-semibold">
            <ShieldCheck className="h-4 w-4 text-[#C00000]" />
            Credit Sentinel
          </div>
          <div className="flex gap-6">
            <Link href="/pricing" className="hover:text-white/80 transition-colors">Pricing</Link>
            <Link href="/sign-in" className="hover:text-white/80 transition-colors">Sign In</Link>
          </div>
          <p className="text-xs">Without Prejudice — UCC 1-308 &nbsp;|&nbsp; For licensed attorneys and paralegals only.</p>
        </div>
      </footer>
    </div>
  );
}
