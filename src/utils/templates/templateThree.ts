// utils/templates/templateThree.ts
import { BankDetails, Bill, Client, CompanyInfo } from "@/types";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const templateThreeRenderBill = (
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
  const margin = 20;
  const deepRed = [178, 34, 34]; // #B22222
  const lightRed = [220, 20, 60]; // #DC143C
  const paleRed = [255, 240, 245]; // Very light red for accents

  let yPos = margin + 5;

  // Minimalist red accent bar at top
  doc.setFillColor(...lightRed);
  doc.rect(0, 0, pageWidth, 3, 'F');

  // Company name - large and bold with red
  doc.setFontSize(28);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...deepRed);
  const companyNameLines = doc.splitTextToSize(company.name.toUpperCase(), pageWidth - 2 * margin);
  doc.text(companyNameLines, margin, yPos);
  yPos += companyNameLines.length * 10 + 2;

  // Thin red divider line
  doc.setDrawColor(...lightRed);
  doc.setLineWidth(0.3);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 8;

  // INVOICE label with red background
  doc.setFillColor(...deepRed);
  doc.rect(margin, yPos - 5, 35, 8, 'F');
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.text("INVOICE", margin + 2, yPos);

  // Invoice number and date on same line
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`#${bill.billNo}`, margin + 40, yPos);
  doc.text(`Date: ${new Date(bill.date).toLocaleDateString('en-IN')}`, pageWidth - margin, yPos, { align: "right" });
  
  yPos += 10;

  // Company details in small, minimal style
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  const companyAddressLines = doc.splitTextToSize(company.address, pageWidth - 2 * margin);
  doc.text(companyAddressLines, margin, yPos);
  yPos += companyAddressLines.length * 3.5 + 2;
  
  doc.text(`GST: ${company.gstNo}  |  PAN: ${company.panNo}  |  Phone: ${company.phone}  |  State: ${company.stateCode}`, margin, yPos);
  yPos += 10;

  // Red divider
  doc.setDrawColor(...lightRed);
  doc.setLineWidth(0.3);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 10;

  // Client section with minimal red accent
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...deepRed);
  doc.text("BILLED TO", margin, yPos);
  yPos += 5;

  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  doc.text(client.name, margin, yPos);
  yPos += 6;

  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(80, 80, 80);
  const clientAddressLines = doc.splitTextToSize(client.address, pageWidth / 2 - margin - 10);
  doc.text(clientAddressLines, margin, yPos);
  yPos += clientAddressLines.length * 3.5 + 3;

  doc.text(`GST: ${client.gstNo}  |  PAN: ${client.panNo}  |  State: ${client.stateCode}`, margin, yPos);
  yPos += 12;

  // Items table with minimal red accents
  const tableData = bill.items.map((item, index) => [
    (index + 1).toString(),
    item.description,
    item.hsnNo || "-",
    item.qty.toString(),
    `₹${item.rate.toFixed(2)}`,
    `₹${item.amount.toFixed(2)}`,
  ]);

  while (tableData.length < 10) {
    tableData.push(["", "", "", "", "", ""]);
  }

  autoTable(doc, {
    startY: yPos,
    margin: { left: margin, right: margin },
    head: [["#", "DESCRIPTION", "HSN", "QTY", "RATE", "AMOUNT"]],
    body: tableData,
    theme: "plain",
    styles: {
      fontSize: 9,
      cellPadding: { top: 5, bottom: 5, left: 3, right: 3 },
      lineColor: [240, 240, 240],
      lineWidth: 0.1,
      textColor: [50, 50, 50],
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: paleRed,
      textColor: deepRed,
      fontStyle: "bold",
      fontSize: 8,
      halign: "left",
      cellPadding: { top: 4, bottom: 4, left: 3, right: 3 },
    },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 70, halign: "left" },
      2: { cellWidth: 20, halign: "center" },
      3: { cellWidth: 15, halign: "center" },
      4: { cellWidth: 30, halign: "right" },
      5: { cellWidth: 32, halign: "right" },
    },
    didDrawPage: (data) => {
      // Draw red line after header
      doc.setDrawColor(...lightRed);
      doc.setLineWidth(0.5);
    },
  });

  const finalY = (doc as any).lastAutoTable.finalY;
  yPos = finalY + 5;

  // Thin divider before summary
  doc.setDrawColor(...lightRed);
  doc.setLineWidth(0.3);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 10;

  // Summary section - right aligned with minimal style
  const summaryX = pageWidth - margin - 65;
  const labelX = summaryX - 45;

  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.setFont("helvetica", "normal");

  // Subtotal
  doc.text("Subtotal", labelX, yPos);
  doc.text(`₹${bill.subtotal.toFixed(2)}`, pageWidth - margin, yPos, { align: "right" });
  yPos += 6;

  // CGST
  doc.text(`CGST @ ${bill.cgstPercent}%`, labelX, yPos);
  doc.text(`₹${bill.cgstAmount.toFixed(2)}`, pageWidth - margin, yPos, { align: "right" });
  yPos += 6;

  // SGST
  doc.text(`SGST @ ${bill.sgstPercent}%`, labelX, yPos);
  doc.text(`₹${bill.sgstAmount.toFixed(2)}`, pageWidth - margin, yPos, { align: "right" });
  yPos += 8;

  // Red line before total
  doc.setDrawColor(...lightRed);
  doc.setLineWidth(0.5);
  doc.line(labelX - 5, yPos - 2, pageWidth - margin, yPos - 2);
  yPos += 5;

  // Total with red accent
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...deepRed);
  doc.text("TOTAL", labelX, yPos);
  doc.text(`₹${bill.totalAfterGst.toFixed(2)}`, pageWidth - margin, yPos, { align: "right" });
  
  yPos += 10;
  doc.setTextColor(0, 0, 0);

  // Amount in words with minimal styling
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...deepRed);
  doc.text("AMOUNT IN WORDS", margin, yPos);
  yPos += 4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  const amountWords = numberToWords(bill.totalAfterGst);
  const wordsLines = doc.splitTextToSize(amountWords, pageWidth - 2 * margin - 5);
  doc.text(wordsLines, margin, yPos);
  yPos += wordsLines.length * 4.5 + 12;

  // Footer section with red accent
  doc.setDrawColor(...lightRed);
  doc.setLineWidth(0.3);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 8;

  // Bank details and signature side by side
  const footerMidPoint = pageWidth / 2;

  // Bank details (left)
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...deepRed);
  doc.text("BANK DETAILS", margin, yPos);
  yPos += 4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(80, 80, 80);
  doc.text(`${bank.bankName}`, margin, yPos);
  yPos += 3.5;
  doc.text(`A/c: ${bank.accountNo}`, margin, yPos);
  yPos += 3.5;
  doc.text(`IFSC: ${bank.ifscCode}`, margin, yPos);

  // Signature (right)
  const sigYStart = finalY + 5 + 10 + 10 + 8;
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(80, 80, 80);
  doc.text("Authorized Signature", footerMidPoint + 10, sigYStart);
  
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...deepRed);
  const companyNameLinesFooter = doc.splitTextToSize(company.name, 60);
  doc.text(companyNameLinesFooter, footerMidPoint + 10, sigYStart + 12);

  // Minimal red footer bar
  doc.setFillColor(...lightRed);
  doc.rect(0, pageHeight - 3, pageWidth, 3, 'F');
};