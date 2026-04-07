import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Layout } from "@/components/layout";

import Dashboard from "@/pages/dashboard";
import UploadReport from "@/pages/upload";
import AccountsList from "@/pages/accounts/index";
import AccountDetail from "@/pages/accounts/[id]";
import AccountReport from "@/pages/accounts/report";
import Questionnaire from "@/pages/questionnaire/[id]";
import DocumentsList from "@/pages/documents/index";
import HomePage from "@/pages/home";
import PricingPage from "@/pages/pricing";

import AdminLogin from "@/pages/admin/login";
import AdminDashboard from "@/pages/admin/index";
import AdminSubscriptions from "@/pages/admin/subscriptions";
import AdminActivity from "@/pages/admin/activity";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/home" component={HomePage} />
      <Route path="/pricing" component={PricingPage} />
      <Route path="/accounts/:id/report" component={AccountReport} />

      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin/subscriptions" component={AdminSubscriptions} />
      <Route path="/admin/activity" component={AdminActivity} />
      <Route path="/admin" component={AdminDashboard} />

      <Route>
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
      </Route>
    </Switch>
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
