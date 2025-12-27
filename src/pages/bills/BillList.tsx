import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2, FileText, Download, Edit, Eye, X, Filter, ChevronLeft, ChevronRight, FileSpreadsheet, FileDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Bill, Client, BankDetails } from "@/types";
import { deleteBill, getClients, getBankDetails, getCompanyInfo, getBill } from "@/lib/storage";
import { generateBillPDF, generateBillsPDFBundle } from "@/lib/pdfGenerator";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const ITEMS_PER_PAGE = 20;

export default function BillList() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [clients, setClients] = useState<Client[]>([]);
  const [banks, setBanks] = useState<BankDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [isExportingData, setIsExportingData] = useState(false);
  const { selectedTemplate } = useAuth();

  // Filter states
  const [selectedClientId, setSelectedClientId] = useState<string>("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [showFilters, setShowFilters] = useState(false);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Load clients and banks once (needed for display and filters)
  useEffect(() => {
    const loadMetadata = async () => {
      try {
        const [clientsData, banksData] = await Promise.all([
          getClients(),
          getBankDetails(),
        ]);
        setClients(clientsData);
        setBanks(banksData);
      } catch (error) {
        console.error("Error loading metadata:", error);
        toast({
          title: "Error",
          description: "Failed to load client and bank data.",
          variant: "destructive",
        });
      }
    };
    loadMetadata();
  }, []);

  // Fetch bills from backend with filters and pagination
  const fetchBills = async (page: number) => {
    setIsLoading(true);
    try {
      const offset = (page - 1) * ITEMS_PER_PAGE;

      // Build query with filters
      let query = supabase
        .from("bills")
        .select("id,bill_no,date,client_id,bank_id,subtotal,cgst_percent,sgst_percent,cgst_amount,sgst_amount,total_after_gst,created_at,updated_at", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(offset, offset + ITEMS_PER_PAGE - 1);

      // Apply client filter
      if (selectedClientId !== "all") {
        query = query.eq("client_id", selectedClientId);
      }

      // Apply date range filters
      if (startDate) {
        query = query.gte("date", startDate);
      }
      if (endDate) {
        // Add one day to include the entire end date
        const endDateTime = new Date(endDate);
        endDateTime.setDate(endDateTime.getDate() + 1);
        query = query.lt("date", endDateTime.toISOString().split('T')[0]);
      }

      const { data, error, count } = await query;

      if (error) {
        throw error;
      }

      // Transform data
      const transformedBills: Bill[] = (data || []).map((row) => ({
        id: row.id,
        billNo: row.bill_no,
        date: row.date,
        clientId: row.client_id,
        bankId: row.bank_id,
        items: [], // Not needed for list view
        subtotal: parseFloat(row.subtotal),
        cgstPercent: parseFloat(row.cgst_percent),
        sgstPercent: parseFloat(row.sgst_percent),
        cgstAmount: parseFloat(row.cgst_amount),
        sgstAmount: parseFloat(row.sgst_amount),
        totalAfterGst: parseFloat(row.total_after_gst),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));

      setBills(transformedBills);
      setTotalCount(count || 0);
    } catch (error) {
      console.error("Error fetching bills:", error);
      toast({
        title: "Error",
        description: "Failed to load bills. Please refresh the page.",
        variant: "destructive",
      });
      setBills([]);
      setTotalCount(0);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch all filtered bills for export
  const fetchAllFilteredBills = async (): Promise<Bill[]> => {
    let query = supabase
      .from("bills")
      .select("id,bill_no,date,client_id,bank_id,subtotal,cgst_percent,sgst_percent,cgst_amount,sgst_amount,total_after_gst,created_at,updated_at")
      .order("created_at", { ascending: false });

    // Apply client filter
    if (selectedClientId !== "all") {
      query = query.eq("client_id", selectedClientId);
    }

    // Apply date range filters
    if (startDate) {
      query = query.gte("date", startDate);
    }
    if (endDate) {
      const endDateTime = new Date(endDate);
      endDateTime.setDate(endDateTime.getDate() + 1);
      query = query.lt("date", endDateTime.toISOString().split('T')[0]);
    }

    const { data, error } = await query;

    if (error) throw error;

    return (data || []).map((row) => ({
      id: row.id,
      billNo: row.bill_no,
      date: row.date,
      clientId: row.client_id,
      bankId: row.bank_id,
      items: [],
      subtotal: parseFloat(row.subtotal),
      cgstPercent: parseFloat(row.cgst_percent),
      sgstPercent: parseFloat(row.sgst_percent),
      cgstAmount: parseFloat(row.cgst_amount),
      sgstAmount: parseFloat(row.sgst_amount),
      totalAfterGst: parseFloat(row.total_after_gst),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  };

  // Fetch bills when page or filters change
  useEffect(() => {
    fetchBills(currentPage);
  }, [currentPage, selectedClientId, startDate, endDate]);

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  // Reset to page 1 when filters change
  useEffect(() => {
    if (currentPage !== 1) {
      setCurrentPage(1);
    }
  }, [selectedClientId, startDate, endDate]);

  const handleDelete = async (id: string) => {
    try {
      await deleteBill(id);

      // Refresh current page
      await fetchBills(currentPage);

      // Adjust current page if needed after deletion
      const newTotalPages = Math.ceil((totalCount - 1) / ITEMS_PER_PAGE);
      if (currentPage > newTotalPages && newTotalPages > 0) {
        setCurrentPage(newTotalPages);
      }

      toast({
        title: "Bill deleted",
        description: "The bill has been removed successfully.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete bill. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleDownloadPDF = async (billId: string) => {
    try {
      const completeBill = await getBill(billId);
      if (!completeBill) {
        toast({
          title: "Error",
          description: "Bill not found. Please refresh and try again.",
          variant: "destructive",
        });
        return;
      }

      const client = clients.find((c) => c.id === completeBill.clientId);
      const bank = banks.find((b) => b.id === completeBill.bankId);
      const company = await getCompanyInfo();

      if (!client || !bank || !company) {
        toast({
          title: "Error",
          description: "Missing client, bank, or company information.",
          variant: "destructive",
        });
        return;
      }

      generateBillPDF(completeBill, client, bank, company, selectedTemplate);
    } catch (error) {
      console.error("PDF generation error:", error);
      toast({
        title: "Error",
        description: "Failed to generate PDF. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleDownloadAllPDF = async () => {
    setIsDownloadingAll(true);
    try {
      // Build query with the same filters as the list view
      let query = supabase
        .from("bills")
        .select("*")
        .order("created_at", { ascending: false });

      // Apply client filter
      if (selectedClientId !== "all") {
        query = query.eq("client_id", selectedClientId);
      }

      // Apply date range filters
      if (startDate) {
        query = query.gte("date", startDate);
      }
      if (endDate) {
        const endDateTime = new Date(endDate);
        endDateTime.setDate(endDateTime.getDate() + 1);
        query = query.lt("date", endDateTime.toISOString().split('T')[0]);
      }

      const { data, error } = await query;

      if (error) throw error;

      if (!data || data.length === 0) {
        toast({
          title: "No bills to export",
          description: hasActiveFilters
            ? "No bills match the selected filters."
            : "Create a bill before downloading.",
          variant: "destructive",
        });
        return;
      }

      // Transform data
      const fullBills: Bill[] = data.map((row) => ({
        id: row.id,
        billNo: row.bill_no,
        date: row.date,
        clientId: row.client_id,
        bankId: row.bank_id,
        items: row.items || [],
        subtotal: parseFloat(row.subtotal),
        cgstPercent: parseFloat(row.cgst_percent),
        sgstPercent: parseFloat(row.sgst_percent),
        cgstAmount: parseFloat(row.cgst_amount),
        sgstAmount: parseFloat(row.sgst_amount),
        totalAfterGst: parseFloat(row.total_after_gst),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));

      const company = await getCompanyInfo();
      if (!company) {
        toast({
          title: "Error",
          description: "Company information not found.",
          variant: "destructive",
        });
        return;
      }

      generateBillsPDFBundle(fullBills, clients, banks, company);

      toast({
        title: "Success",
        description: `Generated PDF bundle with ${fullBills.length} bill${fullBills.length !== 1 ? 's' : ''}.`,
      });
    } catch (error) {
      console.error("Error downloading all PDFs:", error);
      toast({
        title: "Error",
        description: "Failed to download PDFs. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDownloadingAll(false);
    }
  };

  const handleExportCSV = async () => {
    setIsExportingData(true);
    try {
      const allBills = await fetchAllFilteredBills();

      if (allBills.length === 0) {
        toast({
          title: "No data to export",
          description: hasActiveFilters
            ? "No bills match the selected filters."
            : "Create a bill before exporting.",
          variant: "destructive",
        });
        return;
      }

      // Create CSV content
      const headers = ["Bill No.", "Client", "Date", "Subtotal", "CGST %", "CGST Amount", "SGST %", "SGST Amount", "Total"];
      const rows = allBills.map((bill) => [
        bill.billNo,
        getClientName(bill.clientId),
        format(new Date(bill.date), "dd/MM/yyyy"),
        bill.subtotal.toFixed(2),
        bill.cgstPercent.toFixed(2),
        bill.cgstAmount.toFixed(2),
        bill.sgstPercent.toFixed(2),
        bill.sgstAmount.toFixed(2),
        bill.totalAfterGst.toFixed(2),
      ]);

      const csvContent = [
        headers.join(","),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(","))
      ].join("\n");

      // Download CSV
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", `bills_export_${format(new Date(), "yyyy-MM-dd")}.csv`);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: "Export successful",
        description: `Exported ${allBills.length} bill${allBills.length !== 1 ? 's' : ''} to CSV.`,
      });
    } catch (error) {
      console.error("Error exporting CSV:", error);
      toast({
        title: "Export failed",
        description: "Failed to export data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsExportingData(false);
    }
  };

  const handleExportTablePDF = async () => {
    setIsExportingData(true);
    try {
      const allBills = await fetchAllFilteredBills();

      if (allBills.length === 0) {
        toast({
          title: "No data to export",
          description: hasActiveFilters
            ? "No bills match the selected filters."
            : "Create a bill before exporting.",
          variant: "destructive",
        });
        return;
      }

      const doc = new jsPDF();

      // Add title
      doc.setFontSize(16);
      doc.text("Bills Report", 14, 15);

      // Add filter info if active
      if (hasActiveFilters) {
        doc.setFontSize(10);
        let filterText = "Filters: ";
        const filters = [];
        if (selectedClientId !== "all") {
          filters.push(`Client: ${getClientName(selectedClientId)}`);
        }
        if (startDate) {
          filters.push(`From: ${format(new Date(startDate), "dd/MM/yyyy")}`);
        }
        if (endDate) {
          filters.push(`To: ${format(new Date(endDate), "dd/MM/yyyy")}`);
        }
        filterText += filters.join(", ");
        doc.text(filterText, 14, 22);
      }

      // Prepare table data
      const tableData = allBills.map((bill) => [
        bill.billNo,
        getClientName(bill.clientId),
        format(new Date(bill.date), "dd/MM/yyyy"),
        `₹${bill.subtotal.toLocaleString("en-IN")}`,
        `${bill.cgstPercent}%`,
        `₹${bill.cgstAmount.toLocaleString("en-IN")}`,
        `${bill.sgstPercent}%`,
        `₹${bill.sgstAmount.toLocaleString("en-IN")}`,
        `₹${bill.totalAfterGst.toLocaleString("en-IN")}`,
      ]);

      // Generate table
      autoTable(doc, {
        startY: hasActiveFilters ? 28 : 22,
        head: [["Bill No.", "Client", "Date", "Subtotal", "CGST %", "CGST Amt", "SGST %", "SGST Amt", "Total"]],
        body: tableData,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [71, 85, 105] },
      });

      // Save PDF
      doc.save(`bills_report_${format(new Date(), "yyyy-MM-dd")}.pdf`);

      toast({
        title: "Export successful",
        description: `Exported ${allBills.length} bill${allBills.length !== 1 ? 's' : ''} to PDF.`,
      });
    } catch (error) {
      console.error("Error exporting PDF:", error);
      toast({
        title: "Export failed",
        description: "Failed to export data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsExportingData(false);
    }
  };

  const clearFilters = () => {
    setSelectedClientId("all");
    setStartDate("");
    setEndDate("");
  };

  const hasActiveFilters = selectedClientId !== "all" || startDate || endDate;

  const getClientName = (clientId: string) => {
    const client = clients.find((c) => c.id === clientId);
    return client?.name || "Unknown Client";
  };

  const goToPage = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Generate button text based on filter state
  const getDownloadButtonText = () => {
    if (isDownloadingAll) {
      return "Generating...";
    }
    if (hasActiveFilters && totalCount > 0) {
      return `Download Filtered PDFs (${totalCount})`;
    }
    return "Download All PDFs";
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">Bills</h1>
          <p className="text-muted-foreground mt-1">Manage all your invoices</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter className="h-4 w-4" />
            Filters
            {hasActiveFilters && (
              <Badge variant="secondary" className="ml-1 h-5 w-5 rounded-full p-0 flex items-center justify-center">
                {[selectedClientId !== "all", startDate, endDate].filter(Boolean).length}
              </Badge>
            )}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                className="gap-2"
                disabled={isExportingData || totalCount === 0}
              >
                <FileDown className="h-4 w-4" />
                Export Data
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleExportCSV} disabled={isExportingData}>
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Export as CSV
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExportTablePDF} disabled={isExportingData}>
                <FileText className="mr-2 h-4 w-4" />
                Export Table as PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="outline"
            className="gap-2"
            onClick={handleDownloadAllPDF}
            disabled={isDownloadingAll || totalCount === 0}
          >
            <Download className="h-4 w-4" />
            {getDownloadButtonText()}
          </Button>
          <Link to="/bills/new">
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Create New Bill
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <Card className="border-0 shadow-md">
          <CardContent className="pt-6">
            <div className="flex items-end gap-4 flex-wrap">
              <div className="flex-1 min-w-[200px]">
                <label className="text-sm font-medium mb-2 block">Client</label>
                <Select value={selectedClientId} onValueChange={setSelectedClientId}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Clients" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Clients</SelectItem>
                    {clients.map((client) => (
                      <SelectItem key={client.id} value={client.id}>
                        {client.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex-1 min-w-[200px]">
                <label className="text-sm font-medium mb-2 block">Start Date</label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>

              <div className="flex-1 min-w-[200px]">
                <label className="text-sm font-medium mb-2 block">End Date</label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>

              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="gap-2"
                >
                  <X className="h-4 w-4" />
                  Clear Filters
                </Button>
              )}
            </div>

            {hasActiveFilters && (
              <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                <span>Showing {totalCount} bill{totalCount !== 1 ? 's' : ''}</span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-16 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4" />
            <p className="text-muted-foreground">Loading bills...</p>
          </CardContent>
        </Card>
      ) : totalCount === 0 && !hasActiveFilters ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-16 text-center">
            <FileText className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">No bills created yet</p>
            <Link to="/bills/new">
              <Button>Create your first bill</Button>
            </Link>
          </CardContent>
        </Card>
      ) : totalCount === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-16 text-center">
            <FileText className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">No bills match the selected filters</p>
            <Button variant="outline" onClick={clearFilters}>
              Clear Filters
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="border-0 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50">
                  <tr className="border-b border-border">
                    <th className="text-left py-4 px-6 text-sm font-medium text-muted-foreground">
                      Bill No.
                    </th>
                    <th className="text-left py-4 px-6 text-sm font-medium text-muted-foreground">
                      Client
                    </th>
                    <th className="text-left py-4 px-6 text-sm font-medium text-muted-foreground">
                      Date
                    </th>
                    <th className="text-right py-4 px-6 text-sm font-medium text-muted-foreground">
                      Total
                    </th>
                    <th className="text-right py-4 px-6 text-sm font-medium text-muted-foreground">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bills.map((bill) => (
                    <tr
                      key={bill.id}
                      className="border-b border-border/50 hover:bg-muted/30 transition-colors"
                    >
                      <td className="py-4 px-6">
                        <Badge variant="secondary" className="font-mono">
                          #{bill.billNo}
                        </Badge>
                      </td>
                      <td className="py-4 px-6 font-medium">
                        {getClientName(bill.clientId)}
                      </td>
                      <td className="py-4 px-6 text-muted-foreground">
                        {format(new Date(bill.date), "dd MMM yyyy")}
                      </td>
                      <td className="py-4 px-6 text-right font-semibold text-foreground">
                        ₹{bill.totalAfterGst.toLocaleString("en-IN")}
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center justify-end gap-1">
                          <Link to={`/bills/${bill.id}`}>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </Link>
                          <Link to={`/bills/${bill.id}/edit`}>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <Edit className="h-4 w-4" />
                            </Button>
                          </Link>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleDownloadPDF(bill.id)}
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Bill</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to delete Bill #{bill.billNo}? This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDelete(bill.id)}
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <div className="text-sm text-muted-foreground">
                Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, totalCount)} of {totalCount} bills
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="gap-1"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>

                <div className="flex items-center gap-1">
                  {/* First page */}
                  {currentPage > 3 && (
                    <>
                      <Button
                        variant={currentPage === 1 ? "default" : "outline"}
                        size="sm"
                        onClick={() => goToPage(1)}
                        className="w-9"
                      >
                        1
                      </Button>
                      {currentPage > 4 && <span className="px-2">...</span>}
                    </>
                  )}

                  {/* Pages around current */}
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(page => {
                      return page === currentPage ||
                        page === currentPage - 1 ||
                        page === currentPage + 1 ||
                        (page === currentPage - 2 && currentPage <= 3) ||
                        (page === currentPage + 2 && currentPage >= totalPages - 2);
                    })
                    .map(page => (
                      <Button
                        key={page}
                        variant={currentPage === page ? "default" : "outline"}
                        size="sm"
                        onClick={() => goToPage(page)}
                        className="w-9"
                      >
                        {page}
                      </Button>
                    ))}

                  {/* Last page */}
                  {currentPage < totalPages - 2 && (
                    <>
                      {currentPage < totalPages - 3 && <span className="px-2">...</span>}
                      <Button
                        variant={currentPage === totalPages ? "default" : "outline"}
                        size="sm"
                        onClick={() => goToPage(totalPages)}
                        className="w-9"
                      >
                        {totalPages}
                      </Button>
                    </>
                  )}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="gap-1"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}