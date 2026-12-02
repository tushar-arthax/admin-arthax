import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import ScrollToTop from "./components/ScrollToTop.tsx";

import { queryClient } from "@/lib/queryClient";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Helpdesk from "./pages/Helpdesk";
import NotFound from "./pages/NotFound";
import Onboarding from "./pages/Onboarding.tsx";
import AdminNotifications from "./pages/AdminNotifications.tsx";
import SupportAccess from "./pages/SupportAccess.tsx";
import IvrCalling from "./pages/IvrCalling.tsx";
import Coupons from "./pages/Coupons.tsx";
import Usage from "./pages/Usage.tsx";
import UsageClient from "./pages/UsageClient.tsx";

// Route Protection logic
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
      <Route path="/support" element={<ProtectedRoute><Helpdesk /></ProtectedRoute>} />
      <Route path="/notifications" element={<ProtectedRoute><AdminNotifications /></ProtectedRoute>} />
      <Route path="/support-access" element={<ProtectedRoute><SupportAccess /></ProtectedRoute>} />
      <Route path="/ivr" element={<ProtectedRoute><IvrCalling /></ProtectedRoute>} />
      <Route path="/coupons" element={<ProtectedRoute><Coupons /></ProtectedRoute>} />
      <Route path="/usage" element={<ProtectedRoute><Usage /></ProtectedRoute>} />
      <Route path="/usage/:orgId" element={<ProtectedRoute><UsageClient /></ProtectedRoute>} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider delayDuration={200}>
      <Toaster />
      <Sonner richColors theme="dark" position="top-right" closeButton />
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
