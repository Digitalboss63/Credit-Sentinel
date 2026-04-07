import { Link } from "wouter";
import { PublicNav } from "@/components/public-nav";
import { Button } from "@/components/ui/button";
import { CheckCircle2, ArrowRight, Building2, ShieldCheck } from "lucide-react";

const tiers = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "Get started at no cost. Explore the platform and process your first cases.",
    cta: "Start Free",
    ctaHref: "/",
    highlight: false,
    features: [
      "Upload up to 3 credit reports/month",
      "AI violation detection (FCRA, FDCPA, TILA)",
      "12-phase dispute strategy per account",
      "Up to 10 accounts in registry",
      "2 legal document types",
      "Standard support",
    ],
    missing: [
      "Unlimited uploads",
      "All 9 document types",
      "Priority AI processing",
      "Enterprise multi-user access",
    ],
  },
  {
    name: "Pro",
    price: "$49.99",
    period: "per month",
    description: "For solo attorneys, paralegals, and Credit Recovery Agents handling an active caseload.",
    cta: "Get Started",
    ctaHref: "/",
    highlight: true,
    badge: "Most Popular",
    features: [
      "Unlimited credit report uploads",
      "Unlimited account registry",
      "AI violation detection — all statute types",
      "Full 12-phase dispute strategy",
      "All 9 legal document types",
      "FDCPA, FCRA, TILA, UCC, MLA coverage",
      "CFPB complaint generation",
      "Arbitration demand letters",
      "Priority AI processing",
      "Full audit log",
      "Priority email support",
    ],
    missing: [],
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "contact us",
    description: "For law firms, Credit Recovery Agents, credit repair organizations, and B2B operations with volume client needs.",
    cta: "Contact Sales",
    ctaHref: "mailto:sales@creditsentinel.com",
    highlight: false,
    badge: "B2B",
    features: [
      "Everything in Pro",
      "Multi-user access and roles",
      "Dedicated account manager",
      "Custom intake and workflow branding",
      "Volume batch processing",
      "API access for system integrations",
      "SLA guarantee",
      "Custom document templates",
      "Staff training included",
      "Priority phone support",
    ],
    missing: [],
  },
];

const faq = [
  {
    q: "Who is Credit Sentinel designed for?",
    a: "Credit Sentinel is built specifically for licensed attorneys, paralegals, and credit repair professionals. It automates the analytical and document-generation work that supports legal credit dispute strategies.",
  },
  {
    q: "What credit bureaus are supported?",
    a: "All three major bureaus — Equifax, Experian, and TransUnion. Upload a PDF or Word document from any bureau and the AI extracts every tradeline automatically.",
  },
  {
    q: "How does the AI violation detection work?",
    a: "Each extracted account is reviewed against FCRA § 1681, FDCPA § 809, TILA, UCC Article 3, and the Military Lending Act. Violations are flagged with statute citations and a recommended action.",
  },
  {
    q: "Can I change plans at any time?",
    a: "Yes. You can upgrade or downgrade your subscription at any time. Changes take effect at the start of your next billing cycle.",
  },
  {
    q: "What is the Enterprise tier?",
    a: "Enterprise is designed for law firms, large credit repair companies, and B2B operations that need multi-user access, volume processing, API integrations, and a dedicated support relationship. Contact us for a custom quote.",
  },
  {
    q: "Is there a contract or commitment?",
    a: "No long-term contract on Free or Pro. Enterprise arrangements are negotiated individually and may include annual terms.",
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-white">
      <PublicNav />

      {/* ── HERO ── */}
      <section className="bg-[#1F3864] pt-32 pb-20 px-6 text-white text-center">
        <div className="max-w-3xl mx-auto space-y-4">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight">Simple, Transparent Pricing</h1>
          <p className="text-white/70 text-lg">Start free. Scale as your practice grows. No hidden fees.</p>
        </div>
      </section>

      {/* ── TIER CARDS ── */}
      <section className="py-20 px-6 bg-slate-50">
        <div className="max-w-6xl mx-auto grid md:grid-cols-3 gap-8 items-start">
          {tiers.map(tier => (
            <div
              key={tier.name}
              className={`rounded-2xl border bg-white flex flex-col overflow-hidden transition-shadow ${
                tier.highlight
                  ? "border-[#1F3864] shadow-2xl ring-2 ring-[#1F3864]/20 scale-[1.02]"
                  : "border-slate-200 shadow-sm hover:shadow-md"
              }`}
            >
              {/* Card Header */}
              <div className={`px-8 py-7 ${tier.highlight ? "bg-[#1F3864] text-white" : "bg-white"}`}>
                <div className="flex items-center justify-between mb-3">
                  <p className={`text-sm font-bold uppercase tracking-widest ${tier.highlight ? "text-white/70" : "text-[#1F3864]/60"}`}>
                    {tier.name}
                  </p>
                  {tier.badge && (
                    <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                      tier.highlight
                        ? "bg-[#C00000] text-white"
                        : tier.badge === "B2B"
                        ? "bg-[#2E4057] text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}>
                      {tier.badge}
                    </span>
                  )}
                </div>
                <div className="flex items-end gap-1 mb-1">
                  <span className={`text-4xl font-extrabold ${tier.highlight ? "text-white" : "text-[#1F3864]"}`}>
                    {tier.price}
                  </span>
                  {tier.price !== "Custom" && (
                    <span className={`text-sm mb-1 ${tier.highlight ? "text-white/60" : "text-muted-foreground"}`}>
                      /{tier.period}
                    </span>
                  )}
                </div>
                {tier.price === "Custom" && (
                  <p className={`text-sm ${tier.highlight ? "text-white/60" : "text-muted-foreground"}`}>{tier.period}</p>
                )}
                <p className={`text-sm mt-3 leading-relaxed ${tier.highlight ? "text-white/70" : "text-muted-foreground"}`}>
                  {tier.description}
                </p>
              </div>

              {/* CTA */}
              <div className="px-8 py-5 border-b border-slate-100">
                {tier.ctaHref.startsWith("mailto") ? (
                  <a href={tier.ctaHref} className="block">
                    <Button
                      size="lg"
                      className={`w-full h-11 font-semibold ${
                        tier.highlight
                          ? "bg-[#C00000] hover:bg-[#a00000] text-white"
                          : tier.name === "Enterprise"
                          ? "bg-[#2E4057] hover:bg-[#1F3864] text-white"
                          : "bg-slate-100 hover:bg-slate-200 text-[#1F3864]"
                      }`}
                    >
                      {tier.cta}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </a>
                ) : (
                  <Link href={tier.ctaHref}>
                    <Button
                      size="lg"
                      className={`w-full h-11 font-semibold ${
                        tier.highlight
                          ? "bg-[#C00000] hover:bg-[#a00000] text-white"
                          : "bg-slate-100 hover:bg-slate-200 text-[#1F3864]"
                      }`}
                    >
                      {tier.cta}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </Link>
                )}
              </div>

              {/* Features */}
              <div className="px-8 py-6 flex-1 space-y-3">
                {tier.features.map(f => (
                  <div key={f} className="flex items-start gap-3 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 shrink-0" />
                    <span className="text-slate-700">{f}</span>
                  </div>
                ))}
                {tier.missing.map(f => (
                  <div key={f} className="flex items-start gap-3 text-sm opacity-40">
                    <div className="h-4 w-4 mt-0.5 shrink-0 border border-slate-300 rounded-full" />
                    <span className="text-slate-400 line-through">{f}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── ENTERPRISE CALLOUT ── */}
      <section className="py-16 px-6 bg-[#2E4057]">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8 text-white">
          <div className="flex items-start gap-5">
            <Building2 className="h-10 w-10 text-[#C00000] shrink-0 mt-1" />
            <div>
              <h2 className="text-2xl font-extrabold mb-2">Need a Business-to-Business Solution?</h2>
              <p className="text-white/70 leading-relaxed max-w-xl">
                Credit Sentinel Enterprise is built for law firms, credit repair organizations, and B2B service providers that need volume processing, multi-user access, API integrations, and a dedicated support relationship. Custom pricing based on your volume and requirements.
              </p>
            </div>
          </div>
          <a href="mailto:sales@creditsentinel.com" className="shrink-0">
            <Button size="lg" className="bg-[#C00000] hover:bg-[#a00000] text-white border-0 px-8 h-12 font-semibold whitespace-nowrap">
              Contact Sales
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </a>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="py-20 px-6 bg-white">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-extrabold text-[#1F3864] text-center mb-12">Frequently Asked Questions</h2>
          <div className="space-y-6">
            {faq.map(item => (
              <div key={item.q} className="border-b border-slate-100 pb-6">
                <h3 className="font-bold text-[#1F3864] text-base mb-2">{item.q}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{item.a}</p>
              </div>
            ))}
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
            <Link href="/home" className="hover:text-white/80 transition-colors">Home</Link>
            <Link href="/" className="hover:text-white/80 transition-colors">Sign In</Link>
          </div>
          <p className="text-xs">Without Prejudice — UCC 1-308 &nbsp;|&nbsp; For licensed attorneys and paralegals only.</p>
        </div>
      </footer>
    </div>
  );
}
