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
import { FileText, Copy, Trash2, Loader2, Download, BookOpen } from "lucide-react";
import type { Document } from "@workspace/api-client-react";

const API_BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") + "/api";

export default function DocumentsList() {
  const { data: documents, isLoading } = useListDocuments();
  const deleteDoc = useDeleteDocument();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);

  const handleDelete = (id: number) => {
    if(!confirm("Are you sure you want to delete this document?")) return;
    deleteDoc.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListDocumentsQueryKey() });
        toast({ title: "Document deleted" });
      }
    });
  };

  const handleCopy = () => {
    if(selectedDoc) {
      navigator.clipboard.writeText(selectedDoc.content);
      toast({ title: "Copied to clipboard" });
    }
  };

  const [v5Loading, setV5Loading] = useState(false);

  const handleDownloadV5 = async () => {
    setV5Loading(true);
    try {
      const res = await fetch(`${API_BASE}/volumes/v5/download`, { credentials: "include" });
      if (!res.ok) throw new Error("Generation failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Lamont_TransUnion_FinalPlan_Vol5.docx";
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: "Volume V downloaded successfully" });
    } catch {
      toast({ title: "Download failed", description: "Check API server logs", variant: "destructive" });
    } finally {
      setV5Loading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-primary">Document Library</h1>
        <p className="text-muted-foreground mt-1">Generated dispute letters, notices, and legal demands.</p>
      </div>

      <div className="rounded-lg border-2 border-[#C00000] bg-[#FFECEC] p-5 flex items-start gap-4">
        <BookOpen className="h-8 w-8 text-[#C00000] shrink-0 mt-0.5" />
        <div className="flex-1">
          <div className="font-bold text-[#7B0000] text-lg">Volume V — TransUnion Final Three-Bureau Master Plan</div>
          <div className="text-sm text-[#7B0000] mt-1">
            Lamont Houser Junior — Complete cross-bureau analysis (TU + EXP + EFX), TitleMax confirmation, discrepancy report, duplicate tradeline flags, immediate action table, and master deletion timeline.
          </div>
        </div>
        <Button
          onClick={handleDownloadV5}
          disabled={v5Loading}
          className="bg-[#C00000] hover:bg-[#900000] text-white shrink-0"
        >
          {v5Loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
          {v5Loading ? "Building..." : "Download DOCX"}
        </Button>
      </div>

      {isLoading ? (
        <div className="grid md:grid-cols-3 gap-4">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : documents?.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-lg border border-dashed">
          <FileText className="h-12 w-12 mx-auto text-muted-foreground opacity-50 mb-3" />
          <h3 className="text-lg font-medium text-foreground">No documents generated yet</h3>
          <p className="text-sm text-muted-foreground mt-1">Generate documents from individual account profiles.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-4">
          {documents?.map(doc => (
            <Card key={doc.id} className="flex flex-col hover:border-primary/50 transition-colors group">
              <CardHeader className="pb-3 border-b bg-slate-50/50">
                <Badge variant="outline" className="w-fit text-xs font-mono bg-white mb-2">{doc.documentType.replace(/_/g, ' ')}</Badge>
                <CardTitle className="text-base line-clamp-1">{doc.documentName}</CardTitle>
                <div className="text-xs text-muted-foreground mt-1">
                  Generated {format(new Date(doc.createdAt), "MMM d, yyyy")}
                </div>
              </CardHeader>
              <CardContent className="pt-4 flex-1">
                <div className="text-sm text-muted-foreground line-clamp-3 font-serif bg-slate-50 p-2 rounded border border-dashed">
                  {doc.content}
                </div>
              </CardContent>
              <CardFooter className="pt-0 flex gap-2 border-t p-3 bg-slate-50/30">
                <Button variant="default" size="sm" className="flex-1" onClick={() => setSelectedDoc(doc)} data-testid={`button-view-doc-${doc.id}`}>
                  View
                </Button>
                <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive px-2" onClick={() => handleDelete(doc.id)} disabled={deleteDoc.isPending}>
                  {deleteDoc.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!selectedDoc} onOpenChange={(o) => !o && setSelectedDoc(null)}>
        <DialogContent className="max-w-4xl h-[80vh] flex flex-col">
          <DialogHeader className="border-b pb-4 flex flex-row items-center justify-between">
            <div>
              <DialogTitle className="text-xl">{selectedDoc?.documentName}</DialogTitle>
              <div className="flex gap-2 mt-2">
                <Badge variant="secondary">{selectedDoc?.documentType.replace(/_/g, ' ')}</Badge>
                {selectedDoc?.createdAt && <span className="text-xs text-muted-foreground my-auto">{format(new Date(selectedDoc.createdAt), "PPP p")}</span>}
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleCopy} data-testid="button-copy-doc">
                <Copy className="h-4 w-4 mr-2" />
                Copy Text
              </Button>
              <Button onClick={() => {
                const blob = new Blob([selectedDoc?.content || ''], {type: 'text/plain'});
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${selectedDoc?.documentName || 'document'}.txt`;
                a.click();
              }}>
                <Download className="h-4 w-4 mr-2" />
                Download
              </Button>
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
