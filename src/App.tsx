import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppLayout } from "@/components/layout/AppLayout";
import { DatabaseGuard } from "@/components/DatabaseGuard";
import { CompanySetupGuard } from "@/components/CompanySetupGuard";
import { RequireRole } from "@/components/RequireRole";
import Dashboard from "./pages/Dashboard";
import BillList from "./pages/bills/BillList";
import BillForm from "./pages/bills/BillForm";
import BillView from "./pages/bills/BillView";
import ClientList from "./pages/clients/ClientList";
import ClientForm from "./pages/clients/ClientForm";
import ClientView from "./pages/clients/ClientView";
import BankDetailsList from "./pages/bank-details/BankDetailsList";
import BankDetailsForm from "./pages/bank-details/BankDetailsForm";
import BankDetailsView from "./pages/bank-details/BankDetailsView";
import ItemList from "./pages/items/ItemList";
import ItemForm from "./pages/items/ItemForm";
import ItemView from "./pages/items/ItemView";
import DatabaseSetup from "./pages/DatabaseSetup";
import Login from "./pages/Login";
import Profile from "./pages/Profile";
import UserManagement from "./pages/admin/UserManagement";
import Companies from "./pages/admin/Companies";
import NotFound from "./pages/NotFound";
import Shop from "./pages/shop/Shop";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 10, // 10 minutes (formerly cacheTime)
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/setup"
              element={
                <ProtectedRoute>
                  <DatabaseSetup />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute>
                  <RequireRole role="super_admin">
                    <UserManagement />
                  </RequireRole>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/companies"
              element={
                <ProtectedRoute>
                  <RequireRole role="admin">
                    <AppLayout>
                      <Companies />
                    </AppLayout>
                  </RequireRole>
                </ProtectedRoute>
              }
            />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <DatabaseGuard>
                    <CompanySetupGuard>
                      <AppLayout>
                        <Routes>
                          <Route path="/" element={<Dashboard />} />
                          <Route path="/bills" element={<BillList />} />
                          <Route path="/bills/new" element={<BillForm />} />
                          <Route path="/bills/:id" element={<BillView />} />
                          <Route path="/bills/:id/edit" element={<BillForm />} />
                          <Route path="/clients" element={<ClientList />} />
                          <Route path="/clients/new" element={<ClientForm />} />
                          <Route path="/clients/:id" element={<ClientView />} />
                          <Route path="/clients/:id/edit" element={<ClientForm />} />
                          <Route path="/bank-details" element={<BankDetailsList />} />
                          <Route path="/bank-details/new" element={<BankDetailsForm />} />
                          <Route path="/bank-details/:id" element={<BankDetailsView />} />
                          <Route path="/bank-details/:id/edit" element={<BankDetailsForm />} />
                          <Route path="/items" element={<ItemList />} />
                          <Route path="/items/new" element={<ItemForm />} />
                          <Route path="/items/:id" element={<ItemView />} />
                          <Route path="/items/:id/edit" element={<ItemForm />} />
                          <Route path="/shop" element={<Shop />} /> 
                          <Route path="*" element={<NotFound />} />
                        </Routes>
                      </AppLayout>
                    </CompanySetupGuard>
                  </DatabaseGuard>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
