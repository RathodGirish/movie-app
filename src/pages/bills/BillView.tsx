import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowLeft, Download, Edit } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bill, Client, BankDetails, CompanyInfo } from "@/types";
import { getBill, getClients, getBankDetails, getCompanyInfo } from "@/lib/storage";
import { generateBillPDF } from "@/lib/pdfGenerator";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
export default function BillView() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [bill, setBill] = useState<Bill | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [bank, setBank] = useState<BankDetails | null>(null);
  const [company, setCompany] = useState<CompanyInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { selectedTemplate } = useAuth();
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const foundBill = id ? await getBill(id) : null;
        if (!foundBill) {
          setError("Bill not found");
          setLoading(false);
          return;
        }
        setBill(foundBill);
        const [clients, banks, companyInfo] = await Promise.all([
          getClients(),
          getBankDetails(),
          getCompanyInfo(),
        ]);
        const foundClient = clients.find((c) => c.id === foundBill.clientId) || null;
        const foundBank = banks.find((b) => b.id === foundBill.bankId) || null;
        
        if (!foundClient) setError("Client not found");
        else if (!foundBank) setError("Bank details not found");
        else if (!companyInfo) setError("Company info not set up");
        
        setClient(foundClient);
        setBank(foundBank);
        setCompany(companyInfo);
      } catch (err) {
        console.error("Error loading bill:", err);
        setError("Failed to load bill data");
      }
      setLoading(false);
    };
    loadData();
  }, [id]);

  const handleDownloadPDF = () => {
    if (bill && client && bank && company) {
      generateBillPDF(bill, client, bank, company, selectedTemplate);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/bills")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="font-display text-3xl font-bold text-foreground">Loading...</h1>
        </div>
      </div>
    );
  }

  if (error || !bill || !client || !bank || !company) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/bills")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="font-display text-3xl font-bold text-foreground">{error || "Bill not found"}</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/bills")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="font-display text-3xl font-bold text-foreground flex items-center gap-3">
              Bill
              <Badge variant="secondary" className="font-mono text-lg">
                #{bill.billNo}
              </Badge>
            </h1>
            <p className="text-muted-foreground mt-1">
              Created on {format(new Date(bill.createdAt), "dd MMM yyyy")}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link to={`/bills/${bill.id}/edit`}>
            <Button variant="outline" className="gap-2">
              <Edit className="h-4 w-4" />
              Edit
            </Button>
          </Link>
          <Button onClick={handleDownloadPDF} className="gap-2">
            <Download className="h-4 w-4" />
            Download PDF
          </Button>
        </div>
      </div>

      {/* Invoice Preview */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="text-center border-b border-border pb-6">
          <p className="text-sm text-muted-foreground mb-2">TAX INVOICE</p>
          <CardTitle className="font-display text-3xl">{company.name}</CardTitle>
          <p className="text-sm text-muted-foreground mt-2">{company.address}</p>
        </CardHeader>
        <CardContent className="p-6">
          {/* Client & Bill Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="space-y-2">
              <p>
                <span className="text-muted-foreground">M/s.</span>{" "}
                <span className="font-medium">{client.name}</span>
              </p>
              <p>
                <span className="text-muted-foreground">Add.</span> {client.address}
              </p>
              <p>
                <span className="text-muted-foreground">GST No:</span> {client.gstNo}
              </p>
              <p>
                <span className="text-muted-foreground">PAN No:</span> {client.panNo}
              </p>
              <p>
                <span className="text-muted-foreground">State Code:</span> {client.stateCode}
              </p>
            </div>
            <div className="space-y-2 md:text-right">
              <p>
                <span className="text-muted-foreground">Bill No:</span>{" "}
                <span className="font-medium">{bill.billNo}</span>
              </p>
              <p>
                <span className="text-muted-foreground">Date:</span>{" "}
                {format(new Date(bill.date), "dd-MM-yyyy")}
              </p>
              <p>
                <span className="text-muted-foreground">GST No.</span> {company.gstNo}
              </p>
              <p>
                <span className="text-muted-foreground">PAN No.</span> {company.panNo}
              </p>
              <p>
                <span className="text-muted-foreground">State Code:</span> {company.stateCode}
              </p>
            </div>
          </div>

          {/* Items Table */}
          <div className="border border-border rounded-lg overflow-hidden mb-6">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-sm font-medium">No.</th>
                  <th className="text-left py-3 px-4 text-sm font-medium">Description</th>
                  <th className="text-left py-3 px-4 text-sm font-medium">HSN No.</th>
                  <th className="text-right py-3 px-4 text-sm font-medium">Qty.</th>
                  <th className="text-right py-3 px-4 text-sm font-medium">Unit</th>
                  <th className="text-right py-3 px-4 text-sm font-medium">Rate</th>
                  <th className="text-right py-3 px-4 text-sm font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {bill.items.map((item, index) => (
                  <tr key={item.id} className="border-b border-border/50">
                    <td className="py-3 px-4">{index + 1}</td>
                    <td className="py-3 px-4">{item.description}</td>
                    <td className="py-3 px-4">{item.hsnNo}</td>
                    <td className="py-3 px-4 text-right">{item.qty}</td>
                    <td className="py-3 px-4 text-right">{item.unit}</td>
                    <td className="py-3 px-4 text-right">₹{item.rate.toFixed(2)}</td>
                    <td className="py-3 px-4 text-right font-medium">₹{item.amount.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Bank Details & Totals */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <p className="font-medium">Bank Details:</p>
              <p>
                <span className="text-muted-foreground">Bank Name:</span> {bank.bankName}
              </p>
              <p>
                <span className="text-muted-foreground">A/c. No.:</span> {bank.accountNo}
              </p>
              <p>
                <span className="text-muted-foreground">IFSC Code:</span> {bank.ifscCode}
              </p>
            </div>
            <div className="bg-muted/50 rounded-xl p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">TOTAL</span>
                <span>₹{bill.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">CGST @ {bill.cgstPercent}%</span>
                <span>₹{bill.cgstAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">SGST @ {bill.sgstPercent}%</span>
                <span>₹{bill.sgstAmount.toFixed(2)}</span>
              </div>
              <div className="border-t border-border pt-2 flex justify-between font-bold">
                <span>TOTAL After GST</span>
                <span className="text-primary">₹{bill.totalAfterGst.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-8 pt-6 border-t border-border flex justify-between items-end">
            <div className="text-sm text-muted-foreground">
              Thank you for your business!
            </div>
            <div className="text-right">
              <p className="font-medium">For, {company.name}</p>
              <p className="text-sm text-muted-foreground mt-8">Authorized Signatory</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
