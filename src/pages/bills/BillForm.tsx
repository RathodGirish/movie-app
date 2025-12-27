import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { useForm, useFieldArray } from "react-hook-form";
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
import { Bill, Client, BankDetails, Item, Unit } from "@/types";
import {
  getClients, getBankDetails, getBills, getBill, saveBill, getNextBillNo, getItems, saveItemsFromBill,
  getUsers, getClientsByUserId, getBankDetailsByUserId, getItemsByUserId, saveBillForUser, getNextBillNoForUser,
  type UserWithProfile
} from "@/lib/storage";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

const billItemSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("ITEM"),
    id: z.string(),
    description: z.string().min(1, "Description is required"),
    hsnNo: z.string().optional(),
    qty: z.coerce.number().min(0.01, "Quantity must be greater than 0"),
    rate: z.coerce.number().min(0.01, "Rate must be greater than 0"),
    amount: z.number(),
    unit: z.nativeEnum(Unit),
    sign: z.enum(["ADD", "LESS"]).optional(),
    vatavPercent: z.number().optional(),
  }),
  z.object({
    type: z.literal("CLAIM"),
    id: z.string(),
    description: z.string().min(1, "Description is required"),
    hsnNo: z.string().optional(),
    qty: z.coerce.number().min(0, "Quantity must be 0 or greater"),
    rate: z.coerce.number().min(0, "Rate must be 0 or greater"),
    amount: z.number(),
    unit: z.nativeEnum(Unit),
    sign: z.enum(["ADD", "LESS"]),
    vatavPercent: z.number().optional(),
  }),
  z.object({
    type: z.literal("VATAV"),
    id: z.string(),
    description: z.string().min(1, "Description is required"),
    hsnNo: z.string().optional(),
    qty: z.coerce.number().min(0),
    rate: z.coerce.number().min(0),
    amount: z.number(),
    unit: z.nativeEnum(Unit),
    sign: z.enum(["ADD", "LESS"]).optional(),
    vatavPercent: z.union([z.literal(5), z.literal(12), z.literal(18)]),
  }),
]);

const billSchema = z.object({
  clientId: z.string().min(1, "Please select a client"),
  bankId: z.string().min(1, "Please select a bank account"),
  date: z.string().min(1, "Date is required"),
  cgstPercent: z.coerce.number().min(0).max(100),
  sgstPercent: z.coerce.number().min(0).max(100),
  items: z.array(billItemSchema).min(1, "At least one item is required"),
});

type BillFormData = z.infer<typeof billSchema>;

export default function BillForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { profile } = useAuth();
  const isEditing = Boolean(id);
  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const [clients, setClients] = useState<Client[]>([]);
  const [banks, setBanks] = useState<BankDetails[]>([]);
  const [savedItems, setSavedItems] = useState<Item[]>([]);
  const [openItemPopover, setOpenItemPopover] = useState<number | null>(null);
  const [users, setUsers] = useState<UserWithProfile[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");

  const form = useForm<BillFormData>({
    resolver: zodResolver(billSchema),
    defaultValues: {
      clientId: "",
      bankId: "",
      date: new Date().toISOString().split("T")[0],
      cgstPercent: 2.5,
      sgstPercent: 2.5,
      items: [
        {
          id: crypto.randomUUID(),
          type: "ITEM",
          description: "",
          hsnNo: "",
          qty: 0,
          rate: 0,
          amount: 0,
          unit: Unit.ITEM,
          sign: "ADD",
        },
      ],
    },
  });

  const { fields, append, remove, insert } = useFieldArray({
    control: form.control,
    name: "items",
  });

  // Load users for admin
  useEffect(() => {
    if (isAdmin && !isEditing) {
      getUsers().then(setUsers);
    }
  }, [isAdmin, isEditing]);

  // Load data based on selected user (for admin) or current user
  useEffect(() => {
    let active = true;
    const loadData = async () => {
      // For admin creating new bill, wait for user selection
      if (isAdmin && !isEditing && !selectedUserId) {
        setClients([]);
        setBanks([]);
        setSavedItems([]);
        return;
      }

      let clientsData: Client[];
      let banksData: BankDetails[];
      let itemsData: Item[];

      if (isAdmin && !isEditing && selectedUserId) {
        // Admin creating for specific user
        [clientsData, banksData, itemsData] = await Promise.all([
          getClientsByUserId(selectedUserId),
          getBankDetailsByUserId(selectedUserId),
          getItemsByUserId(selectedUserId),
        ]);
      } else {
        // Regular user or editing
        [clientsData, banksData, itemsData] = await Promise.all([
          getClients(),
          getBankDetails(),
          getItems(),
        ]);
      }

      if (!active) return;
      setClients(clientsData);
      setBanks(banksData);
      setSavedItems(itemsData);

      // Reset client/bank selection when user changes
      if (isAdmin && !isEditing && selectedUserId) {
        form.setValue("clientId", "");
        form.setValue("bankId", "");
      }

      if (isEditing && id) {
        const bill = await getBill(id);
        if (bill && active) {
          form.reset({
            clientId: bill.clientId,
            bankId: bill.bankId,
            date: bill.date,
            cgstPercent: bill.cgstPercent,
            sgstPercent: bill.sgstPercent,
            items: bill.items.map(item => ({
              ...item,
              type: item.type || "ITEM",
              hsnNo: item.hsnNo || "",
              unit: item.unit || Unit.ITEM,
              sign: item.sign || "ADD",
              vatavPercent: item.vatavPercent,
            })) as BillFormData["items"],
          });
        }
      }
    };
    loadData();
    return () => {
      active = false;
    };
  }, [id, isEditing, form, isAdmin, selectedUserId]);

  const watchItems = form.watch("items");
  const watchCgst = form.watch("cgstPercent");
  const watchSgst = form.watch("sgstPercent");

  const computeBillValues = (items: BillFormData["items"]) => {
    let runningSubtotal = 0;
    const computedItems = items.map((item) => {
      let amount = 0;
      if (item.type === "VATAV") {
        const pct = Number(item.vatavPercent || 0);
        amount = -1 * runningSubtotal * (pct / 100);
      } else {
        amount = (item.qty || 0) * (item.rate || 0);
        if (item.type === "CLAIM" && item.sign === "LESS") {
          amount = -amount;
        }
      }
      runningSubtotal += amount;
      return { ...item, amount };
    });
    const subtotal = runningSubtotal;
    const cgstAmount = (subtotal * (watchCgst || 0)) / 100;
    const sgstAmount = (subtotal * (watchSgst || 0)) / 100;
    const totalAfterGst = subtotal + cgstAmount + sgstAmount;
    return { computedItems, subtotal, cgstAmount, sgstAmount, totalAfterGst };
  };

  const { computedItems, subtotal, cgstAmount, sgstAmount, totalAfterGst } = computeBillValues(watchItems);

  const selectSavedItem = (index: number, savedItem: Item) => {
    form.setValue(`items.${index}.type`, "ITEM");
    form.setValue(`items.${index}.description`, savedItem.description);
    form.setValue(`items.${index}.hsnNo`, savedItem.hsnNo || "");
    form.setValue(`items.${index}.rate`, savedItem.rate);
    form.setValue(`items.${index}.unit`, savedItem.unit || Unit.ITEM);
    form.setValue(`items.${index}.sign`, "ADD");
    form.setValue(`items.${index}.vatavPercent`, undefined);
    setOpenItemPopover(null);
  };

  const handleTypeChange = (index: number, type: "ITEM" | "CLAIM" | "VATAV") => {
    form.setValue(`items.${index}.type`, type);
    if (type === "VATAV") {
      form.setValue(`items.${index}.qty`, 0);
      form.setValue(`items.${index}.rate`, 0);
      form.setValue(`items.${index}.sign`, "LESS");
      form.setValue(`items.${index}.vatavPercent`, 5);
    } else if (type === "CLAIM") {
      form.setValue(`items.${index}.sign`, "ADD");
      form.setValue(`items.${index}.vatavPercent`, undefined);
    } else {
      form.setValue(`items.${index}.sign`, "ADD");
      form.setValue(`items.${index}.vatavPercent`, undefined);
    }
  };

  const onSubmit = async (data: BillFormData) => {
    // Validate user selection for admin creating new bill
    if (isAdmin && !isEditing && !selectedUserId) {
      toast({
        title: "Error",
        description: "Please select a user to create this bill for.",
        variant: "destructive",
      });
      return;
    }

    try {
      const { computedItems, subtotal, cgstAmount, sgstAmount, totalAfterGst } = computeBillValues(data.items);

      const bills = await getBills();
      const existingBill = isEditing && id ? bills.find((b) => b.id === id) : null;

      // Get next bill number - for admin creating for user, use user's counter
      const nextBillNo = isAdmin && !isEditing && selectedUserId
        ? await getNextBillNoForUser(selectedUserId)
        : await getNextBillNo();

      const billData: Bill = {
        id: isEditing && id ? id : crypto.randomUUID(),
        billNo: existingBill?.billNo || nextBillNo,
        date: data.date,
        clientId: data.clientId,
        bankId: data.bankId,
        items: computedItems.map((item) => ({
          id: item.id,
          description: item.description,
          hsnNo: item.hsnNo || undefined,
          qty: item.qty,
          rate: item.rate,
          amount: item.amount,
          unit: item.unit || Unit.ITEM,
          type: item.type,
          sign: item.sign,
          vatavPercent: item.vatavPercent,
        })),
        subtotal,
        cgstPercent: data.cgstPercent,
        sgstPercent: data.sgstPercent,
        cgstAmount,
        sgstAmount,
        totalAfterGst,
        createdAt: existingBill?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // Save bill - for admin creating for user, use special function
      if (isAdmin && !isEditing && selectedUserId) {
        await saveBillForUser(billData, selectedUserId);
      } else {
        await saveBill(billData);
      }

      // Auto-save new items to items module
      await saveItemsFromBill(billData.items);

      toast({
        title: isEditing ? "Bill updated" : "Bill created",
        description: `Bill #${billData.billNo} has been ${isEditing ? "updated" : "created"} successfully.`,
      });
      navigate("/bills");
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to ${isEditing ? "update" : "create"} bill. Please try again.`,
        variant: "destructive",
      });
    }
  };

  const addItem = () => {
    if (fields.length >= 20) {
      toast({ title: "Limit reached", description: "Maximum 20 items allowed.", variant: "destructive" });
      return;
    }
    append({
      id: crypto.randomUUID(),
      type: "ITEM",
      description: "",
      hsnNo: "",
      qty: 0,
      rate: 0,
      amount: 0,
      unit: Unit.ITEM,
      sign: "ADD",
    });
  };

  const addClaimAfter = (index: number) => {
    if (fields.length >= 20) {
      toast({ title: "Limit reached", description: "Maximum 20 items allowed.", variant: "destructive" });
      return;
    }
    insert(index + 1, {
      id: crypto.randomUUID(),
      type: "CLAIM",
      description: "Claim",
      hsnNo: "",
      qty: 1,
      rate: 0,
      amount: 0,
      unit: Unit.ITEM,
      sign: "ADD",
    });
  };

  const addVatavAfter = (index: number) => {
    if (fields.length >= 20) {
      toast({ title: "Limit reached", description: "Maximum 20 items allowed.", variant: "destructive" });
      return;
    }
    insert(index + 1, {
      id: crypto.randomUUID(),
      type: "VATAV",
      description: "Vatav",
      hsnNo: "",
      qty: 0,
      rate: 0,
      amount: 0,
      unit: Unit.ITEM,
      sign: "LESS",
      vatavPercent: 5,
    });
  };

  if (!isAdmin && (clients.length === 0 || banks.length === 0)) {
    return (
      <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/bills")}
            className="hover:bg-muted/80 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="font-display text-3xl font-bold text-foreground">
              {isEditing ? "Edit Bill" : "Create New Bill"}
            </h1>
          </div>
        </div>

        <Card className="border-0 shadow-md bg-gradient-to-br from-card to-muted/20">
          <CardContent className="py-16 text-center">
            <div className="max-w-md mx-auto space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-muted flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <p className="text-muted-foreground text-base leading-relaxed">
                {clients.length === 0 && banks.length === 0
                  ? "Please add at least one client and one bank account before creating bills."
                  : clients.length === 0
                    ? "Please add at least one client before creating bills."
                    : "Please add at least one bank account before creating bills."}
              </p>
              <div className="flex gap-3 justify-center pt-2">
                {clients.length === 0 && (
                  <Button
                    onClick={() => navigate("/clients/new")}
                    className="shadow-sm hover:shadow-md transition-shadow"
                  >
                    Add Client
                  </Button>
                )}
                {banks.length === 0 && (
                  <Button
                    onClick={() => navigate("/bank-details/new")}
                    className="shadow-sm hover:shadow-md transition-shadow"
                  >
                    Add Bank Account
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto pb-8">
      <div className="flex items-center gap-4 pb-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate("/bills")}
          className="hover:bg-muted/80 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="font-display text-3xl font-bold text-foreground">
            {isEditing ? "Edit Bill" : "Create New Bill"}
          </h1>
          <p className="text-muted-foreground mt-1.5 text-sm">
            {isEditing ? "Update bill details" : "Fill in the invoice details"}
          </p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Admin: User selector for new bills */}
          {isAdmin && !isEditing && (
            <Card className="border-0 shadow-md border-l-4 border-l-primary">
              <CardHeader className="pb-4">
                <CardTitle className="text-xl">Create Bill For User</CardTitle>
                <CardDescription className="text-sm mt-1.5">Select which user this bill is for</CardDescription>
              </CardHeader>
              <CardContent>
                <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                  <SelectTrigger className="w-full md:w-1/2">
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
                  <p className="text-sm text-muted-foreground mt-2">No users found. Users need to be created first.</p>
                )}
                {selectedUserId && clients.length === 0 && (
                  <p className="text-sm text-amber-600 mt-2">This user has no clients. Add a client first.</p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Basic Info */}
          <Card className="border-0 shadow-md hover:shadow-lg transition-shadow duration-200">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl">Bill Information</CardTitle>
              <CardDescription className="text-sm mt-1.5">Select client and bank details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="clientId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium">Client (M/s)</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="border-border/60 hover:border-border transition-colors">
                            <SelectValue placeholder="Select client" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-popover">
                          {clients.map((client) => (
                            <SelectItem key={client.id} value={client.id}>
                              {client.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="bankId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium">Bank Account</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="border-border/60 hover:border-border transition-colors">
                            <SelectValue placeholder="Select bank" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-popover">
                          {banks.map((bank) => (
                            <SelectItem key={bank.id} value={bank.id}>
                              {bank.bankName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium">Date</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          {...field}
                          className="transition-all focus:ring-2 focus:ring-primary/20 border-border/60 hover:border-border"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          {/* Items */}
          <Card className="border-0 shadow-md hover:shadow-lg transition-shadow duration-200">
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <div>
                <CardTitle className="text-xl">Line Items</CardTitle>
                <CardDescription className="text-sm mt-1.5">
                  Add products or services - select from saved items or create new
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addItem}
                className="shadow-sm hover:shadow-md hover:bg-accent/50 transition-all"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Item
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="hidden md:grid grid-cols-12 gap-3 text-xs font-semibold text-muted-foreground px-3 py-2 bg-muted/50 rounded-md border-b border-border/50">
                  <div className="col-span-4">Description</div>
                  <div className="col-span-2">HSN No.</div>
                  <div className="col-span-2">Qty</div>
                  <div className="col-span-1">Unit/Type</div>
                  <div className="col-span-2">Rate / Vatav</div>
                  <div className="col-span-1 text-right">Amount</div>
                  <div className="col-span-1"></div>
                </div>

                {fields.map((field, index) => (
                  <div
                    key={field.id}
                    className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 bg-gradient-to-br from-card to-muted/20 rounded-lg border border-border/50 hover:border-border hover:shadow-sm transition-all duration-200"
                  >
                    <FormField
                      control={form.control}
                      name={`items.${index}.description`}
                      render={({ field: descField }) => (
                        <FormItem className="md:col-span-4">
                          <FormLabel className="md:hidden text-xs font-medium mb-1.5">Description</FormLabel>
                          <div className="relative">
                            <FormControl>
                              <Input
                                placeholder="Type or select item..."
                                {...descField}
                                onFocus={() => setOpenItemPopover(index)}
                                onClick={() => setOpenItemPopover(index)}
                                onChange={(e) => {
                                  descField.onChange(e);
                                  setOpenItemPopover(index);
                                }}
                                onBlur={() => setTimeout(() => setOpenItemPopover(null), 100)}
                                className="transition-all focus:ring-2 focus:ring-primary/20 border-border/60 hover:border-border"
                              />
                            </FormControl>

                            {openItemPopover === index && (
                              <div className="absolute left-0 right-0 z-50 mt-1.5 max-h-64 overflow-auto rounded-lg border border-border bg-popover shadow-lg backdrop-blur-sm animate-in fade-in-0 zoom-in-95 duration-200">
                                <div className="sticky top-0 bg-muted/80 backdrop-blur-sm px-3 py-2.5 text-xs font-semibold text-muted-foreground uppercase border-b border-border/50">
                                  Saved Items
                                </div>
                                <div className="py-1">
                                  {(savedItems || [])
                                    .filter((savedItem) => {
                                      const query = (descField.value || "").toLowerCase();
                                      if (!query) return true;
                                      return savedItem.description.toLowerCase().includes(query);
                                    })
                                    .map((savedItem) => (
                                      <button
                                        type="button"
                                        key={savedItem.id}
                                        className="w-full px-3 py-2.5 text-left hover:bg-accent/50 active:bg-accent transition-colors border-b border-border/30 last:border-b-0"
                                        onMouseDown={(e) => e.preventDefault()}
                                        onClick={() => {
                                          selectSavedItem(index, savedItem);
                                          setOpenItemPopover(null);
                                        }}
                                      >
                                        <div className="flex flex-col gap-0.5">
                                          <span className="font-medium text-sm">{savedItem.description}</span>
                                          <span className="text-xs text-muted-foreground">
                                            {savedItem.hsnNo && `HSN: ${savedItem.hsnNo} • `}
                                            ₹{savedItem.rate.toFixed(2)} • {savedItem.unit}
                                          </span>
                                        </div>
                                      </button>
                                    ))}

                                  {(savedItems || []).filter((savedItem) => {
                                    const query = (descField.value || "").toLowerCase();
                                    if (!query) return true;
                                    return savedItem.description.toLowerCase().includes(query);
                                  }).length === 0 && (
                                      <div className="px-3 py-4 text-sm text-muted-foreground text-center">
                                        No matching items found. Saving will add this as a new item.
                                      </div>
                                    )}
                                </div>
                              </div>
                            )}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`items.${index}.hsnNo`}
                      render={({ field }) => (
                        <FormItem className="md:col-span-2">
                          <FormLabel className="md:hidden text-xs font-medium mb-1.5">HSN No.</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="HSN (optional)"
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
                      name={`items.${index}.qty`}
                      render={({ field }) => (
                        <FormItem className="md:col-span-2">
                          <FormLabel className="md:hidden text-xs font-medium mb-1.5">Quantity</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              step="0.01"
                              placeholder="0"
                              {...field}
                              disabled={watchItems[index]?.type === "VATAV"}
                              onChange={(e) => {
                                field.onChange(e);
                              }}
                              className="transition-all focus:ring-2 focus:ring-primary/20 border-border/60 hover:border-border disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="md:col-span-1 flex flex-col gap-2 justify-center">
                      <span className="md:hidden text-xs text-muted-foreground font-medium mb-1">Unit / Type</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-md">
                          {watchItems[index]?.unit || Unit.ITEM}
                        </span>
                      </div>
                      <Select
                        value={watchItems[index]?.type || "ITEM"}
                        onValueChange={(val) => handleTypeChange(index, val as any)}
                      >
                        <SelectTrigger className="h-8 text-xs border-border/60 hover:border-border transition-colors">
                          <SelectValue placeholder="Type" />
                        </SelectTrigger>
                        <SelectContent className="bg-popover">
                          <SelectItem value="ITEM">Item</SelectItem>
                          <SelectItem value="CLAIM">Claim</SelectItem>
                          <SelectItem value="VATAV">Vatav</SelectItem>
                        </SelectContent>
                      </Select>
                      {watchItems[index]?.type === "CLAIM" && (
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[11px] font-medium text-muted-foreground">Sign:</span>
                          <Select
                            value={watchItems[index]?.sign || "ADD"}
                            onValueChange={(val) => {
                              form.setValue(`items.${index}.sign`, val as any);
                            }}
                          >
                            <SelectTrigger className="h-8 text-xs w-20 border-border/60 hover:border-border transition-colors">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-popover">
                              <SelectItem value="ADD">Add</SelectItem>
                              <SelectItem value="LESS">Less</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>

                    <FormField
                      control={form.control}
                      name={`items.${index}.rate`}
                      render={({ field }) => (
                        <FormItem className="md:col-span-2">
                          <FormLabel className="md:hidden text-xs font-medium mb-1.5">Rate</FormLabel>
                          <FormControl>
                            {watchItems[index]?.type === "VATAV" ? (
                              <Select
                                value={String(watchItems[index]?.vatavPercent ?? 5)}
                                onValueChange={(val) => {
                                  form.setValue(`items.${index}.vatavPercent`, Number(val));
                                }}
                              >
                                <SelectTrigger className="border-border/60 hover:border-border transition-colors">
                                  <SelectValue placeholder="Vatav %" />
                                </SelectTrigger>
                                <SelectContent className="bg-popover">
                                  <SelectItem value="5">Vatav 5%</SelectItem>
                                  <SelectItem value="12">Vatav 12%</SelectItem>
                                  <SelectItem value="18">Vatav 18%</SelectItem>
                                </SelectContent>
                              </Select>
                            ) : (
                              <Input
                                type="number"
                                step="0.01"
                                placeholder="0"
                                {...field}
                                onChange={(e) => {
                                  field.onChange(e);
                                }}
                                className="transition-all focus:ring-2 focus:ring-primary/20 border-border/60 hover:border-border"
                              />
                            )}
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="md:col-span-1 flex items-center justify-end">
                      <div className="text-right">
                        <span className="md:hidden text-xs text-muted-foreground font-medium mb-1 block">Amount:</span>
                        <span className="font-semibold text-base text-foreground">
                          ₹{(computedItems[index]?.amount || 0).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="md:col-span-1 flex items-center justify-end gap-2">
                      {fields.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                          onClick={() => remove(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                      <div className="flex flex-col gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => addClaimAfter(index)}
                          className="text-xs h-7 shadow-sm hover:shadow-md hover:bg-accent/50 transition-all"
                        >
                          Add Claim
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => addVatavAfter(index)}
                          className="text-xs h-7 shadow-sm hover:shadow-md hover:bg-accent/50 transition-all"
                        >
                          Add Vatav
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* GST and Totals */}
          <Card className="border-0 shadow-md hover:shadow-lg transition-shadow duration-200">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl">GST & Totals</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="cgstPercent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">CGST %</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            {...field}
                            className="transition-all focus:ring-2 focus:ring-primary/20"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="sgstPercent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">SGST %</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            {...field}
                            className="transition-all focus:ring-2 focus:ring-primary/20"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="bg-gradient-to-br from-muted/60 to-muted/30 rounded-xl p-6 space-y-3.5 border border-border/50 shadow-inner">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground font-medium">Subtotal</span>
                    <span className="font-semibold text-foreground">₹{subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground font-medium">CGST @ {watchCgst}%</span>
                    <span className="font-semibold text-foreground">₹{cgstAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground font-medium">SGST @ {watchSgst}%</span>
                    <span className="font-semibold text-foreground">₹{sgstAmount.toFixed(2)}</span>
                  </div>
                  <div className="border-t-2 border-border/60 pt-4 mt-2 flex justify-between items-center">
                    <span className="font-bold text-base text-foreground">Total After GST</span>
                    <span className="font-bold text-xl text-primary">₹{totalAfterGst.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate("/bills")}
              className="min-w-[100px] shadow-sm hover:shadow-md transition-all"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="min-w-[140px] shadow-md hover:shadow-lg transition-all bg-primary hover:bg-primary/90"
            >
              {isEditing ? "Update Bill" : "Create Bill"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}