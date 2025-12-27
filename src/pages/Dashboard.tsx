import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, Users, Building2, Plus, Download, Eye, Menu, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bill, Client, BankDetails } from "@/types";
import { getBills, getClients, getBankDetails, getCompanyInfo, getBill } from "@/lib/storage";
import { generateBillPDF } from "@/lib/pdfGenerator";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";

export default function Dashboard() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [banks, setBanks] = useState<BankDetails[]>([]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { selectedTemplate } = useAuth();

  useEffect(() => {
    const loadData = async () => {
      try {
        const [billsData, clientsData, banksData] = await Promise.all([
          getBills({ includeItems: false }),
          getClients(),
          getBankDetails(),
        ]);
        setBills(billsData);
        setClients(clientsData);
        setBanks(banksData);
      } catch (error: any) {
        if (error?.message === "TABLE_NOT_FOUND" || error?.code === "PGRST205") {
          console.warn("Tables not found - DatabaseGuard should redirect to setup");
        } else {
          console.error("Error loading dashboard data:", error);
        }
      }
    };
    loadData();
  }, []);

  const totalRevenue = bills.reduce((sum, bill) => sum + bill.totalAfterGst, 0);
  const recentBills = bills.slice(-5).reverse();

  const handleDownloadPDF = async (billId: string) => {
    const completeBill = await getBill(billId);
    if (!completeBill) return;

    const client = clients.find((c) => c.id === completeBill.clientId);
    const bank = banks.find((b) => b.id === completeBill.bankId);
    const company = await getCompanyInfo();

    if (client && bank) {
      generateBillPDF(completeBill, client, bank, company, selectedTemplate);
    }
  };

  const getClientName = (clientId: string) => {
    const client = clients.find((c) => c.id === clientId);
    return client?.name || "Unknown Client";
  };

  return (
    <div className="space-y-6 md:space-y-8 animate-fade-in pb-6 md:pb-8 px-4 sm:px-6 lg:px-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center justify-between sm:justify-start">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground">Dashboard</h1>
            <p className="text-muted-foreground mt-1.5 text-sm">
              Welcome back! Here's an overview of your billing activity.
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="sm:hidden"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
        <div className={`${isMobileMenuOpen ? 'block' : 'hidden'} sm:block`}>
          <Link to="/bills/new">
            <Button className="gap-2 shadow-md hover:shadow-lg transition-all bg-primary hover:bg-primary/90 w-full sm:w-auto">
              <Plus className="h-4 w-4" />
              Create New Bill
            </Button>
          </Link>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Link to="/clients/new" className="block">
          <Card className="border-0 shadow-md hover:shadow-lg transition-all duration-200 hover:-translate-y-1 cursor-pointer group border border-border/50 hover:border-border">
            <CardContent className="p-4 sm:p-6 flex items-center gap-3 sm:gap-4">
              <div className="p-2 sm:p-3 rounded-xl bg-accent/10 group-hover:bg-accent/20 transition-colors shadow-sm flex-shrink-0">
                <Users className="h-5 w-5 sm:h-6 sm:w-6 text-accent" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-sm truncate">Add New Client</p>
                <p className="text-xs text-muted-foreground truncate">Add client details</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link to="/bank-details/new" className="block">
          <Card className="border-0 shadow-md hover:shadow-lg transition-all duration-200 hover:-translate-y-1 cursor-pointer group border border-border/50 hover:border-border">
            <CardContent className="p-4 sm:p-6 flex items-center gap-3 sm:gap-4">
              <div className="p-2 sm:p-3 rounded-xl bg-warning/10 group-hover:bg-warning/20 transition-colors shadow-sm flex-shrink-0">
                <Building2 className="h-5 w-5 sm:h-6 sm:w-6 text-warning" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-sm truncate">Add Bank Account</p>
                <p className="text-xs text-muted-foreground truncate">Configure bank details</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link to="/bills/new" className="block sm:col-span-2 lg:col-span-1">
          <Card className="border-0 shadow-md hover:shadow-lg transition-all duration-200 hover:-translate-y-1 cursor-pointer group border border-border/50 hover:border-border">
            <CardContent className="p-4 sm:p-6 flex items-center gap-3 sm:gap-4">
              <div className="p-2 sm:p-3 rounded-xl bg-primary/10 group-hover:bg-primary/20 transition-colors shadow-sm flex-shrink-0">
                <FileText className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-sm truncate">Create New Bill</p>
                <p className="text-xs text-muted-foreground truncate">Generate invoice</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Stats Overview (Optional - Add if you want to show revenue stats) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Revenue</p>
                <p className={`${totalRevenue.toString().length > 8 ? 'text-base sm:text-lg' : 'text-lg sm:text-xl'} font-bold mt-2`}>₹{totalRevenue.toLocaleString("en-IN")}</p>
              </div>
              <div className="p-3 rounded-xl bg-primary/10">
                <FileText className="h-6 w-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Clients</p>
                <p className="text-2xl sm:text-3xl font-bold mt-2">{clients.length}</p>
              </div>
              <div className="p-3 rounded-xl bg-accent/10">
                <Users className="h-6 w-6 text-accent" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Bills</p>
                <p className="text-2xl sm:text-3xl font-bold mt-2">{bills.length}</p>
              </div>
              <div className="p-3 rounded-xl bg-warning/10">
                <Building2 className="h-6 w-6 text-warning" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Bills */}
      <Card className="border-0 shadow-md hover:shadow-lg transition-shadow duration-200 overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between pb-4 px-4 sm:px-6">
          <div>
            <CardTitle className="font-display text-xl sm:text-2xl">Recent Bills</CardTitle>
            <CardDescription className="text-sm mt-1.5">Your latest invoices and their status</CardDescription>
          </div>
          <Link to="/bills">
            <Button variant="outline" size="sm" className="shadow-sm hover:shadow-md transition-all hidden sm:inline-flex">
              View All
            </Button>
            <Button variant="outline" size="sm" className="shadow-sm hover:shadow-md transition-all sm:hidden">
              All
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="px-0 sm:px-6">
          {recentBills.length === 0 ? (
            <div className="text-center py-12 sm:py-16 px-4">
              <div className="w-12 h-12 sm:w-16 sm:h-16 mx-auto rounded-full bg-muted flex items-center justify-center mb-4">
                <FileText className="h-6 w-6 sm:h-8 sm:w-8 text-muted-foreground/50" />
              </div>
              <p className="text-muted-foreground mb-2">No bills created yet</p>
              <Link to="/bills/new">
                <Button variant="outline" className="mt-4 shadow-sm hover:shadow-md transition-all">
                  Create your first bill
                </Button>
              </Link>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b-2 border-border/60">
                      <th className="text-left py-4 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Bill No.
                      </th>
                      <th className="text-left py-4 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Client
                      </th>
                      <th className="text-left py-4 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Date
                      </th>
                      <th className="text-right py-4 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Amount
                      </th>
                      <th className="text-right py-4 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentBills.map((bill) => (
                      <tr
                        key={bill.id}
                        className="border-b border-border/30 hover:bg-muted/30 transition-colors"
                      >
                        <td className="py-4 px-4">
                          <Badge variant="secondary" className="font-mono text-xs shadow-sm">
                            #{bill.billNo}
                          </Badge>
                        </td>
                        <td className="py-4 px-4 font-medium text-sm">
                          {getClientName(bill.clientId)}
                        </td>
                        <td className="py-4 px-4 text-muted-foreground text-sm">
                          {format(new Date(bill.date), "dd MMM yyyy")}
                        </td>
                        <td className="py-4 px-4 text-right font-semibold text-sm">
                          ₹{bill.totalAfterGst.toLocaleString("en-IN")}
                        </td>
                        <td className="py-4 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link to={`/bills/${bill.id}`}>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 hover:bg-accent/50 transition-colors"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            </Link>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 hover:bg-accent/50 transition-colors"
                              onClick={() => handleDownloadPDF(bill.id)}
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile & Tablet Card View */}
              <div className="md:hidden space-y-4 px-4 sm:px-6">
                {recentBills.map((bill) => (
                  <Card key={bill.id} className="border border-border/50 shadow-sm">
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <Badge variant="secondary" className="font-mono text-xs shadow-sm mb-1">
                            #{bill.billNo}
                          </Badge>
                          <p className="font-medium text-sm">{getClientName(bill.clientId)}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-sm">₹{bill.totalAfterGst.toLocaleString("en-IN")}</p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(bill.date), "dd MMM yyyy")}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t border-border/30">
                        <Link to={`/bills/${bill.id}`} className="flex-1">
                          <Button variant="outline" size="sm" className="w-full justify-center gap-2">
                            <Eye className="h-3 w-3" />
                            View
                          </Button>
                        </Link>
                        <div className="w-2" />
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 justify-center gap-2"
                          onClick={() => handleDownloadPDF(bill.id)}
                        >
                          <Download className="h-3 w-3" />
                          Download
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
                <div className="pt-2">
                  <Link to="/bills">
                    <Button variant="ghost" size="sm" className="w-full">
                      View All Bills
                    </Button>
                  </Link>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}