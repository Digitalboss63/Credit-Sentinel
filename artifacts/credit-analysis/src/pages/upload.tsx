import { useState, useRef, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useAnalyzeCreditReport, CreditReportAnalysis } from "@workspace/api-client-react";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { AlertCircle, CheckCircle2, Loader2, UploadCloud, FileText, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const formSchema = z.object({
  clientName: z.string().optional(),
  state: z.string().optional(),
  reportText: z.string().optional(),
});

const API_BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") + "/api";

function formatBytes(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(1) + " MB";
}

export default function UploadReport() {
  const { toast } = useToast();
  const analyzeReport = useAnalyzeCreditReport();
  const [result, setResult] = useState<CreditReportAnalysis | null>(null);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { clientName: "", state: "", reportText: "" },
  });

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) setDroppedFile(file);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => setIsDragging(false), []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setDroppedFile(file);
  };

  async function uploadFile() {
    if (!droppedFile) return;
    setUploading(true);
    setResult(null);

    // Large credit report PDFs can take 60-120 seconds for AI analysis.
    // Use a 5-minute timeout so the proxy doesn't cut the connection early.
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5 * 60 * 1000);

    try {
      const fd = new FormData();
      fd.append("file", droppedFile);
      const clientName = form.getValues("clientName");
      const state = form.getValues("state");
      if (clientName) fd.append("clientName", clientName);
      if (state) fd.append("state", state);

      const res = await fetch(`${API_BASE}/credit-report/upload`, {
        method: "POST",
        body: fd,
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setResult(data);
      toast({
        title: "Analysis Complete",
        description: `Found ${data.accountsFound} accounts and created ${data.accountsCreated} records.`,
      });
    } catch (err: any) {
      const msg = err.name === "AbortError"
        ? "Analysis timed out after 5 minutes. Check the Accounts page — records may still have been created."
        : err.message;
      toast({ variant: "destructive", title: "Upload Failed", description: msg });
    } finally {
      clearTimeout(timeoutId);
      setUploading(false);
    }
  }

  function onSubmit(values: z.infer<typeof formSchema>) {
    if (!values.reportText?.trim()) {
      form.setError("reportText", { message: "Credit report text is required." });
      return;
    }
    setResult(null);
    analyzeReport.mutate({ data: { ...values, reportText: values.reportText } }, {
      onSuccess: (data) => {
        setResult(data);
        toast({
          title: "Analysis Complete",
          description: `Found ${data.accountsFound} accounts and created ${data.accountsCreated} records.`,
        });
      },
      onError: (error) => {
        toast({ variant: "destructive", title: "Analysis Failed", description: error.error || "An error occurred." });
      }
    });
  }

  const busy = uploading || analyzeReport.isPending;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-primary">Upload Credit Report</h1>
        <p className="text-muted-foreground mt-1">Upload a file or paste text — AI will extract tradelines, flag violations, and build dispute workflows.</p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Client Name (Optional)</label>
              <Input placeholder="John Doe" {...form.register("clientName")} data-testid="input-client-name" />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">State (Optional)</label>
              <Input placeholder="GA" {...form.register("state")} data-testid="input-state" />
            </div>
          </div>

          <Tabs defaultValue="file">
            <TabsList className="w-full">
              <TabsTrigger value="file" className="flex-1">File Upload</TabsTrigger>
              <TabsTrigger value="paste" className="flex-1">Paste Text</TabsTrigger>
            </TabsList>

            <TabsContent value="file">
              <Card>
                <CardContent className="pt-6">
                  <div
                    data-testid="drop-zone"
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onClick={() => !droppedFile && fileInputRef.current?.click()}
                    className={[
                      "border-2 border-dashed rounded-lg p-10 text-center transition-colors",
                      isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/30",
                      droppedFile ? "cursor-default" : "cursor-pointer",
                    ].join(" ")}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.docx,.txt,.doc"
                      className="hidden"
                      onChange={handleFileSelect}
                      data-testid="input-file"
                    />

                    {droppedFile ? (
                      <div className="flex items-center justify-center gap-3">
                        <FileText className="h-8 w-8 text-primary shrink-0" />
                        <div className="text-left">
                          <p className="font-medium text-sm truncate max-w-xs">{droppedFile.name}</p>
                          <p className="text-xs text-muted-foreground">{formatBytes(droppedFile.size)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setDroppedFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                          className="ml-2 text-muted-foreground hover:text-destructive"
                          aria-label="Remove file"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <UploadCloud className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
                        <p className="font-medium text-sm">Drop your file here or click to browse</p>
                        <p className="text-xs text-muted-foreground mt-1">PDF, DOCX, or TXT — up to 20 MB</p>
                      </>
                    )}
                  </div>

                  <Button
                    className="w-full mt-4"
                    disabled={!droppedFile || busy}
                    onClick={uploadFile}
                    data-testid="button-upload-analyze"
                  >
                    {uploading ? (
                      <><Loader2 className="mr-2 h-4 w-4 animate-spin" />AI is analyzing your document...</>
                    ) : "Analyze File"}
                  </Button>

                  {uploading && (
                    <p className="text-xs text-muted-foreground text-center mt-2">
                      Large credit reports can take 1–2 minutes to process. Please do not close or refresh this page.
                    </p>
                  )}

                  {!uploading && droppedFile && (
                    <p className="text-xs text-muted-foreground text-center mt-2">
                      Analysis may take 1–2 minutes for large files. The page will update automatically when complete.
                    </p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="paste">
              <Card>
                <CardHeader>
                  <CardTitle>Paste Report Text</CardTitle>
                  <CardDescription>Copy and paste the full text from the credit file.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                      <FormField
                        control={form.control}
                        name="reportText"
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <Textarea
                                placeholder="Paste Experian, Equifax, or TransUnion report text here..."
                                className="min-h-[260px] font-mono text-xs"
                                {...field}
                                data-testid="input-report-text"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button type="submit" className="w-full" disabled={busy} data-testid="button-analyze">
                        {analyzeReport.isPending ? (
                          <><Loader2 className="mr-2 h-4 w-4 animate-spin" />AI is analyzing your credit report...</>
                        ) : "Analyze Report"}
                      </Button>
                    </form>
                  </Form>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        <div className="space-y-6">
          {result && (
            <Alert className="bg-success border-green-200">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertTitle className="text-green-800 font-semibold">Analysis Successful</AlertTitle>
              <AlertDescription className="text-green-700 mt-2 space-y-2">
                <p>{result.summary}</p>
                <div className="font-medium">
                  • {result.accountsFound} Accounts Found<br />
                  • {result.accountsCreated} Accounts Created
                </div>
                <Link href="/accounts" className="inline-block mt-4 text-sm font-medium underline" data-testid="link-view-accounts">
                  View Account Registry
                </Link>
              </AlertDescription>
            </Alert>
          )}

          <Card className="bg-info">
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-primary" />
                Instructions
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-2 text-primary/80">
              <p>1. Drop or select a PDF, Word doc, or text file from the client's credit file.</p>
              <p>2. The AI will automatically extract all tradelines, identify FCRA/FDCPA/TILA violations, and build the full 12-phase dispute strategy per account.</p>
              <p>3. Use the Paste Text tab if you prefer to copy text directly.</p>
              <p className="pt-1 border-t border-primary/20 text-xs font-medium">
                Note: AI analysis of a full credit report typically takes 1–2 minutes. The spinner will stay active — do not close the page until the analysis completes.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
