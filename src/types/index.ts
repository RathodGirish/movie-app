export interface Client {
  id: string;
  name: string;
  address: string;
  gstNo: string;
  panNo: string;
  stateCode: string;
  phone?: string;
  email?: string;
  createdAt: string;
}

export interface BankDetails {
  id: string;
  bankName: string;
  accountNo: string;
  ifscCode: string;
  branchName?: string;
  createdAt: string;
}

export enum Unit {
  KG = 'KG',
  PCS = 'PCS',
  LTR = 'LTR',
  ML = 'ML',
  GM = 'GM',
  ITEM = 'ITEM',
}

export interface Item {
  id: string;
  description: string;
  hsnNo?: string;
  rate: number;
  unit: Unit
  createdAt: string;
}

export interface BillItem {
  id: string;
  description: string;
  hsnNo?: string;
  qty: number;
  rate: number;
  amount: number;
  unit: Unit;
  type: "ITEM" | "CLAIM" | "VATAV";
  sign?: "ADD" | "LESS"; // for CLAIM
  vatavPercent?: number; // for VATAV
}

export interface Bill {
  id: string;
  billNo: string;
  date: string;
  clientId: string;
  bankId: string;
  items: BillItem[];
  subtotal: number;
  cgstPercent: number;
  sgstPercent: number;
  cgstAmount: number;
  sgstAmount: number;
  totalAfterGst: number;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyInfo {
  name: string;
  address: string;
  phone: string;
  gstNo: string;
  panNo: string;
  stateCode: string;
}
