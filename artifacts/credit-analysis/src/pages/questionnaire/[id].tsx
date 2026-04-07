import { useParams, Link, useLocation } from "wouter";
import { useGetQuestionnaire, useSubmitQuestionnaire, useGetAccount } from "@workspace/api-client-react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ChevronLeft, Loader2, Save } from "lucide-react";
import { useEffect } from "react";

const formSchema = z.object({
  answers: z.array(z.object({
    questionId: z.string(),
    answer: z.string().min(1, "Answer is required"),
  }))
});

export default function QuestionnairePage() {
  const { id } = useParams();
  const accountId = Number(id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: account, isLoading: isLoadingAccount } = useGetAccount(accountId);
  const { data: questionnaire, isLoading: isLoadingQ } = useGetQuestionnaire(accountId);
  const submitQ = useSubmitQuestionnaire();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { answers: [] }
  });

  useEffect(() => {
    if (questionnaire?.questions) {
      form.reset({
        answers: questionnaire.questions.map(q => ({
          questionId: q.id,
          answer: q.answer || "",
        }))
      });
    }
  }, [questionnaire, form]);

  const { fields } = useFieldArray({
    control: form.control,
    name: "answers"
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    submitQ.mutate({ accountId: accountId, data: values }, {
      onSuccess: () => {
        toast({ title: "Questionnaire Saved", description: "Answers recorded successfully." });
        setLocation(`/accounts/${accountId}`);
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.error || "Failed to save answers." });
      }
    });
  }

  if (isLoadingAccount || isLoadingQ) return <div className="p-8 space-y-4"><Skeleton className="h-8 w-1/3"/><Skeleton className="h-64 w-full"/></div>;
  if (!questionnaire) return <div>No questionnaire found.</div>;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/accounts/${accountId}`} className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 hover:bg-accent hover:text-accent-foreground h-9 w-9 border">
          <ChevronLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">Dispute Questionnaire</h1>
          <p className="text-muted-foreground mt-1">For {account?.creditorName}</p>
        </div>
      </div>

      <Card>
        <CardHeader className="bg-slate-50 border-b">
          <CardTitle>Case Fact Finding</CardTitle>
          <CardDescription>Answers provided here will be used to automatically draft precise legal arguments and dispute letters.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              {fields.map((field, index) => {
                const question = questionnaire.questions.find(q => q.id === field.questionId);
                if (!question) return null;

                return (
                  <FormField
                    key={field.id}
                    control={form.control}
                    name={`answers.${index}.answer`}
                    render={({ field: formField }) => (
                      <FormItem className="space-y-3 bg-white p-4 border rounded-lg shadow-sm">
                        <FormLabel className="text-base font-semibold text-foreground">
                          {index + 1}. {question.questionText}
                          {question.required && <span className="text-destructive ml-1">*</span>}
                        </FormLabel>
                        <FormControl>
                          {question.questionType === 'YES_NO' ? (
                            <RadioGroup
                              onValueChange={formField.onChange}
                              defaultValue={formField.value}
                              className="flex gap-6 pt-2"
                            >
                              <div className="flex items-center space-x-2">
                                <RadioGroupItem value="Yes" id={`${field.id}-yes`} />
                                <FormLabel htmlFor={`${field.id}-yes`} className="font-normal cursor-pointer">Yes</FormLabel>
                              </div>
                              <div className="flex items-center space-x-2">
                                <RadioGroupItem value="No" id={`${field.id}-no`} />
                                <FormLabel htmlFor={`${field.id}-no`} className="font-normal cursor-pointer">No</FormLabel>
                              </div>
                            </RadioGroup>
                          ) : question.questionType === 'MULTIPLE_CHOICE' ? (
                            <RadioGroup
                              onValueChange={formField.onChange}
                              defaultValue={formField.value}
                              className="flex flex-col gap-3 pt-2"
                            >
                              {question.options?.split(',').map(opt => {
                                const val = opt.trim();
                                return (
                                  <div key={val} className="flex items-center space-x-2">
                                    <RadioGroupItem value={val} id={`${field.id}-${val}`} />
                                    <FormLabel htmlFor={`${field.id}-${val}`} className="font-normal cursor-pointer">{val}</FormLabel>
                                  </div>
                                )
                              })}
                            </RadioGroup>
                          ) : (
                            <Input {...formField} className="mt-2" placeholder="Enter detail..." />
                          )}
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                );
              })}

              <div className="flex justify-end pt-4 border-t">
                <Button type="submit" size="lg" disabled={submitQ.isPending} data-testid="button-save-questionnaire">
                  {submitQ.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  Save to Case File
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
