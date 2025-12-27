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
import { Item, Unit } from "@/types";
import { getItem, saveItem, getUsers, saveItemForUser, type UserWithProfile } from "@/lib/storage";
import { toast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem as SelectOption,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";

const itemSchema = z.object({
  description: z.string().min(1, "Description is required"),
  hsnNo: z.string().optional(),
  rate: z.coerce.number().min(0, "Rate must be 0 or greater"),
  unit: z.nativeEnum(Unit, {
    required_error: "Unit is required",
  }),
});

type ItemFormData = z.infer<typeof itemSchema>;

export default function ItemForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { profile } = useAuth();
  const isEditing = Boolean(id);
  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const [existingItem, setExistingItem] = useState<Item | null>(null);
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<UserWithProfile[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");

  const form = useForm<ItemFormData>({
    resolver: zodResolver(itemSchema),
    defaultValues: {
      description: "",
      hsnNo: "",
      rate: 0,
      unit: Unit.ITEM,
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
      const found = await getItem(id);
      if (found) {
        setExistingItem(found);
        form.reset({
          description: found.description,
          hsnNo: found.hsnNo || "",
          rate: found.rate,
          unit: found.unit,
        });
      }
      setLoading(false);
    };
    loadData();
  }, [form, id, isEditing, isAdmin]);

  const onSubmit = async (data: ItemFormData) => {
    if (isAdmin && !isEditing && !selectedUserId) {
      toast({
        title: "Error",
        description: "Please select a user to create this item for.",
        variant: "destructive",
      });
      return;
    }

    try {
      const itemData: Item = {
        id: isEditing && id ? id : crypto.randomUUID(),
        description: data.description,
        hsnNo: data.hsnNo || undefined,
        rate: data.rate,
        unit: data.unit,
        createdAt: existingItem?.createdAt || new Date().toISOString(),
      };

      if (isAdmin && !isEditing && selectedUserId) {
        await saveItemForUser(itemData, selectedUserId);
      } else {
        await saveItem(itemData);
      }

      toast({
        title: isEditing ? "Item updated" : "Item created",
        description: `The item has been ${isEditing ? "updated" : "created"} successfully.`,
      });
      navigate("/items");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create item. Please try again.",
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
          onClick={() => navigate("/items")}
          className="hover:bg-muted/80 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="font-display text-3xl font-bold text-foreground">
            {isEditing ? "Edit Item" : "Add New Item"}
          </h1>
          <p className="text-muted-foreground mt-1.5 text-sm">
            {isEditing ? "Update item details" : "Create a reusable item for bills"}
          </p>
        </div>
      </div>

      <Card className="border-0 shadow-md hover:shadow-lg transition-shadow duration-200">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl">Item Details</CardTitle>
          <CardDescription className="text-sm mt-1.5">Enter the item information</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              {/* Admin: User selector for new items */}
              {isAdmin && !isEditing && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Create For User *</label>
                  <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a user" />
                    </SelectTrigger>
                    <SelectContent>
                      {users.map((user) => (
                        <SelectOption key={user.id} value={user.id}>
                          {user.username || user.email || user.id}
                        </SelectOption>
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
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">Description *</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Product/Service description" 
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
                name="hsnNo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">HSN No. (Optional)</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="HSN/SAC code" 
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
                name="rate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">Default Rate (₹)</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        step="0.01" 
                        placeholder="0.00" 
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
                name="unit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">Unit</FormLabel>
                    <FormControl>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <SelectTrigger className="border-border/60 hover:border-border transition-colors">
                          <SelectValue placeholder="Select unit" />
                        </SelectTrigger>
                        <SelectContent className="bg-popover">
                          {Object.values(Unit).map((unit) => (
                            <SelectOption key={unit} value={unit}>
                              {unit}
                            </SelectOption>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-3 pt-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => navigate("/items")}
                  className="min-w-[100px] shadow-sm hover:shadow-md transition-all"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={loading}
                  className="flex-1 shadow-md hover:shadow-lg transition-all bg-primary hover:bg-primary/90"
                >
                  {isEditing ? "Update Item" : "Create Item"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
