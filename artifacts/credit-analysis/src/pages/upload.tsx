import { useState } from "react";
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
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const formSchema = z.object({
  clientName: z.string().optional(),
  state: z.string().optional(),
  reportText: z.string().min(10, "Credit report text is required to analyze"),
});

export default function UploadReport() {
  const { toast } = useToast();
  const analyzeReport = useAnalyzeCreditReport();
  const [result, setResult] = useState<CreditReportAnalysis | null>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      clientName: "",
      state: "",
      reportText: "",
    },
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    setResult(null);
    analyzeReport.mutate({ data: values }, {
      onSuccess: (data) => {
        setResult(data);
        toast({
          title: "Analysis Complete",
          description: `Found ${data.accountsFound} accounts and created ${data.accountsCreated} records.`,
        });
      },
      onError: (error) => {
        toast({
          variant: "destructive",
          title: "Analysis Failed",
          description: error.error || "An error occurred during analysis.",
        });
      }
    });
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-primary">Upload Credit Report</h1>
        <p className="text-muted-foreground mt-1">Submit raw credit report text for AI violation analysis and account extraction.</p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Report Details</CardTitle>
              <CardDescription>Paste the text content of the credit file.</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="clientName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Client Name (Optional)</FormLabel>
                          <FormControl>
                            <Input placeholder="John Doe" {...field} data-testid="input-client-name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="state"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>State (Optional)</FormLabel>
                          <FormControl>
                            <Input placeholder="TX" {...field} data-testid="input-state" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="reportText"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Raw Credit Report Text</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Paste Experian, Equifax, or TransUnion report text here..." 
                            className="min-h-[300px] font-mono text-xs"
                            {...field} 
                            data-testid="input-report-text"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button type="submit" className="w-full" disabled={analyzeReport.isPending} data-testid="button-analyze">
                    {analyzeReport.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        AI is analyzing your credit report...
                      </>
                    ) : "Analyze Report"}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {result && (
            <Alert className="bg-success border-green-200">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertTitle className="text-green-800 font-semibold">Analysis Successful</AlertTitle>
              <AlertDescription className="text-green-700 mt-2 space-y-2">
                <p>{result.summary}</p>
                <div className="font-medium">
                  • {result.accountsFound} Accounts Found<br/>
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
              <p>1. Copy the full text from the client's credit report (all 3 bureaus if possible).</p>
              <p>2. Paste into the text area.</p>
              <p>3. The AI will automatically extract tradelines, identify potential FCRA/FDCPA violations, and calculate Statutes of Limitations.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
