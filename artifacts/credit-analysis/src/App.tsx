import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Layout } from "@/components/layout";

// Pages
import Dashboard from "@/pages/dashboard";
import UploadReport from "@/pages/upload";
import AccountsList from "@/pages/accounts/index";
import AccountDetail from "@/pages/accounts/[id]";
import Questionnaire from "@/pages/questionnaire/[id]";
import DocumentsList from "@/pages/documents/index";

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/upload" component={UploadReport} />
        <Route path="/accounts" component={AccountsList} />
        <Route path="/accounts/:id" component={AccountDetail} />
        <Route path="/questionnaire/:id" component={Questionnaire} />
        <Route path="/documents" component={DocumentsList} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
