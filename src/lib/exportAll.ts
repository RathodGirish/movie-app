import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  getBills,
  getClients,
  getBankDetails,
  getItems,
} from "@/lib/storage";
import { Bill, BankDetails, Client, Item } from "@/types";

type ModuleKey = "bills" | "clients" | "bank" | "items";
type FormatKey = "pdf" | "excel";

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

const toCsv = (rows: (string | number | null | undefined)[][]) => {
  const escapeCell = (val: string | number | null | undefined) => {
    const str = val === null || val === undefined ? "" : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  return rows.map((row) => row.map(escapeCell).join(",")).join("\n");
};

const buildBillsTable = async () => {
  const [bills, clients, banks] = await Promise.all([
    getBills(),
    getClients(),
    getBankDetails(),
  ]);
  const clientMap = new Map(clients.map((c) => [c.id, c.name]));
  const bankMap = new Map(banks.map((b) => [b.id, b.bankName]));
  const head = ["Bill No", "Date", "Client", "Bank", "Items", "CGST%", "SGST%", "Total"];
  const body = bills.map((bill: Bill) => [
    bill.billNo,
    bill.date,
    clientMap.get(bill.clientId) || bill.clientId,
    bankMap.get(bill.bankId) || bill.bankId,
    bill.items.length,
    bill.cgstPercent,
    bill.sgstPercent,
    bill.totalAfterGst.toFixed(2),
  ]);
  return { head, body };
};

const buildClientsTable = async () => {
  const clients = await getClients();
  const head = ["Name", "Address", "GST No", "PAN No", "State Code", "Phone", "Email"];
  const body = clients.map((c: Client) => [
    c.name,
    c.address,
    c.gstNo,
    c.panNo,
    c.stateCode,
    c.phone || "",
    c.email || "",
  ]);
  return { head, body };
};

const buildBanksTable = async () => {
  const banks = await getBankDetails();
  const head = ["Bank Name", "Account No", "IFSC Code", "Branch"];
  const body = banks.map((b: BankDetails) => [
    b.bankName,
    b.accountNo,
    b.ifscCode,
    b.branchName || "",
  ]);
  return { head, body };
};

const buildItemsTable = async () => {
  const items = await getItems();
  const head = ["Description", "HSN No", "Rate", "Unit"];
  const body = items.map((i: Item) => [
    i.description,
    i.hsnNo || "",
    i.rate.toFixed(2),
    i.unit,
  ]);
  return { head, body };
};

const moduleBuilders: Record<ModuleKey, () => Promise<{ head: string[]; body: (string | number)[][] }>> = {
  bills: buildBillsTable,
  clients: buildClientsTable,
  bank: buildBanksTable,
  items: buildItemsTable,
};

export const exportData = async (moduleKey: ModuleKey, format: FormatKey) => {
  const builder = moduleBuilders[moduleKey];
  const { head, body } = await builder();
  const timestamp = new Date().toISOString().split("T")[0];

  if (format === "excel") {
    const csv = toCsv([head, ...body]);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    downloadBlob(blob, `${moduleKey}_export_${timestamp}.csv`);
    return;
  }

  const doc = new jsPDF();
  autoTable(doc, {
    head: [head],
    body,
    styles: { fontSize: 9, cellPadding: 3 },
    margin: { top: 20, left: 10, right: 10 },
  });
  doc.save(`${moduleKey}_export_${timestamp}.pdf`);
};

