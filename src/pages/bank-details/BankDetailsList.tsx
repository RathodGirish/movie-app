import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2, Building2, Eye, Edit } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { BankDetails } from "@/types";
import { getBankDetails, deleteBankDetails } from "@/lib/storage";
import { toast } from "@/hooks/use-toast";

export default function BankDetailsList() {
  const [banks, setBanks] = useState<BankDetails[]>([]);

  useEffect(() => {
    const loadBanks = async () => {
      const banksData = await getBankDetails();
      setBanks(banksData);
    };
    loadBanks();
  }, []);

  const handleDelete = async (id: string) => {
    try {
      await deleteBankDetails(id);
      const banksData = await getBankDetails();
      setBanks(banksData);
      toast({
        title: "Bank account deleted",
        description: "The bank account has been removed successfully.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete bank account. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">Bank Details</h1>
          <p className="text-muted-foreground mt-1">Manage your bank account information</p>
        </div>
        <Link to="/bank-details/new">
          <Button className="gap-2">
            <Plus className="h-4 w-4" />
            Add Bank Account
          </Button>
        </Link>
      </div>

      {banks.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-16 text-center">
            <Building2 className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">No bank accounts added yet</p>
            <Link to="/bank-details/new">
              <Button>Add your first bank account</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {banks.map((bank) => (
            <Card key={bank.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg font-display">{bank.bankName}</CardTitle>
                    {bank.branchName && (
                      <CardDescription className="mt-1">{bank.branchName}</CardDescription>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Link to={`/bank-details/${bank.id}`}>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <Eye className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Link to={`/bank-details/${bank.id}/edit`}>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <Edit className="h-4 w-4" />
                      </Button>
                    </Link>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Bank Account</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to delete this bank account? This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleDelete(bank.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Account No:</span>
                  <span className="font-mono">{bank.accountNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">IFSC Code:</span>
                  <span className="font-mono">{bank.ifscCode}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
