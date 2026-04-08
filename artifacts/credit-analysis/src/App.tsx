import { useEffect, useRef } from "react";
import { Switch, Route, Redirect, useLocation, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { ClerkProvider, SignIn, SignUp, Show, useClerk } from "@clerk/react";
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
import SettingsPage from "@/pages/settings";
import HomePage from "@/pages/home";
import PricingPage from "@/pages/pricing";
import DetentionCaseList from "@/pages/detention/index";
import NewDetentionCase from "@/pages/detention/new";
import DetentionCaseDetail from "@/pages/detention/[id]";

import AdminLogin from "@/pages/admin/login";
import AdminDashboard from "@/pages/admin/index";
import AdminSubscriptions from "@/pages/admin/subscriptions";
import AdminActivity from "@/pages/admin/activity";

const queryClient = new QueryClient();

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY");
}

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

function SignInPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <SignIn
        routing="path"
        path={`${basePath}/sign-in`}
        signUpUrl={`${basePath}/sign-up`}
        fallbackRedirectUrl={`${basePath}/`}
      />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <SignUp
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in`}
        fallbackRedirectUrl={`${basePath}/`}
      />
    </div>
  );
}

function HomeRoute() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/" />
      </Show>
      <Show when="signed-out">
        <HomePage />
      </Show>
    </>
  );
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  return (
    <>
      <Show when="signed-in">
        <Component />
      </Show>
      <Show when="signed-out">
        <Redirect to="/home" />
      </Show>
    </>
  );
}

function DashboardRoute() {
  return (
    <>
      <Show when="signed-in">
        <Layout>
          <Switch>
            <Route path="/" component={Dashboard} />
            <Route path="/upload" component={UploadReport} />
            <Route path="/accounts" component={AccountsList} />
            <Route path="/accounts/:id" component={AccountDetail} />
            <Route path="/questionnaire/:id" component={Questionnaire} />
            <Route path="/documents" component={DocumentsList} />
            <Route path="/settings" component={SettingsPage} />
            <Route path="/detention" component={DetentionCaseList} />
            <Route path="/detention/new" component={NewDetentionCase} />
            <Route path="/detention/:id" component={DetentionCaseDetail} />
            <Route component={NotFound} />
          </Switch>
        </Layout>
      </Show>
      <Show when="signed-out">
        <Redirect to="/home" />
      </Show>
    </>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

function Router() {
  return (
    <Switch>
      {/* Public pages */}
      <Route path="/home" component={HomeRoute} />
      <Route path="/pricing" component={PricingPage} />

      {/* Auth pages */}
      <Route path="/sign-in/*?" component={SignInPage} />
      <Route path="/sign-up/*?" component={SignUpPage} />

      {/* Print report — accessible when signed in */}
      <Route path="/accounts/:id/report">
        <ProtectedRoute component={AccountReport} />
      </Route>

      {/* Admin — separate JWT auth, independent of Clerk */}
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin/subscriptions" component={AdminSubscriptions} />
      <Route path="/admin/activity" component={AdminActivity} />
      <Route path="/admin" component={AdminDashboard} />

      {/* Protected app shell — all remaining routes */}
      <Route component={DashboardRoute} />
    </Switch>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl || undefined}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <Router />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
