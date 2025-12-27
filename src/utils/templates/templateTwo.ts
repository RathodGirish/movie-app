// utils/templates/templateTwo.ts
import { BankDetails, Bill, Client, CompanyInfo } from "@/types";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const templateTwoRenderBill = (
  doc: jsPDF,
  bill: Bill,
  client: Client,
  bank: BankDetails,
  company: CompanyInfo,
  isFirstPage: boolean,
  numberToWords: (num: number) => string,
) => {
  if (!isFirstPage) {
    doc.addPage();
  }

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const primaryBlue = [41, 128, 185]; // #2980b9
  const lightBlue = [52, 152, 219]; // #3498db
  const darkGray = [52, 73, 94]; // #34495e

  // Blue gradient header background (simulated with rectangles)
  doc.setFillColor(52, 152, 219);
  doc.rect(0, 0, pageWidth, 45, 'F');
  
  doc.setFillColor(41, 128, 185);
  doc.rect(0, 30, pageWidth, 15, 'F');

  // Company Name in header
  let yPos = 20;
  doc.setFontSize(32);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.text(company.name.toUpperCase(), pageWidth / 2, yPos, { align: "center" });

  // TAX INVOICE and Phone in header
  yPos += 12;
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text("TAX INVOICE", margin, yPos);
  doc.text(`Phone: ${company.phone}`, pageWidth - margin, yPos, { align: "right" });

  // Reset text color
  doc.setTextColor(0, 0, 0);
  yPos = 50;

  // Company Address section
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...darkGray);
  const addressLines = doc.splitTextToSize(company.address, pageWidth - 2 * margin);
  doc.text(addressLines, pageWidth / 2, yPos, { align: "center" });
  yPos += addressLines.length * 4 + 5;

  // Horizontal divider
  doc.setDrawColor(...primaryBlue);
  doc.setLineWidth(0.5);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 10;

  // Two-column layout for customer and bill details
  const colWidth = (pageWidth - 2 * margin) / 2;
  const col1X = margin;
  const col2X = margin + colWidth + 10;

  // Left Column - Customer Details
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setFillColor(...lightBlue);
  doc.setTextColor(255, 255, 255);
  doc.rect(col1X, yPos, colWidth - 5, 7, 'F');
  doc.text("BILL TO", col1X + 2, yPos + 5);

  yPos += 10;
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(client.name, col1X, yPos);

  yPos += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(client.address, col1X, yPos);

  yPos += 5;
  doc.text(`GST: ${client.gstNo}`, col1X, yPos);

  yPos += 5;
  doc.text(`PAN: ${client.panNo}`, col1X, yPos);

  yPos += 5;
  doc.text(`State Code: ${client.stateCode}`, col1X, yPos);

  // Right Column - Bill Details
  let rightYPos = 50 + addressLines.length * 4 + 15;
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setFillColor(...lightBlue);
  doc.setTextColor(255, 255, 255);
  doc.rect(col2X, rightYPos, colWidth - 5, 7, 'F');
  doc.text("INVOICE DETAILS", col2X + 2, rightYPos + 5);

  rightYPos += 10;
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");

  const billDetails = [
    { label: "Invoice No:", value: bill.billNo },
    { label: "Date:", value: new Date(bill.date).toLocaleDateString('en-IN') },
    { label: "GST No:", value: company.gstNo },
    { label: "PAN No:", value: company.panNo },
    { label: "State Code:", value: company.stateCode }
  ];

  billDetails.forEach(detail => {
    doc.setFont("helvetica", "bold");
    doc.text(detail.label, col2X, rightYPos);
    doc.setFont("helvetica", "normal");
    doc.text(detail.value, col2X + 25, rightYPos);
    rightYPos += 5;
  });

  yPos = Math.max(yPos, rightYPos) + 10;

  // Items Table
  const tableData = bill.items.map((item, index) => [
    (index + 1).toString(),
    item.description,
    item.hsnNo || "-",
    item.qty.toString(),
    item.rate.toFixed(2),
    item.amount.toFixed(2),
  ]);

  while (tableData.length < 10) {
    tableData.push(["", "", "", "", "", ""]);
  }

  autoTable(doc, {
    startY: yPos,
    margin: { left: margin, right: margin },
    head: [["#", "Description", "HSN", "Qty", "Rate", "Amount"]],
    body: tableData,
    theme: "grid",
    styles: {
      fontSize: 9,
      cellPadding: 4,
      lineColor: [200, 200, 200],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: primaryBlue,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
    },
    columnStyles: {
      0: { cellWidth: 12, halign: "center" },
      1: { cellWidth: 75, halign: "left" },
      2: { cellWidth: 20, halign: "center" },
      3: { cellWidth: 15, halign: "center" },
      4: { cellWidth: 25, halign: "right" },
      5: { cellWidth: 30, halign: "right" },
    },
    alternateRowStyles: {
      fillColor: [245, 247, 250],
    },
  });

  const finalY = (doc as any).lastAutoTable.finalY;
  yPos = finalY + 10;

  // Summary section with blue accent
  const summaryX = pageWidth - margin - 70;
  const summaryItems = [
    { label: "Subtotal:", value: bill.subtotal.toFixed(2) },
    { label: `CGST (${bill.cgstPercent}%):`, value: bill.cgstAmount.toFixed(2) },
    { label: `SGST (${bill.sgstPercent}%):`, value: bill.sgstAmount.toFixed(2) },
  ];

  doc.setFontSize(9);
  summaryItems.forEach(item => {
    doc.setFont("helvetica", "normal");
    doc.text(item.label, summaryX, yPos);
    doc.text(item.value, pageWidth - margin, yPos, { align: "right" });
    yPos += 5;
  });

  // Total with blue background
  doc.setFillColor(...primaryBlue);
  doc.rect(summaryX - 5, yPos - 2, 75, 8, 'F');
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.text("TOTAL:", summaryX, yPos + 4);
  doc.text(bill.totalAfterGst.toFixed(2), pageWidth - margin, yPos + 4, { align: "right" });

  yPos += 15;
  doc.setTextColor(0, 0, 0);

  // Amount in words
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  const amountWords = numberToWords(bill.totalAfterGst);
  doc.text("Amount in Words:", margin, yPos);
  yPos += 5;
  doc.setFont("helvetica", "normal");
  const wordsLines = doc.splitTextToSize(amountWords, pageWidth - 2 * margin);
  doc.text(wordsLines, margin, yPos);
  yPos += wordsLines.length * 4 + 10;

  // Bank details section
  doc.setDrawColor(...primaryBlue);
  doc.setLineWidth(0.5);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 8;

  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Bank Details", margin, yPos);
  yPos += 6;

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(`Bank: ${bank.bankName}`, margin, yPos);
  yPos += 5;
  doc.text(`A/c No: ${bank.accountNo}`, margin, yPos);
  yPos += 5;
  doc.text(`IFSC: ${bank.ifscCode}`, margin, yPos);

  // Authorized signature
  const sigY = pageHeight - 30;
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("Authorized Signatory", pageWidth - margin - 40, sigY);
  doc.text(`For ${company.name}`, pageWidth - margin - 40, sigY + 5);

  // Footer border
  doc.setDrawColor(...primaryBlue);
  doc.setLineWidth(2);
  doc.line(margin, pageHeight - margin, pageWidth - margin, pageHeight - margin);
};