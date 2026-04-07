import { useListDocuments, useDeleteDocument, getListDocumentsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { FileText, Copy, Trash2, Loader2, Download, BookOpen, FileDown } from "lucide-react";
import type { Document } from "@workspace/api-client-react";

const API_BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") + "/api";

async function downloadFile(url: string, filename: string, toast: ReturnType<typeof useToast>["toast"]) {
  try {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) throw new Error("Download failed");
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(objectUrl);
  } catch {
    toast({ title: "Download failed", description: "Check that the API server is running.", variant: "destructive" });
  }
}

function safeFilename(name: string) {
  return name.replace(/[^a-zA-Z0-9\s\-]/g, "").trim().replace(/\s+/g, "_");
}

export default function DocumentsList() {
  const { data: documents, isLoading } = useListDocuments();
  const deleteDoc = useDeleteDocument();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [v5Loading, setV5Loading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [downloadingFormat, setDownloadingFormat] = useState<"docx" | "pdf" | null>(null);

  const handleDelete = (id: number) => {
    if (!confirm("Are you sure you want to delete this document?")) return;
    deleteDoc.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListDocumentsQueryKey() });
        toast({ title: "Document deleted" });
      },
    });
  };

  const handleCopy = () => {
    if (selectedDoc) {
      navigator.clipboard.writeText(selectedDoc.content);
      toast({ title: "Copied to clipboard" });
    }
  };

  const handleDownload = async (doc: Document, format: "docx" | "pdf") => {
    setDownloadingId(doc.id);
    setDownloadingFormat(format);
    const ext = format === "docx" ? ".docx" : ".pdf";
    await downloadFile(
      `${API_BASE}/documents/${doc.id}/download/${format}`,
      `${safeFilename(doc.documentName)}${ext}`,
      toast
    );
    setDownloadingId(null);
    setDownloadingFormat(null);
  };

  const handleDownloadV5 = async (format: "docx" | "pdf" = "docx") => {
    setV5Loading(true);
    try {
      const url = format === "docx"
        ? `${API_BASE}/volumes/v5/download`
        : `${API_BASE}/volumes/v5/download/pdf`;
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Generation failed");
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `Lamont_TransUnion_FinalPlan_Vol5.${format}`;
      a.click();
      URL.revokeObjectURL(objectUrl);
      toast({ title: `Volume V downloaded as ${format.toUpperCase()}` });
    } catch {
      toast({ title: "Download failed", variant: "destructive" });
    } finally {
      setV5Loading(false);
    }
  };

  const isDownloading = (id: number, format: "docx" | "pdf") =>
    downloadingId === id && downloadingFormat === format;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-primary">Document Library</h1>
        <p className="text-muted-foreground mt-1">Generated dispute letters, notices, and legal demands.</p>
      </div>

      {/* Volume V banner */}
      <div className="rounded-lg border-2 border-[#C00000] bg-[#FFECEC] p-5 flex items-start gap-4">
        <BookOpen className="h-8 w-8 text-[#C00000] shrink-0 mt-0.5" />
        <div className="flex-1">
          <div className="font-bold text-[#7B0000] text-lg">Volume V — TransUnion Final Three-Bureau Master Plan</div>
          <div className="text-sm text-[#7B0000] mt-1">
            Lamont Houser Junior — Complete cross-bureau analysis (TU + EXP + EFX), TitleMax confirmation, discrepancy report, duplicate tradeline flags, immediate action table, and master deletion timeline.
          </div>
        </div>
        <div className="flex flex-col gap-2 shrink-0">
          <Button
            onClick={() => handleDownloadV5("docx")}
            disabled={v5Loading}
            className="bg-[#C00000] hover:bg-[#900000] text-white"
            size="sm"
          >
            {v5Loading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Download className="h-3.5 w-3.5 mr-1.5" />}
            Word (.docx)
          </Button>
          <Button
            onClick={() => handleDownloadV5("pdf")}
            disabled={v5Loading}
            variant="outline"
            className="border-[#C00000] text-[#C00000] hover:bg-[#FFECEC]"
            size="sm"
          >
            {v5Loading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <FileDown className="h-3.5 w-3.5 mr-1.5" />}
            PDF (.pdf)
          </Button>
        </div>
      </div>

      {/* Document cards */}
      {isLoading ? (
        <div className="grid md:grid-cols-3 gap-4">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      ) : documents?.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-lg border border-dashed">
          <FileText className="h-12 w-12 mx-auto text-muted-foreground opacity-50 mb-3" />
          <h3 className="text-lg font-medium text-foreground">No documents generated yet</h3>
          <p className="text-sm text-muted-foreground mt-1">Generate documents from individual account profiles.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-4">
          {documents?.map((doc) => (
            <Card key={doc.id} className="flex flex-col hover:border-primary/50 transition-colors group">
              <CardHeader className="pb-3 border-b bg-slate-50/50">
                <Badge variant="outline" className="w-fit text-xs font-mono bg-white mb-2">
                  {doc.documentType.replace(/_/g, " ")}
                </Badge>
                <CardTitle className="text-sm line-clamp-2 leading-snug">{doc.documentName}</CardTitle>
                <div className="text-xs text-muted-foreground mt-1">
                  {format(new Date(doc.createdAt), "MMM d, yyyy")}
                </div>
              </CardHeader>
              <CardContent className="pt-3 flex-1">
                <div className="text-xs text-muted-foreground line-clamp-3 font-serif bg-slate-50 p-2 rounded border border-dashed">
                  {doc.content}
                </div>
              </CardContent>
              <CardFooter className="pt-0 flex flex-col gap-1.5 border-t p-3 bg-slate-50/30">
                <Button
                  variant="default"
                  size="sm"
                  className="w-full text-xs"
                  onClick={() => setSelectedDoc(doc)}
                  data-testid={`button-view-doc-${doc.id}`}
                >
                  View Full Document
                </Button>
                <div className="flex gap-1.5 w-full">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs gap-1"
                    onClick={() => handleDownload(doc, "docx")}
                    disabled={isDownloading(doc.id, "docx")}
                    title="Download as Word"
                  >
                    {isDownloading(doc.id, "docx") ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
                    Word
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs gap-1"
                    onClick={() => handleDownload(doc, "pdf")}
                    disabled={isDownloading(doc.id, "pdf")}
                    title="Download as PDF"
                  >
                    {isDownloading(doc.id, "pdf") ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileDown className="h-3 w-3" />}
                    PDF
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive px-2"
                    onClick={() => handleDelete(doc.id)}
                    disabled={deleteDoc.isPending}
                    title="Delete"
                  >
                    {deleteDoc.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                  </Button>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* View dialog */}
      <Dialog open={!!selectedDoc} onOpenChange={(o) => !o && setSelectedDoc(null)}>
        <DialogContent className="max-w-4xl h-[85vh] flex flex-col">
          <DialogHeader className="border-b pb-4">
            <DialogTitle className="text-xl">{selectedDoc?.documentName}</DialogTitle>
            <div className="flex items-center justify-between mt-2">
              <div className="flex gap-2">
                <Badge variant="secondary">{selectedDoc?.documentType.replace(/_/g, " ")}</Badge>
                {selectedDoc?.createdAt && (
                  <span className="text-xs text-muted-foreground my-auto">
                    {format(new Date(selectedDoc.createdAt), "PPP")}
                  </span>
                )}
              </div>
              {/* Download buttons in dialog */}
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleCopy} data-testid="button-copy-doc">
                  <Copy className="h-3.5 w-3.5 mr-1.5" />
                  Copy Text
                </Button>
                <Button
                  size="sm"
                  className="bg-[#1F3864] hover:bg-[#162d52] text-white"
                  onClick={() => selectedDoc && handleDownload(selectedDoc, "docx")}
                  disabled={!selectedDoc || isDownloading(selectedDoc.id, "docx")}
                >
                  {selectedDoc && isDownloading(selectedDoc.id, "docx")
                    ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    : <Download className="h-3.5 w-3.5 mr-1.5" />}
                  Word (.docx)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-[#1F3864] text-[#1F3864] hover:bg-blue-50"
                  onClick={() => selectedDoc && handleDownload(selectedDoc, "pdf")}
                  disabled={!selectedDoc || isDownloading(selectedDoc.id, "pdf")}
                >
                  {selectedDoc && isDownloading(selectedDoc.id, "pdf")
                    ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    : <FileDown className="h-3.5 w-3.5 mr-1.5" />}
                  PDF (.pdf)
                </Button>
              </div>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-auto p-6 bg-slate-50 font-serif whitespace-pre-wrap text-sm leading-relaxed border rounded-md my-4">
            {selectedDoc?.content}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
