import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { AppLayout } from "@/components/layout";

// Placeholder pages until we implement them
import DashboardPage from "@/pages/dashboard";
import DronesPage from "@/pages/drones";
import SessionsPage from "@/pages/sessions";
import AlertsPage from "@/pages/alerts";
import CommandsPage from "@/pages/commands";
import SimulationPage from "@/pages/simulation";

const queryClient = new QueryClient();

function Router() {
  return (
    <AppLayout>
      <Switch>
        <Route path="/" component={DashboardPage} />
        <Route path="/drones" component={DronesPage} />
        <Route path="/sessions" component={SessionsPage} />
        <Route path="/alerts" component={AlertsPage} />
        <Route path="/commands" component={CommandsPage} />
        <Route path="/simulation" component={SimulationPage} />
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function App() {
  // Adding 'dark' class to html to enforce dark mode globally since the layout sets background correctly but some portals might need it
  if (typeof document !== 'undefined') {
    document.documentElement.classList.add('dark');
  }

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
