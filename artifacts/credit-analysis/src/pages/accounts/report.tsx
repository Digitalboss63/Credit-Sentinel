import { useParams } from "wouter";
import { useGetAccount, useGetAccountViolations, useGetAccountProcessSteps } from "@workspace/api-client-react";
import { useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Shield, AlertTriangle, CheckCircle2, ArrowRight, Lock } from "lucide-react";

function useReportParams() {
  const params = new URLSearchParams(window.location.search);
  const sections = new Set((params.get("sections") || "").split(",").filter(Boolean));
  const mode = (params.get("mode") || "personal") as "personal" | "agent";
  return {
    mode,
    clientName: params.get("clientName") || "",
    caseRef:    params.get("caseRef") || "",
    agent:      params.get("agent") || "",
    sections,
  };
}

export default function AccountReport() {
  const { id } = useParams();
  const accountId = Number(id);
  const { mode, clientName, caseRef, agent, sections } = useReportParams();

  const { data: account, isLoading: loadingAccount } = useGetAccount(accountId);
  const { data: violations, isLoading: loadingViolations } = useGetAccountViolations(accountId);
  const { data: steps, isLoading: loadingSteps } = useGetAccountProcessSteps(accountId);

  const loading = loadingAccount || loadingViolations || loadingSteps;

  useEffect(() => {
    if (!loading && account) {
      setTimeout(() => window.print(), 600);
    }
  }, [loading, account]);

  if (loading) {
    return (
      <div className="p-10 space-y-4 max-w-3xl mx-auto">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!account) return <div className="p-10 text-center text-red-600">Account not found.</div>;

  const completedSteps = steps?.filter(s => s.completed) || [];
  const pendingSteps   = steps?.filter(s => !s.completed) || [];
  const progressPct    = steps?.length ? Math.round((completedSteps.length / steps.length) * 100) : 0;

  const groupedSteps = (steps || []).reduce((acc, step) => {
    if (!acc[step.phaseName]) acc[step.phaseName] = [];
    acc[step.phaseName].push(step);
    return acc;
  }, {} as Record<string, typeof steps>);

  const priorityColor: Record<string, string> = {
    IMMEDIATE: "#C00000",
    URGENT:    "#d97706",
    HIGH:      "#1F3864",
    PROTECT:   "#2E4057",
  };

  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  return (
    <>
      {/* ── PRINT CONTROLS (hidden when printing) ── */}
      <div className="no-print fixed top-0 left-0 right-0 bg-[#1F3864] text-white px-6 py-3 flex items-center justify-between z-50 shadow">
        <div className="flex items-center gap-3">
          <Shield className="h-5 w-5 text-[#C00000]" />
          <span className="font-bold text-sm">Credit Sentinel — Print Preview</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-white/60">{account.creditorName} Report</span>
          <button
            onClick={() => window.print()}
            className="bg-[#C00000] hover:bg-[#a00000] text-white text-sm font-semibold px-5 py-1.5 rounded transition-colors"
          >
            Print / Save as PDF
          </button>
          <button
            onClick={() => window.close()}
            className="text-white/60 hover:text-white text-sm px-3 py-1.5 rounded border border-white/20 hover:border-white/40 transition-colors"
          >
            Close
          </button>
        </div>
      </div>

      {/* ── PRINTABLE DOCUMENT ── */}
      <div className="report-body pt-14">
        <div className="page">

          {/* ── COVER / HEADER ── */}
          {sections.has("cover") && (
            <div className="cover-section">
              <div className="cover-header">
                <div className="cover-brand">
                  <div className="cover-logo-row">
                    <div className="cover-shield">CS</div>
                    <span className="cover-brand-name">Credit Sentinel</span>
                  </div>
                  <p className="cover-brand-sub">Legal Operations Platform</p>
                </div>
                <div className="cover-badge-row">
                  <span className="cover-badge" style={{ background: priorityColor[account.priority] || "#1F3864" }}>
                    {account.priority} PRIORITY
                  </span>
                </div>
              </div>

              <div className="cover-title-block">
                <h1 className="cover-title">Credit Dispute Report</h1>
                <h2 className="cover-subtitle">{account.creditorName}</h2>
                <p className="cover-acct">Account #{account.accountNumber} &nbsp;|&nbsp; Balance: ${account.balance?.toLocaleString() || "0"}</p>
              </div>

              <div className="cover-meta">
                {mode === "personal" ? (
                  <>
                    {clientName && <div className="cover-meta-row"><span className="cover-meta-label">Prepared For</span><span className="cover-meta-value">{clientName}</span></div>}
                    {!clientName && <div className="cover-meta-row"><span className="cover-meta-label">Report Type</span><span className="cover-meta-value">Personal Credit Dispute Report</span></div>}
                  </>
                ) : (
                  <>
                    {clientName && <div className="cover-meta-row"><span className="cover-meta-label">Client</span><span className="cover-meta-value">{clientName}</span></div>}
                    {agent && <div className="cover-meta-row"><span className="cover-meta-label">Credit Recovery Agent</span><span className="cover-meta-value">{agent}</span></div>}
                  </>
                )}
                {caseRef && <div className="cover-meta-row"><span className="cover-meta-label">Case Reference</span><span className="cover-meta-value">{caseRef}</span></div>}
                <div className="cover-meta-row"><span className="cover-meta-label">Date</span><span className="cover-meta-value">{today}</span></div>
                <div className="cover-meta-row"><span className="cover-meta-label">Dispute Progress</span><span className="cover-meta-value">{completedSteps.length} of {steps?.length || 0} steps complete ({progressPct}%)</span></div>
              </div>

              <div className="cover-ucc">
                Without Prejudice — UCC 1-308
                {mode === "agent" && " \u00a0|\u00a0 Prepared by a licensed Credit Recovery Agent"}
              </div>
            </div>
          )}

          {/* ── AI SUMMARY ── */}
          {sections.has("summary") && account.notes && (
            <div className="section">
              <div className="section-header">AI Analysis Summary</div>
              <div className="section-body">
                <p className="body-text">{account.notes}</p>
              </div>
            </div>
          )}

          {/* ── ACCOUNT PROFILE ── */}
          {sections.has("profile") && (
            <div className="section">
              <div className="section-header">Account Profile</div>
              <div className="section-body">
                <table className="info-table">
                  <tbody>
                    {[
                      ["Creditor",        account.creditorName],
                      ["Account Number",  account.accountNumber],
                      ["Balance",         `$${account.balance?.toLocaleString() || "0"}`],
                      ["Debt Type",       account.debtType],
                      ["Secured",         account.secured ? "Yes" : "No"],
                      ["Current Holder",  account.currentHolder],
                      ["Bureaus Reporting", account.bureaus],
                      ["SOL Status",      account.solStatus],
                      ["Priority",        account.priority],
                      ["FCRA Violation",  account.fcraViolation  ? "YES" : "No"],
                      ["FDCPA Violation", account.fdcpaViolation ? "YES" : "No"],
                      ["TILA Violation",  account.tilaViolation  ? "YES" : "No"],
                      ["Arbitration Clause", account.arbitrationClause ? "Yes" : "No"],
                    ].map(([label, val]) => (
                      <tr key={label}>
                        <td className="info-label">{label}</td>
                        <td className="info-value">{val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── VIOLATIONS ── */}
          {sections.has("violations") && (
            <div className="section">
              <div className="section-header section-header-red">Identified Legal Violations</div>
              <div className="section-body">
                {!violations?.length ? (
                  <p className="body-text muted">No violations identified for this account.</p>
                ) : (
                  <div className="violation-list">
                    {violations.map((v, i) => (
                      <div key={v.id} className="violation-item" style={{ borderLeft: `4px solid ${v.severity === "HIGH" ? "#C00000" : "#d97706"}` }}>
                        <div className="violation-top">
                          <span className="violation-statute" style={{ color: v.severity === "HIGH" ? "#C00000" : "#d97706" }}>{v.statute}</span>
                          <span className="violation-type">{v.violationType}</span>
                          <span className={`violation-severity ${v.severity === "HIGH" ? "severity-high" : "severity-med"}`}>{v.severity}</span>
                        </div>
                        <p className="violation-desc">{v.description}</p>
                        <div className="violation-action">
                          <span className="action-arrow">→</span>
                          <span>{v.actionRequired}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── DISPUTE PROCESS STEPS ── */}
          {sections.has("steps") && (
            <div className="section">
              <div className="section-header">Dispute Process Strategy</div>
              <div className="section-body">

                {/* Progress bar */}
                <div className="progress-row">
                  <div className="progress-bar-bg">
                    <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
                  </div>
                  <span className="progress-label">{completedSteps.length} / {steps?.length || 0} steps complete</span>
                </div>

                {Object.entries(groupedSteps).map(([phase, phaseSteps]) => (
                  <div key={phase} className="phase-block">
                    <div className="phase-label">Phase: {phase}</div>
                    {phaseSteps?.map(step => (
                      <div key={step.id} className={`step-item ${step.completed ? "step-done" : sections.has("pending_only") && step.id !== pendingSteps[0]?.id ? "step-locked" : ""}`}>
                        <div className="step-status-col">
                          {step.completed
                            ? <span className="step-check">✓</span>
                            : <span className="step-num">{step.stepNumber}</span>
                          }
                        </div>
                        <div className="step-content">
                          <div className="step-title" style={{ textDecoration: step.completed ? "line-through" : "none", opacity: step.completed ? 0.6 : 1 }}>
                            {step.title}
                          </div>
                          {sections.has("step_detail") && !step.completed && (
                            <>
                              <p className="step-desc">{step.description}</p>
                              <div className="step-authority">Authority: {step.legalAuthority}</div>
                              {step.deadline && <div className="step-deadline">Deadline: {step.deadline}</div>}
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── FOOTER ── */}
          <div className="report-footer">
            <div className="footer-left">
              <strong>Credit Sentinel</strong> — Legal Operations Platform
            </div>
            <div className="footer-center">
              Without Prejudice — UCC 1-308
            </div>
            <div className="footer-right">
              {today}
            </div>
          </div>
        </div>
      </div>

      {/* ── PRINT STYLES ── */}
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; color: #1a1a1a; background: #f5f5f5; }

        .report-body { background: #f5f5f5; min-height: 100vh; padding: 24px; }
        .page { background: white; max-width: 850px; margin: 0 auto; padding: 48px 56px; box-shadow: 0 2px 20px rgba(0,0,0,0.12); }

        /* Cover */
        .cover-section { border-bottom: 3px solid #1F3864; padding-bottom: 32px; margin-bottom: 32px; }
        .cover-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 28px; }
        .cover-brand {}
        .cover-logo-row { display: flex; align-items: center; gap: 10px; }
        .cover-shield { background: #1F3864; color: white; font-weight: 900; font-size: 14px; width: 36px; height: 36px; border-radius: 8px; display: flex; align-items: center; justify-content: center; }
        .cover-brand-name { font-size: 20px; font-weight: 800; color: #1F3864; }
        .cover-brand-sub { font-size: 10px; color: #888; margin-top: 2px; margin-left: 46px; }
        .cover-badge-row {}
        .cover-badge { color: white; font-size: 9px; font-weight: 700; letter-spacing: 1px; padding: 4px 10px; border-radius: 20px; }
        .cover-title-block { margin-bottom: 24px; }
        .cover-title { font-size: 28px; font-weight: 900; color: #1F3864; line-height: 1.2; }
        .cover-subtitle { font-size: 20px; font-weight: 700; color: #C00000; margin-top: 6px; }
        .cover-acct { font-size: 11px; color: #666; margin-top: 4px; }
        .cover-meta { background: #f8f9fa; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px 20px; margin-bottom: 20px; }
        .cover-meta-row { display: flex; gap: 16px; padding: 4px 0; border-bottom: 1px solid #eee; }
        .cover-meta-row:last-child { border-bottom: none; }
        .cover-meta-label { font-weight: 600; color: #555; font-size: 10pt; min-width: 140px; }
        .cover-meta-value { color: #1a1a1a; font-size: 10pt; }
        .cover-ucc { font-size: 8.5pt; color: #999; text-align: center; font-style: italic; margin-top: 12px; }

        /* Sections */
        .section { margin-bottom: 28px; }
        .section-header { background: #1F3864; color: white; font-size: 12pt; font-weight: 700; padding: 8px 14px; border-radius: 4px 4px 0 0; letter-spacing: 0.3px; }
        .section-header-red { background: #C00000; }
        .section-body { border: 1px solid #e0e0e0; border-top: none; padding: 16px; border-radius: 0 0 4px 4px; }

        /* Info table */
        .info-table { width: 100%; border-collapse: collapse; }
        .info-table tr:nth-child(even) { background: #f8f9fa; }
        .info-label { font-weight: 600; color: #555; padding: 5px 10px 5px 4px; font-size: 10pt; width: 40%; }
        .info-value { color: #1a1a1a; padding: 5px 4px; font-size: 10pt; }

        /* Violations */
        .violation-list { display: flex; flex-direction: column; gap: 12px; }
        .violation-item { padding: 12px; background: #fafafa; border-radius: 0 4px 4px 0; }
        .violation-top { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; flex-wrap: wrap; }
        .violation-statute { font-family: monospace; font-size: 9.5pt; font-weight: 700; }
        .violation-type { font-size: 9pt; color: #666; }
        .violation-severity { font-size: 8pt; font-weight: 700; padding: 2px 6px; border-radius: 10px; }
        .severity-high { background: #fee2e2; color: #C00000; }
        .severity-med { background: #fef3c7; color: #d97706; }
        .violation-desc { font-size: 10pt; color: #1a1a1a; margin-bottom: 6px; line-height: 1.4; }
        .violation-action { font-size: 9.5pt; color: #444; display: flex; align-items: flex-start; gap: 6px; }
        .action-arrow { color: #1F3864; font-weight: 700; }

        /* Progress */
        .progress-row { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
        .progress-bar-bg { flex: 1; height: 8px; background: #e5e7eb; border-radius: 4px; overflow: hidden; }
        .progress-bar-fill { height: 100%; background: #1F3864; border-radius: 4px; transition: width 0.3s; }
        .progress-label { font-size: 9.5pt; color: #555; white-space: nowrap; min-width: 160px; text-align: right; }

        /* Steps */
        .phase-block { margin-bottom: 16px; }
        .phase-label { font-size: 9pt; font-weight: 700; color: #1F3864; text-transform: uppercase; letter-spacing: 0.5px; background: #EEF1F7; padding: 4px 8px; border-radius: 3px; margin-bottom: 6px; }
        .step-item { display: flex; gap: 12px; padding: 8px 4px; border-bottom: 1px solid #f0f0f0; align-items: flex-start; }
        .step-item:last-child { border-bottom: none; }
        .step-status-col { width: 28px; text-align: center; flex-shrink: 0; padding-top: 1px; }
        .step-check { color: #16a34a; font-weight: 700; font-size: 13pt; }
        .step-num { display: inline-flex; align-items: center; justify-content: center; background: #1F3864; color: white; border-radius: 50%; width: 22px; height: 22px; font-size: 9pt; font-weight: 700; }
        .step-content { flex: 1; }
        .step-title { font-weight: 600; font-size: 10.5pt; color: #1a1a1a; line-height: 1.3; }
        .step-desc { font-size: 9.5pt; color: #444; margin-top: 4px; line-height: 1.5; }
        .step-authority { font-family: monospace; font-size: 8.5pt; color: #1F3864; background: #EEF1F7; display: inline-block; padding: 2px 6px; border-radius: 3px; margin-top: 5px; }
        .step-deadline { font-size: 8.5pt; color: #C00000; font-weight: 600; margin-top: 4px; }
        .step-done .step-title { color: #aaa; }
        .step-locked { opacity: 0.4; }

        /* Body text */
        .body-text { font-size: 10.5pt; line-height: 1.6; color: #333; }
        .muted { color: #888; }

        /* Footer */
        .report-footer { border-top: 2px solid #1F3864; margin-top: 32px; padding-top: 12px; display: flex; justify-content: space-between; font-size: 8.5pt; color: #888; }

        /* Print overrides */
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          .report-body { background: white !important; padding: 0 !important; }
          .page { box-shadow: none !important; max-width: 100% !important; padding: 20px 32px !important; }

          .section { page-break-inside: avoid; }
          .phase-block { page-break-inside: avoid; }
          .violation-item { page-break-inside: avoid; }

          @page {
            size: letter portrait;
            margin: 0.75in 0.75in 0.75in 0.75in;
          }
        }
      `}</style>
    </>
  );
}
