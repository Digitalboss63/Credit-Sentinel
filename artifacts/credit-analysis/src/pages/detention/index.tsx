import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, Plus, Search, ChevronRight, Clock, FileText, Shield } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const API = import.meta.env.BASE_URL?.replace(/\/$/, "") + "/api";

interface DetentionCase {
  id: number;
  detaineeFullName: string;
  facilityName: string;
  county: string;
  bookingDate: string;
  releaseDate: string;
  daysHeld: number | null;
  caseNumber: string;
  patternFlag: boolean;
  status: string;
  senderRole: string;
  createdAt: string;
}

function statusColor(c: DetentionCase) {
  if (c.patternFlag) return "bg-red-100 border-l-4 border-l-red-500";
  if (!c.releaseDate) return "bg-amber-50 border-l-4 border-l-amber-400";
  return "bg-slate-50 border-l-4 border-l-slate-300";
}

export default function DetentionCaseList() {
  const [search, setSearch] = useState("");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: cases = [], isLoading } = useQuery<DetentionCase[]>({
    queryKey: ["detention-cases"],
    queryFn: () => fetch(`${API}/detention/cases`).then(r => r.json()),
  });

  const filtered = cases.filter(c =>
    c.detaineeFullName.toLowerCase().includes(search.toLowerCase()) ||
    (c.facilityName ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (c.county ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const activeCases = cases.filter(c => !c.releaseDate);
  const flaggedCases = cases.filter(c => c.patternFlag);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">

      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#1F3864]">Detention Response</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Generate letters and track detention cases — inside or outside the facility.
          </p>
        </div>
        <Button
          className="bg-[#1F3864] hover:bg-[#162d52] text-white"
          onClick={() => navigate("/detention/new")}
        >
          <Plus className="h-4 w-4 mr-2" /> Open New Case
        </Button>
      </div>

      {/* Stats row */}
      {!isLoading && cases.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-2xl font-bold text-[#1F3864]">{cases.length}</div>
              <div className="text-xs text-muted-foreground">Total Cases</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-2xl font-bold text-amber-600">{activeCases.length}</div>
              <div className="text-xs text-muted-foreground">Still Detained</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-2xl font-bold text-red-600">{flaggedCases.length}</div>
              <div className="text-xs text-muted-foreground">Pattern Flagged</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Search */}
      {cases.length > 0 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, facility, or county..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      )}

      {/* Case List */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center space-y-4">
            <Shield className="h-12 w-12 mx-auto text-[#1F3864] opacity-30" />
            <div>
              <p className="font-semibold text-[#1F3864] text-lg">
                {cases.length === 0 ? "No detention cases yet" : "No cases match your search"}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {cases.length === 0
                  ? "Open a new case to start generating letters."
                  : "Try a different search term."}
              </p>
            </div>
            {cases.length === 0 && (
              <Button className="bg-[#1F3864] hover:bg-[#162d52] text-white" onClick={() => navigate("/detention/new")}>
                <Plus className="h-4 w-4 mr-2" /> Open First Case
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map(c => (
            <Link key={c.id} href={`/detention/${c.id}`}>
              <div className={`rounded-lg border p-4 cursor-pointer hover:shadow-md transition-shadow ${statusColor(c)}`}>
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#1F3864] text-base">{c.detaineeFullName}</span>
                      {c.patternFlag && (
                        <Badge className="bg-red-600 text-white text-xs">Pattern Flagged</Badge>
                      )}
                      {!c.releaseDate && (
                        <Badge className="bg-amber-500 text-white text-xs">Still Detained</Badge>
                      )}
                      {c.releaseDate && (
                        <Badge variant="outline" className="text-xs">Released</Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                      {c.facilityName && <span>{c.facilityName}</span>}
                      {c.county && <span>{c.county} County</span>}
                      {c.bookingDate && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Booked {c.bookingDate}
                        </span>
                      )}
                      {c.daysHeld != null && !c.releaseDate && (
                        <span className="font-medium text-amber-700">{c.daysHeld} days held</span>
                      )}
                      {c.caseNumber && <span>Case #{c.caseNumber}</span>}
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground mt-1 flex-shrink-0" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* QR Deep Link Notice */}
      <Card className="bg-[#1F3864]/5 border-[#1F3864]/20">
        <CardContent className="py-4">
          <p className="text-xs text-[#1F3864] font-medium">
            Book users: QR codes in your book link directly to this module.
            Each document type opens on its own screen — no setup required.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
