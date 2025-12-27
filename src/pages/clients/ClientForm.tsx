import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { getClient, saveClient, getUsers, saveClientForUser, type UserWithProfile } from "@/lib/storage";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

const clientSchema = z.object({
  name: z.string().min(1, "Name is required"),
  address: z.string().min(1, "Address is required"),
  gstNo: z.string().min(1, "GST number is required"),
  panNo: z.string().min(1, "PAN number is required"),
  stateCode: z.string().min(1, "State code is required"),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
});

type ClientFormData = z.infer<typeof clientSchema>;

export default function ClientForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { profile } = useAuth();
  const isEditing = Boolean(id);
  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";
  
  const [existingClient, setExistingClient] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<UserWithProfile[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");

  const form = useForm<ClientFormData>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      name: "",
      address: "",
      gstNo: "",
      panNo: "",
      stateCode: "",
      phone: "",
      email: "",
    },
  });

  useEffect(() => {
    const loadData = async () => {
      // Load users if admin
      if (isAdmin && !isEditing) {
        const usersList = await getUsers();
        setUsers(usersList);
      }

      if (!isEditing || !id) return;
      setLoading(true);
      const found = await getClient(id);
      if (found) {
        setExistingClient(found);
        form.reset({
          name: found.name,
          address: found.address,
          gstNo: found.gstNo,
          panNo: found.panNo,
          stateCode: found.stateCode,
          phone: found.phone || "",
          email: found.email || "",
        });
      }
      setLoading(false);
    };
    loadData();
  }, [form, id, isEditing, isAdmin]);

  const onSubmit = async (data: ClientFormData) => {
    // Validate user selection for admin creating new client
    if (isAdmin && !isEditing && !selectedUserId) {
      toast({
        title: "Error",
        description: "Please select a user to create this client for.",
        variant: "destructive",
      });
      return;
    }

    try {
      const client = {
        id: isEditing && id ? id : crypto.randomUUID(),
        name: data.name,
        address: data.address,
        gstNo: data.gstNo,
        panNo: data.panNo,
        stateCode: data.stateCode,
        phone: data.phone,
        email: data.email,
        createdAt: existingClient?.createdAt || new Date().toISOString(),
      };

      if (isAdmin && !isEditing && selectedUserId) {
        await saveClientForUser(client, selectedUserId);
      } else {
        await saveClient(client);
      }

      toast({
        title: isEditing ? "Client updated" : "Client added",
        description: `${data.name} has been ${isEditing ? "updated" : "added"} successfully.`,
      });
      navigate("/clients");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save client. Please try again.",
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
          onClick={() => navigate("/clients")}
          className="hover:bg-muted/80 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="font-display text-3xl font-bold text-foreground">
            {isEditing ? "Edit Client" : "Add Client"}
          </h1>
          <p className="text-muted-foreground mt-1.5 text-sm">
            {isEditing ? "Update client details" : "Enter client details"}
          </p>
        </div>
      </div>

      <Card className="border-0 shadow-md hover:shadow-lg transition-shadow duration-200">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl">Client Information</CardTitle>
          <CardDescription className="text-sm mt-1.5">
            Fill in the client's business details for invoicing
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Admin: User selector for new clients */}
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
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">Company Name (M/s)</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Enter company name" 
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
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">Address</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Enter full address" 
                        {...field} 
                        className="transition-all focus:ring-2 focus:ring-primary/20 border-border/60 hover:border-border min-h-[100px]"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="gstNo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium">GST Number</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., 24AAIKPM1774E1ZV" 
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
                  name="panNo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium">PAN Number</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., AAIKPM1774E" 
                          {...field} 
                          className="transition-all focus:ring-2 focus:ring-primary/20 border-border/60 hover:border-border"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="stateCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium">State Code</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., 24 (GUJARAT)" 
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
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium">Phone (Optional)</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Enter phone number" 
                          {...field} 
                          className="transition-all focus:ring-2 focus:ring-primary/20 border-border/60 hover:border-border"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">Email (Optional)</FormLabel>
                    <FormControl>
                      <Input 
                        type="email" 
                        placeholder="Enter email address" 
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
                  onClick={() => navigate("/clients")}
                  className="min-w-[100px] shadow-sm hover:shadow-md transition-all"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={loading}
                  className="min-w-[120px] shadow-md hover:shadow-lg transition-all bg-primary hover:bg-primary/90"
                >
                  {isEditing ? "Update Client" : "Save Client"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
