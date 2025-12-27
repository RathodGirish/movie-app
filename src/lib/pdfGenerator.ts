import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Bill, Client, BankDetails, CompanyInfo } from "@/types";
import { templateOneRenderBill } from "@/utils/templates/templateOne";
import { templateTwoRenderBill } from "@/utils/templates/templateTwo";
import { templateThreeRenderBill } from "@/utils/templates/templateThree";
import { Console } from "console";

const numberToWords = (num: number): string => {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const convertLessThanThousand = (n: number): string => {
    if (n === 0) return '';
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
    return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + convertLessThanThousand(n % 100) : '');
  };

  if (num === 0) return 'Zero Rupees Only';

  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);

  let result = '';

  if (rupees >= 10000000) {
    result += convertLessThanThousand(Math.floor(rupees / 10000000)) + ' Crore ';
    num = rupees % 10000000;
  }
  if (rupees >= 100000) {
    result += convertLessThanThousand(Math.floor((rupees % 10000000) / 100000)) + ' Lakh ';
  }
  if (rupees >= 1000) {
    result += convertLessThanThousand(Math.floor((rupees % 100000) / 1000)) + ' Thousand ';
  }
  if (rupees >= 100) {
    result += convertLessThanThousand(Math.floor((rupees % 1000) / 100)) + ' Hundred ';
  }
  if (rupees % 100) {
    result += convertLessThanThousand(rupees % 100);
  }

  result = result.trim() + ' Rupees';

  if (paise > 0) {
    result += ' and ' + convertLessThanThousand(paise) + ' Paise';
  }

  return result + ' Only';
};

const renderBill = (doc: jsPDF, bill: Bill, client: Client, bank: BankDetails, company: CompanyInfo, isFirstPage: boolean, templateId: string) => {
  switch (templateId) {
    case "template-one":
      console.log("template-one////////////////");
      return templateOneRenderBill(doc, bill, client, bank, company, isFirstPage, numberToWords);
    case "template-two":
      console.log("template-two///////////////");
      return templateTwoRenderBill(doc, bill, client, bank, company, isFirstPage, numberToWords);
    case "template-three":
      console.log("template-three///////////////");
      return templateThreeRenderBill(doc, bill, client, bank, company, isFirstPage, numberToWords);
    default:
      return templateOneRenderBill(doc, bill, client, bank, company, isFirstPage, numberToWords);
  }
};

export const generateBillPDF = (
  bill: Bill,
  client: Client,
  bank: BankDetails,
  company: CompanyInfo,
  templateId: string
): void => {
  const doc = new jsPDF();
  renderBill(doc, bill, client, bank, company, true, templateId);
  doc.save(`Invoice_${bill.billNo}_${client.name}.pdf`);
};

export const generateBillsPDFBundle = (
  bills: Bill[],
  clients: Client[],
  banks: BankDetails[],
  company: CompanyInfo
) => {
  if (!bills.length) return;
  const doc = new jsPDF();
  const clientMap = new Map(clients.map((c) => [c.id, c]));
  const bankMap = new Map(banks.map((b) => [b.id, b]));

  bills.forEach((bill, idx) => {
    const client = clientMap.get(bill.clientId);
    const bank = bankMap.get(bill.bankId);
    if (client && bank) {
      renderBill(doc, bill, client, bank, company, idx === 0);
    }
  });

  const stamp = new Date().toISOString().split("T")[0];
  doc.save(`Invoices_bundle_${stamp}.pdf`);
};