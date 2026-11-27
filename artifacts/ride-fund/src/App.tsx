import React from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { FundApplication } from "@/components/FundApplication";

const queryClient = new QueryClient();

function Home() {
  return (
    <div className="min-h-screen w-full bg-bkg-1 flex justify-center py-12 px-4 md:px-8">
      <div className="w-full max-w-3xl">
        <header className="mb-12">
          <h1 className="font-display text-4xl font-bold text-fgd-1 mb-2 tracking-tight">Create a Ride Vault</h1>
          <p className="text-fgd-2 text-lg">Launch a treasury people can back, fade, and ride with.</p>
        </header>
        
        <FundApplication />
      </div>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route component={NotFound} />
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
