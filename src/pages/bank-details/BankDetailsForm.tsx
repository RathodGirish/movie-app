import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getBankDetail, saveBankDetails, getUsers, saveBankDetailsForUser, type UserWithProfile } from "@/lib/storage";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

const bankSchema = z.object({
  bankName: z.string().min(1, "Bank name is required"),
  accountNo: z.string().min(1, "Account number is required"),
  ifscCode: z.string().min(1, "IFSC code is required"),
  branchName: z.string().optional(),
});

type BankFormData = z.infer<typeof bankSchema>;

export default function BankDetailsForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { profile } = useAuth();
  const isEditing = Boolean(id);
  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const [existingBank, setExistingBank] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<UserWithProfile[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");

  const form = useForm<BankFormData>({
    resolver: zodResolver(bankSchema),
    defaultValues: {
      bankName: "",
      accountNo: "",
      ifscCode: "",
      branchName: "",
    },
  });

  useEffect(() => {
    const loadData = async () => {
      if (isAdmin && !isEditing) {
        const usersList = await getUsers();
        setUsers(usersList);
      }

      if (!isEditing || !id) return;
      setLoading(true);
      const found = await getBankDetail(id);
      if (found) {
        setExistingBank(found);
        form.reset({
          bankName: found.bankName,
          accountNo: found.accountNo,
          ifscCode: found.ifscCode,
          branchName: found.branchName || "",
        });
      }
      setLoading(false);
    };
    loadData();
  }, [form, id, isEditing, isAdmin]);

  const onSubmit = async (data: BankFormData) => {
    if (isAdmin && !isEditing && !selectedUserId) {
      toast({
        title: "Error",
        description: "Please select a user to create this bank account for.",
        variant: "destructive",
      });
      return;
    }

    try {
      const bank = {
        id: isEditing && id ? id : crypto.randomUUID(),
        bankName: data.bankName,
        accountNo: data.accountNo,
        ifscCode: data.ifscCode,
        branchName: data.branchName,
        createdAt: existingBank?.createdAt || new Date().toISOString(),
      };

      if (isAdmin && !isEditing && selectedUserId) {
        await saveBankDetailsForUser(bank, selectedUserId);
      } else {
        await saveBankDetails(bank);
      }

      toast({
        title: isEditing ? "Bank account updated" : "Bank account added",
        description: `${data.bankName} has been ${isEditing ? "updated" : "added"} successfully.`,
      });
      navigate("/bank-details");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save bank account. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl mx-auto pb-8">
      <div className="flex items-center gap-4 pb-2">
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => navigate("/bank-details")}
          className="hover:bg-muted/80 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="font-display text-3xl font-bold text-foreground">
            {isEditing ? "Edit Bank Account" : "Add Bank Account"}
          </h1>
          <p className="text-muted-foreground mt-1.5 text-sm">
            {isEditing ? "Update bank account details" : "Enter bank account details"}
          </p>
        </div>
      </div>

      <Card className="border-0 shadow-md hover:shadow-lg transition-shadow duration-200">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl">Bank Information</CardTitle>
          <CardDescription className="text-sm mt-1.5">
            Add your bank details to display on invoices
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Admin: User selector for new bank accounts */}
              {isAdmin && !isEditing && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Create For User *</label>
                  <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a user" />
                    </SelectTrigger>
                    <SelectContent>
                      {users.map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          {user.username || user.email || user.id}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {users.length === 0 && (
                    <p className="text-sm text-muted-foreground">No users found. Users need to be created first.</p>
                  )}
                </div>
              )}

              <FormField
                control={form.control}
                name="bankName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">Bank Name</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., IDBI Bank" 
                        {...field} 
                        className="transition-all focus:ring-2 focus:ring-primary/20 border-border/60 hover:border-border"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="accountNo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">Account Number</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Enter account number" 
                        {...field} 
                        className="transition-all focus:ring-2 focus:ring-primary/20 border-border/60 hover:border-border"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="ifscCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">IFSC Code</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., IBKL0001850" 
                        {...field} 
                        className="transition-all focus:ring-2 focus:ring-primary/20 border-border/60 hover:border-border"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="branchName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">Branch Name (Optional)</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Enter branch name" 
                        {...field} 
                        className="transition-all focus:ring-2 focus:ring-primary/20 border-border/60 hover:border-border"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end gap-3 pt-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => navigate("/bank-details")}
                  className="min-w-[100px] shadow-sm hover:shadow-md transition-all"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={loading}
                  className="min-w-[160px] shadow-md hover:shadow-lg transition-all bg-primary hover:bg-primary/90"
                >
                  {isEditing ? "Update Bank Account" : "Save Bank Account"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
