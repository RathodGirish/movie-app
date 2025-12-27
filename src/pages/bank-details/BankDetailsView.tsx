import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Edit } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BankDetails } from "@/types";
import { getBankDetail } from "@/lib/storage";

export default function BankDetailsView() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [bank, setBank] = useState<BankDetails | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      const found = await getBankDetail(id);
      setBank(found);
    };
    load();
  }, [id]);

  if (!bank) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/bank-details")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="font-display text-3xl font-bold text-foreground">Bank account not found</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/bank-details")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="font-display text-3xl font-bold text-foreground">Bank Account</h1>
            <p className="text-muted-foreground mt-1">{bank.bankName}</p>
          </div>
        </div>
        <Link to={`/bank-details/${bank.id}/edit`}>
          <Button variant="outline" className="gap-2">
            <Edit className="h-4 w-4" />
            Edit
          </Button>
        </Link>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle>Account Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Bank Name</span>
            <span className="font-medium text-right">{bank.bankName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Account No.</span>
            <span className="font-mono">{bank.accountNo}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">IFSC Code</span>
            <span className="font-mono">{bank.ifscCode}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Branch</span>
            <span className="font-medium">{bank.branchName || "-"}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

