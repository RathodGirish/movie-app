import { Bill, Client, BankDetails, CompanyInfo, BillItem, Item, Unit } from "@/types";
import { supabase } from "./supabase";

type FetchOpts = { forceRefresh?: boolean };
type BillsOpts = FetchOpts & { includeItems?: boolean; limit?: number; offset?: number };

// Cache is keyed by user to prevent cross-user leakage
let cacheUserId: string | null = null;
let clientsCache: Client[] | null = null;
let banksCache: BankDetails[] | null = null;
let itemsCache: Item[] | null = null;
let billsCache: Bill[] | null = null;
let billsLiteCache: Bill[] | null = null;
let companyCache: CompanyInfo | null = null;

// Clear cache when user changes
const ensureCacheUser = async () => {
  const { data } = await supabase.auth.getUser();
  const uid = data.user?.id ?? null;
  if (uid !== cacheUserId) {
    cacheUserId = uid;
    clientsCache = null;
    banksCache = null;
    itemsCache = null;
    billsCache = null;
    billsLiteCache = null;
    companyCache = null;
  }
};

// Helper function to transform database row to Client
const transformClient = (row: any): Client => ({
  id: row.id,
  name: row.name,
  address: row.address,
  gstNo: row.gst_no,
  panNo: row.pan_no,
  stateCode: row.state_code,
  phone: row.phone,
  email: row.email,
  createdAt: row.created_at,
});

// Helper function to transform Client to database row
const transformClientToDb = (client: Client) => ({
  id: client.id,
  name: client.name,
  address: client.address,
  gst_no: client.gstNo,
  pan_no: client.panNo,
  state_code: client.stateCode,
  phone: client.phone,
  email: client.email,
  created_at: client.createdAt,
});

// Helper function to transform database row to BankDetails
const transformBankDetails = (row: any): BankDetails => ({
  id: row.id,
  bankName: row.bank_name,
  accountNo: row.account_no,
  ifscCode: row.ifsc_code,
  branchName: row.branch_name,
  createdAt: row.created_at,
});

// Helper function to transform BankDetails to database row
const transformBankDetailsToDb = (bank: BankDetails) => ({
  id: bank.id,
  bank_name: bank.bankName,
  account_no: bank.accountNo,
  ifsc_code: bank.ifscCode,
  branch_name: bank.branchName,
  created_at: bank.createdAt,
});

// Helper function to transform database row to Bill
const transformBill = (row: any): Bill => ({
  id: row.id,
  billNo: row.bill_no,
  date: row.date,
  clientId: row.client_id,
  bankId: row.bank_id,
  items: (row.items as BillItem[] | null | undefined || []).map((item) => ({
    ...item,
    unit: item.unit || Unit.ITEM,
    type: item.type || "ITEM",
    sign: item.sign,
    vatavPercent: item.vatavPercent,
  })),
  subtotal: parseFloat(row.subtotal),
  cgstPercent: parseFloat(row.cgst_percent),
  sgstPercent: parseFloat(row.sgst_percent),
  cgstAmount: parseFloat(row.cgst_amount),
  sgstAmount: parseFloat(row.sgst_amount),
  totalAfterGst: parseFloat(row.total_after_gst),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

// Helper function to transform Bill to database row
const transformBillToDb = (bill: Bill) => ({
  id: bill.id,
  bill_no: bill.billNo,
  date: bill.date,
  client_id: bill.clientId,
  bank_id: bill.bankId,
  items: bill.items,
  subtotal: bill.subtotal,
  cgst_percent: bill.cgstPercent,
  sgst_percent: bill.sgstPercent,
  cgst_amount: bill.cgstAmount,
  sgst_amount: bill.sgstAmount,
  total_after_gst: bill.totalAfterGst,
  created_at: bill.createdAt,
  updated_at: bill.updatedAt,
});

// Company Info
export const getCompanyInfo = async (opts?: FetchOpts): Promise<CompanyInfo | null> => {
  await ensureCacheUser();
  if (companyCache && !opts?.forceRefresh) return companyCache;

  const { data, error } = await supabase
    .from("company_info")
    .select("*")
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  companyCache = {
    name: data.name,
    address: data.address,
    phone: data.phone,
    gstNo: data.gst_no,
    panNo: data.pan_no,
    stateCode: data.state_code,
  };

  return companyCache;
};

export const saveCompanyInfo = async (info: CompanyInfo): Promise<void> => {
  await ensureCacheUser();
  const companyData = {
    name: info.name,
    address: info.address,
    phone: info.phone,
    gst_no: info.gstNo,
    pan_no: info.panNo,
    state_code: info.stateCode,
    updated_at: new Date().toISOString(),
  };

  // 1:1 per user enforced by unique(user_id). user_id defaults to auth.uid().
  const { error } = await supabase
    .from("company_info")
    .upsert(companyData, { onConflict: "user_id" });
  if (error) throw error;

  companyCache = null;
};

// Bills
export const getBills = async (opts?: BillsOpts): Promise<Bill[]> => {
  await ensureCacheUser();
  const includeItems = opts?.includeItems ?? true;
  const limit = opts?.limit;
  const offset = opts?.offset ?? 0;

  const cacheLiteKey = !includeItems && limit === undefined && offset === 0;

  if (!includeItems && billsLiteCache && !opts?.forceRefresh && cacheLiteKey) return billsLiteCache;
  if (includeItems && billsCache && !opts?.forceRefresh && limit === undefined && offset === 0) return billsCache;

  const columns = includeItems
    ? "*"
    : "id,bill_no,date,client_id,bank_id,subtotal,cgst_percent,sgst_percent,cgst_amount,sgst_amount,total_after_gst,created_at,updated_at";

  let query = supabase
    .from("bills")
    .select(columns)
    .order("created_at", { ascending: false });

  if (limit !== undefined) {
    query = query.range(offset, offset + limit - 1);
  }

  const { data, error } = await query;

  if (error) {
    // If table doesn't exist, throw a specific error that can be caught
    if (error.code === "PGRST205" || error.code === "42P01") {
      const tableError = new Error("TABLE_NOT_FOUND");
      (tableError as any).code = error.code;
      throw tableError;
    }
    console.error("Error fetching bills:", error);
    return [];
  }

  const transformed = data ? data.map(transformBill) : [];

  if (!includeItems && cacheLiteKey) billsLiteCache = transformed;
  if (includeItems && limit === undefined && offset === 0) billsCache = transformed;

  return transformed;
};

export const getBill = async (id: string): Promise<Bill | null> => {
  await ensureCacheUser();
  const { data, error } = await supabase
    .from("bills")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    console.error("Error fetching bill:", error);
    return null;
  }

  return transformBill(data);
};

export const saveBill = async (bill: Bill): Promise<void> => {
  await ensureCacheUser();
  const billData = transformBillToDb({
    ...bill,
    updatedAt: new Date().toISOString(),
  });

  const { data: existing } = await supabase
    .from("bills")
    .select("id")
    .eq("id", bill.id)
    .single();

  if (existing) {
    // Update existing
    const { error } = await supabase
      .from("bills")
      .update(billData)
      .eq("id", bill.id);
    
    if (error) throw error;
  } else {
    // Insert new
    const { error } = await supabase
      .from("bills")
      .insert(billData);
    
    if (error) throw error;
  }

  billsCache = null;
  billsLiteCache = null;
};

export const deleteBill = async (id: string): Promise<void> => {
  await ensureCacheUser();
  const { error } = await supabase
    .from("bills")
    .delete()
    .eq("id", id);

  if (error) throw error;

  billsCache = null;
  billsLiteCache = null;
};

export const getNextBillNo = async (): Promise<string> => {
  // Get current counter
  const { data: counterData, error: fetchError } = await supabase
    .from("bill_counter")
    .select("counter, id")
    .limit(1)
    .single();

  if (fetchError && fetchError.code !== 'PGRST116') {
    console.error("Error fetching bill counter:", fetchError);
    return "1";
  }

  const currentCounter = counterData?.counter ?? 0;
  const nextNo = currentCounter + 1;

  if (counterData?.id) {
    // Update existing counter
    const { error } = await supabase
      .from("bill_counter")
      .update({ counter: nextNo, updated_at: new Date().toISOString() })
      .eq("id", counterData.id);
    
    if (error) {
      console.error("Error updating bill counter:", error);
      return nextNo.toString();
    }
  } else {
    // Insert new counter
    const { error } = await supabase
      .from("bill_counter")
      .insert({ counter: nextNo });
    
    if (error) {
      console.error("Error inserting bill counter:", error);
      return nextNo.toString();
    }
  }

  return nextNo.toString();
};

// Clients
export const getClients = async (opts?: FetchOpts): Promise<Client[]> => {
  await ensureCacheUser();
  if (clientsCache && !opts?.forceRefresh) return clientsCache;

  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    // If table doesn't exist, throw a specific error that can be caught
    if (error.code === "PGRST205" || error.code === "42P01") {
      const tableError = new Error("TABLE_NOT_FOUND");
      (tableError as any).code = error.code;
      throw tableError;
    }
    console.error("Error fetching clients:", error);
    return [];
  }

  clientsCache = data ? data.map(transformClient) : [];
  return clientsCache;
};

export const getClient = async (id: string): Promise<Client | null> => {
  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    console.error("Error fetching client:", error);
    return null;
  }

  return transformClient(data);
};

export const saveClient = async (client: Client): Promise<void> => {
  await ensureCacheUser();
  const clientData = transformClientToDb(client);

  const { data: existing } = await supabase
    .from("clients")
    .select("id")
    .eq("id", client.id)
    .single();

  if (existing) {
    // Update existing
    const { error } = await supabase
      .from("clients")
      .update(clientData)
      .eq("id", client.id);
    
    if (error) throw error;
  } else {
    // Insert new
    const { error } = await supabase
      .from("clients")
      .insert(clientData);
    
    if (error) throw error;
  }

  clientsCache = null;
};

export const deleteClient = async (id: string): Promise<void> => {
  await ensureCacheUser();
  const { error } = await supabase
    .from("clients")
    .delete()
    .eq("id", id);

  if (error) throw error;

  clientsCache = null;
};

// Bank Details
export const getBankDetails = async (opts?: FetchOpts): Promise<BankDetails[]> => {
  await ensureCacheUser();
  if (banksCache && !opts?.forceRefresh) return banksCache;

  const { data, error } = await supabase
    .from("bank_details")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    // If table doesn't exist, throw a specific error that can be caught
    if (error.code === "PGRST205" || error.code === "42P01") {
      const tableError = new Error("TABLE_NOT_FOUND");
      (tableError as any).code = error.code;
      throw tableError;
    }
    console.error("Error fetching bank details:", error);
    return [];
  }

  banksCache = data ? data.map(transformBankDetails) : [];
  return banksCache;
};

export const getBankDetail = async (id: string): Promise<BankDetails | null> => {
  const { data, error } = await supabase
    .from("bank_details")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    console.error("Error fetching bank detail:", error);
    return null;
  }

  return transformBankDetails(data);
};

export const saveBankDetails = async (bank: BankDetails): Promise<void> => {
  await ensureCacheUser();
  const bankData = transformBankDetailsToDb(bank);

  const { data: existing } = await supabase
    .from("bank_details")
    .select("id")
    .eq("id", bank.id)
    .single();

  if (existing) {
    // Update existing
    const { error } = await supabase
      .from("bank_details")
      .update(bankData)
      .eq("id", bank.id);
    
    if (error) throw error;
  } else {
    // Insert new
    const { error } = await supabase
      .from("bank_details")
      .insert(bankData);
    
    if (error) throw error;
  }

  banksCache = null;
};

export const deleteBankDetails = async (id: string): Promise<void> => {
  await ensureCacheUser();
  const { error } = await supabase
    .from("bank_details")
    .delete()
    .eq("id", id);

  if (error) throw error;

  banksCache = null;
};

// Items
const transformItem = (row: any): Item => ({
  id: row.id,
  description: row.description,
  hsnNo: row.hsn_no,
  rate: parseFloat(row.rate),
  unit: (row.unit as Unit) || Unit.ITEM,
  createdAt: row.created_at,
});

const transformItemToDb = (item: Item) => ({
  id: item.id,
  description: item.description,
  hsn_no: item.hsnNo,
  rate: item.rate,
  unit: item.unit,
  created_at: item.createdAt,
});

export const getItems = async (opts?: FetchOpts): Promise<Item[]> => {
  await ensureCacheUser();
  if (itemsCache && !opts?.forceRefresh) return itemsCache;

  const { data, error } = await supabase
    .from("items")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") {
      const tableError = new Error("TABLE_NOT_FOUND");
      (tableError as any).code = error.code;
      throw tableError;
    }
    console.error("Error fetching items:", error);
    return [];
  }

  itemsCache = data ? data.map(transformItem) : [];
  return itemsCache;
};

export const getItem = async (id: string): Promise<Item | null> => {
  const { data, error } = await supabase
    .from("items")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    console.error("Error fetching item:", error);
    return null;
  }

  return transformItem(data);
};

export const saveItem = async (item: Item): Promise<void> => {
  await ensureCacheUser();
  const itemData = transformItemToDb(item);

  const { data: existing } = await supabase
    .from("items")
    .select("id")
    .eq("id", item.id)
    .single();

  if (existing) {
    const { error } = await supabase
      .from("items")
      .update(itemData)
      .eq("id", item.id);
    
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("items")
      .insert(itemData);
    
    if (error) throw error;
  }

  itemsCache = null;
};

export const deleteItem = async (id: string): Promise<void> => {
  await ensureCacheUser();
  const { error } = await supabase
    .from("items")
    .delete()
    .eq("id", id);

  if (error) throw error;

  itemsCache = null;
};

// Save items from bill (auto-save new items)
export const saveItemsFromBill = async (billItems: BillItem[]): Promise<void> => {
  const existingItems = await getItems({ forceRefresh: true });
  const existingDescriptions = new Set(existingItems.map(i => i.description.toLowerCase()));

  const newItems: Item[] = billItems
    .filter(bi => bi.type === "ITEM")
    .filter(bi => bi.description && !existingDescriptions.has(bi.description.toLowerCase()))
    .map(bi => ({
      id: crypto.randomUUID(),
      description: bi.description,
      hsnNo: bi.hsnNo,
      rate: bi.rate,
      unit: bi.unit || Unit.ITEM,
      createdAt: new Date().toISOString(),
    }));

  for (const item of newItems) {
    await saveItem(item);
  }
};

// Update username for current user (uses RPC to bypass RLS)
export const updateUsername = async (username: string): Promise<void> => {
  const { error } = await supabase.rpc("update_own_username", {
    p_username: username,
  });

  if (error) throw error;
};

// ==========================================
// Admin functions - for elevated users only
// ==========================================

export interface UserWithProfile {
  id: string;
  email: string;
  username: string | null;
  role: string;
}

// Get list of regular users (for admin user selection)
export const getUsers = async (): Promise<UserWithProfile[]> => {
  const { data, error } = await supabase
    .from("user_profiles")
    .select("user_id, username, role")
    .eq("role", "user")
    .order("username");

  if (error) {
    console.error("Error fetching users:", error);
    return [];
  }

  return (data || []).map((row) => ({
    id: row.user_id,
    email: "", // Will be populated if needed
    username: row.username,
    role: row.role,
  }));
};

// Get clients for a specific user (admin use)
export const getClientsByUserId = async (userId: string): Promise<Client[]> => {
  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching clients by user:", error);
    return [];
  }

  return data ? data.map(transformClient) : [];
};

// Get bank details for a specific user (admin use)
export const getBankDetailsByUserId = async (userId: string): Promise<BankDetails[]> => {
  const { data, error } = await supabase
    .from("bank_details")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching bank details by user:", error);
    return [];
  }

  return data ? data.map(transformBankDetails) : [];
};

// Get items for a specific user (admin use)
export const getItemsByUserId = async (userId: string): Promise<Item[]> => {
  const { data, error } = await supabase
    .from("items")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching items by user:", error);
    return [];
  }

  return data ? data.map(transformItem) : [];
};

// Get company info for a specific user (admin use)
export const getCompanyInfoByUserId = async (userId: string): Promise<CompanyInfo | null> => {
  const { data, error } = await supabase
    .from("company_info")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    name: data.name,
    address: data.address,
    phone: data.phone,
    gstNo: data.gst_no,
    panNo: data.pan_no,
    stateCode: data.state_code,
  };
};

// Save client for a specific user (admin use)
export const saveClientForUser = async (client: Client, userId: string): Promise<void> => {
  const clientData = {
    ...transformClientToDb(client),
    user_id: userId,
  };

  const { data: existing } = await supabase
    .from("clients")
    .select("id")
    .eq("id", client.id)
    .single();

  if (existing) {
    const { error } = await supabase
      .from("clients")
      .update(clientData)
      .eq("id", client.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("clients")
      .insert(clientData);
    if (error) throw error;
  }
};

// Save bank details for a specific user (admin use)
export const saveBankDetailsForUser = async (bank: BankDetails, userId: string): Promise<void> => {
  const bankData = {
    ...transformBankDetailsToDb(bank),
    user_id: userId,
  };

  const { data: existing } = await supabase
    .from("bank_details")
    .select("id")
    .eq("id", bank.id)
    .single();

  if (existing) {
    const { error } = await supabase
      .from("bank_details")
      .update(bankData)
      .eq("id", bank.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("bank_details")
      .insert(bankData);
    if (error) throw error;
  }
};

// Save item for a specific user (admin use)
export const saveItemForUser = async (item: Item, userId: string): Promise<void> => {
  const itemData = {
    ...transformItemToDb(item),
    user_id: userId,
  };

  const { data: existing } = await supabase
    .from("items")
    .select("id")
    .eq("id", item.id)
    .single();

  if (existing) {
    const { error } = await supabase
      .from("items")
      .update(itemData)
      .eq("id", item.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("items")
      .insert(itemData);
    if (error) throw error;
  }
};

// Save bill for a specific user (admin use)
export const saveBillForUser = async (bill: Bill, userId: string): Promise<void> => {
  const billData = {
    ...transformBillToDb({
      ...bill,
      updatedAt: new Date().toISOString(),
    }),
    user_id: userId,
  };

  const { data: existing } = await supabase
    .from("bills")
    .select("id")
    .eq("id", bill.id)
    .single();

  if (existing) {
    const { error } = await supabase
      .from("bills")
      .update(billData)
      .eq("id", bill.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("bills")
      .insert(billData);
    if (error) throw error;
  }
};

// Get next bill number for a specific user (admin use)
export const getNextBillNoForUser = async (userId: string): Promise<string> => {
  const { data: counterData, error: fetchError } = await supabase
    .from("bill_counter")
    .select("id, counter")
    .eq("user_id", userId)
    .limit(1)
    .single();

  if (fetchError && fetchError.code !== 'PGRST116') {
    console.error("Error fetching bill counter:", fetchError);
    return "1";
  }

  const currentCounter = counterData?.counter ?? 0;
  const nextNo = currentCounter + 1;

  if (counterData?.id) {
    const { error } = await supabase
      .from("bill_counter")
      .update({ counter: nextNo, updated_at: new Date().toISOString() })
      .eq("id", counterData.id);
    
    if (error) {
      console.error("Error updating bill counter:", error);
    }
  } else {
    const { error } = await supabase
      .from("bill_counter")
      .insert({ user_id: userId, counter: nextNo });
    
    if (error) {
      console.error("Error inserting bill counter:", error);
    }
  }

  return nextNo.toString();
};
