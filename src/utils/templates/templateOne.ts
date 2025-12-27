import { BankDetails, Bill, Client, CompanyInfo } from "@/types";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const templateOneRenderBill = (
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
  const margin = 10;
  const darkRed = [139, 0, 0]; // #8B0000

  // Draw outer border
  doc.setDrawColor(...darkRed);
  doc.setLineWidth(0.75);  // thin outer border 
  doc.rect(margin, margin, pageWidth - 2 * margin, pageHeight - 2 * margin);

  let yPos = margin;

  // Header Section - TAX INVOICE and Phone
  yPos += 8;
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("TAX INVOICE", margin + 5, yPos);
  doc.text(`Mo. ${company.phone}`, pageWidth - margin - 5, yPos, { align: "right" });

  // Horizontal line after header
  yPos += 3;
  doc.setLineWidth(1);
  doc.line(margin, yPos, pageWidth - margin, yPos);

  // Company Name Section
  yPos += 15;
  doc.setFontSize(36);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...darkRed);
  doc.text(company.name.toUpperCase(), pageWidth / 2, yPos, { align: "center" });
  doc.setTextColor(0, 0, 0);

  // Horizontal line after company name
  yPos += 5;
  doc.setLineWidth(1);
  doc.line(margin, yPos, pageWidth - margin, yPos);

  // Company Address
  yPos += 7;
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  const addressLines = doc.splitTextToSize(company.address, pageWidth - 2 * margin - 10);
  doc.text(addressLines, margin + 5, yPos);
  yPos += addressLines.length * 5;

  // Horizontal line after address
  yPos += 2;
  doc.setLineWidth(1);
  doc.line(margin, yPos, pageWidth - margin, yPos);

  // Customer Details Section (Two Columns)
  const customerSectionStart = yPos;
  yPos += 7;
  const colDivider = pageWidth / 2;

  // Left Column - Customer Info
  doc.setFontSize(11);
  let leftY = yPos;
  doc.setFont("helvetica", "bold");
  doc.text(`M/s.`, margin + 5, leftY);
  doc.setFont("helvetica", "normal");
  doc.text(client.name, margin + 13, leftY, { align: "left" });

  leftY += 6;
  doc.setFont("helvetica", "bold");
  doc.text(`Add:`, margin + 5, leftY);

  // Dynamic address handling (max 3 lines)
  const addressMaxWidth = colDivider - margin - 20; // Available width for address
  let addressFontSize = 11;
  let clientAddressLines: string[] = [];

  // Try font sizes from 11 down to 8
  for (let size = 11; size >= 8; size--) {
    doc.setFontSize(size);
    doc.setFont("helvetica", "normal");
    clientAddressLines = doc.splitTextToSize(client.address, addressMaxWidth);

    if (clientAddressLines.length <= 3) {
      addressFontSize = size;
      break;
    }
  }

  // Apply final font size and limit to 3 lines
  doc.setFontSize(addressFontSize);
  doc.setFont("helvetica", "normal");
  clientAddressLines = doc.splitTextToSize(client.address, addressMaxWidth);

  if (clientAddressLines.length > 3) {
    clientAddressLines = clientAddressLines.slice(0, 3);
    const lastLine = clientAddressLines[2];
    if (lastLine.length > 3) {
      clientAddressLines[2] = lastLine.substring(0, lastLine.length - 3) + "...";
    }
  }

  // Render address lines
  const addressLineHeight = addressFontSize * 0.45;
  clientAddressLines.forEach((line, index) => {
    doc.text(line, margin + 15, leftY + (index * addressLineHeight));
  });

  // Update leftY to account for multi-line address
  leftY += (clientAddressLines.length - 1) * addressLineHeight;

  // Reset font size back to 11 for subsequent fields
  doc.setFontSize(11);

  leftY += 6;
  doc.setFont("helvetica", "bold");
  doc.text(`GST No:`, margin + 5, leftY);
  doc.setFont("helvetica", "normal");
  doc.text(client.gstNo, margin + 22, leftY, { align: "left" });

  leftY += 6;
  doc.setFont("helvetica", "bold");
  doc.text(`PAN No:`, margin + 5, leftY);
  doc.setFont("helvetica", "normal");
  doc.text(client.panNo, margin + 23, leftY, { align: "left" });

  leftY += 6;
  doc.setFont("helvetica", "bold");
  doc.text(`STATE CODE:`, margin + 5, leftY);
  doc.setFont("helvetica", "normal");
  doc.text(client.stateCode, margin + 32, leftY, { align: "left" });

  // Right Column - Bill Info
  let rightY = yPos;
  doc.setFont("helvetica", "bold");
  doc.text(`Bill No:`, colDivider + 8, rightY);
  doc.setFont("helvetica", "normal");
  doc.text(bill.billNo, colDivider + 22, rightY);

  rightY += 6;
  doc.setFont("helvetica", "bold");
  doc.text(`Date:`, colDivider + 8, rightY);
  doc.setFont("helvetica", "normal");
  doc.text(new Date(bill.date).toLocaleDateString('en-IN'), colDivider + 18, rightY);

  rightY += 6;
  doc.setFont("helvetica", "bold");
  doc.text(`GST No:`, colDivider + 8, rightY);
  doc.setFont("helvetica", "normal");
  doc.text(company.gstNo, colDivider + 25, rightY);

  rightY += 6;
  doc.setFont("helvetica", "bold");
  doc.text(`PAN No:`, colDivider + 8, rightY);
  doc.setFont("helvetica", "normal");
  doc.text(company.panNo, colDivider + 25, rightY);

  rightY += 6;
  doc.setFont("helvetica", "bold");
  doc.text(`STATE CODE:`, colDivider + 8, rightY);
  doc.setFont("helvetica", "normal");
  doc.text(company.stateCode, colDivider + 35, rightY);

  // Vertical line between columns
  doc.setLineWidth(0.75);
  doc.line(colDivider + 3, customerSectionStart, colDivider + 3, leftY + 3);

  yPos = Math.max(leftY, rightY) + 3;

  // Horizontal line after customer details
  doc.setLineWidth(1);
  doc.line(margin, yPos, pageWidth - margin, yPos);

  // Items Table
  yPos;
  const tableData = bill.items.map((item, index) => [
    (index + 1).toString() + ".",
    item.description,
    item.hsnNo || "",
    item.qty.toString(),
    item.rate.toFixed(2),
    item.amount.toFixed(2),
  ]);

  // Add empty rows to fill space
  while (tableData.length < 12) {
    tableData.push(["", "", "", "", "", ""]);
  }

  autoTable(doc, {
    startY: yPos,
    margin: {
      left: margin,
    },
    head: [["No.", "Description", "HSN No.", "Qty.", "Rate", "Amount"]],
    body: tableData,
    theme: "plain",
    styles: {
      fontSize: 11,
      cellPadding: 3,
      lineColor: darkRed,
      lineWidth: 0.75,
      textColor: [0, 0, 0],
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: "bold",
      lineColor: darkRed,
      lineWidth: 0.75,
    },
    columnStyles: {
      0: { cellWidth: 15, halign: "left" },
      1: { cellWidth: 83, halign: "left" },
      2: { cellWidth: 22, halign: "center" },
      3: { cellWidth: 20, halign: "center" },
      4: { cellWidth: 22, halign: "center" },
      5: { cellWidth: 28, halign: "right" },
    },
    didDrawCell: (data) => {
      // Draw cell borders manually for consistent dark red color
      const { cell, row, column } = data;
      doc.setDrawColor(...darkRed);
      doc.setLineWidth(0.75);
    },
  });

  const finalY = (doc as any).lastAutoTable.finalY;

  // Footer Section - Bank Details and Totals
  yPos = finalY;
  doc.setLineWidth(1);
  doc.line(margin, yPos, pageWidth - margin, yPos);

  const footerColDivider = margin + 125;
  yPos += 7;

  // Left Column - Bank Details
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(`Bank Details: Bank Name : ${bank.bankName}`, margin + 5, yPos);

  yPos += 5;
  doc.text(`A/c. No.: ${bank.accountNo}`, margin + 29, yPos);

  yPos += 5;
  doc.text(`IFSC Code : ${bank.ifscCode}`, margin + 29, yPos);

  // Right Column - Totals
  let totalsY = finalY + 7;
  const totalsLeftX = footerColDivider + 5;
  const totalsRightX = pageWidth - margin - 5;

  // TOTAL
  doc.setFont("helvetica", "bold");
  doc.text("TOTAL", totalsLeftX, totalsY);
  doc.text(bill.subtotal.toFixed(2), totalsRightX, totalsY, { align: "right" });
  totalsY += 5;
  doc.setLineWidth(0.75);
  doc.line(footerColDivider, totalsY - 2, pageWidth - margin, totalsY - 2);

  // CGST
  totalsY += 5;
  doc.text(`CGST @ ${bill.cgstPercent} %`, totalsLeftX, totalsY);
  doc.text(bill.cgstAmount.toFixed(2), totalsRightX, totalsY, { align: "right" });
  totalsY += 5;
  doc.line(footerColDivider, totalsY - 2, pageWidth - margin, totalsY - 2);

  // SGST
  totalsY += 5;
  doc.text(`SGST @ ${bill.sgstPercent} %`, totalsLeftX, totalsY);
  doc.text(bill.sgstAmount.toFixed(2), totalsRightX, totalsY, { align: "right" });
  totalsY += 5;
  doc.line(footerColDivider, totalsY - 2, pageWidth - margin, totalsY - 2);

  // TOTAL After GST
  totalsY += 5;
  doc.text("TOTAL After GST", totalsLeftX, totalsY);
  doc.text(bill.totalAfterGst.toFixed(2), totalsRightX, totalsY, { align: "right" });

  // Vertical line between bank details and totals
  doc.setLineWidth(1);
  doc.line(footerColDivider, finalY, footerColDivider, totalsY + 3);

  yPos = totalsY + 6;
  doc.setLineWidth(1);
  doc.line(margin, yPos - 3, pageWidth - margin, yPos - 3);

  // Calculate available width for both sections
  const sectionStart = margin + 5;
  const sectionEnd = pageWidth - margin - 5;
  const totalAvailableWidth = sectionEnd - sectionStart;

  // Rs in Words section (left side) - dynamic font size
  const amountWords = numberToWords(bill.totalAfterGst);
  const rsInWordsLabel = "Rs In Words: ";
  const fullText = rsInWordsLabel + amountWords;

  // Calculate available width for Rs in Words (leaving space for company name)
  const rsInWordsMaxWidth = totalAvailableWidth * 0.63; // 63% of available width (with 2% gap)

  // Try different font sizes from largest to smallest
  let textLines: string[] = [];
  let finalFontSize = 12;

  for (let size = 12; size >= 8; size--) {
    doc.setFontSize(size);
    doc.setFont("helvetica", "bold");
    textLines = doc.splitTextToSize(fullText, rsInWordsMaxWidth);

    // Limit to 2 lines maximum
    if (textLines.length <= 2) {
      finalFontSize = size;
      break;
    }
  }

  // Apply final font size and render
  doc.setFontSize(finalFontSize);
  doc.setFont("helvetica", "bold");
  textLines = doc.splitTextToSize(fullText, rsInWordsMaxWidth);

  // Limit to 2 lines and add ellipsis if needed
  if (textLines.length > 2) {
    textLines = textLines.slice(0, 2);
    const lastLine = textLines[1];
    if (lastLine.length > 3) {
      textLines[1] = lastLine.substring(0, lastLine.length - 3) + "...";
    }
  }

  // Calculate vertical centering for Rs in Words
  const rsLineHeight = finalFontSize * 0.4;
  const rsTotalHeight = textLines.length * rsLineHeight;
  const rsStartY = totalsY + 9 - (rsTotalHeight / 2) + rsLineHeight;

  // Render Rs in Words text
  textLines.forEach((line, index) => {
    doc.text(line, sectionStart, rsStartY + (index * rsLineHeight), { align: "left" });
  });

  // Company name section (right side)
  const companyText = `For, ${company.name}`;
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  const companyTextWidth = doc.getTextWidth(companyText);
  const maxCompanyWidth = totalAvailableWidth * 0.35; // 35% of available width

  let companyLines: string[] = [];

  if (companyTextWidth > maxCompanyWidth) {
    // Split company name into multiple lines if too long
    companyLines = doc.splitTextToSize(companyText, maxCompanyWidth);
  } else {
    companyLines = [companyText];
  }

  // Calculate vertical centering for company name
  const companyLineHeight = 5;
  const companyTotalHeight = companyLines.length * companyLineHeight;
  const companyStartY = totalsY + 10 - (companyTotalHeight / 2) + companyLineHeight;

  // Render company name
  companyLines.forEach((line, index) => {
    doc.text(line, sectionEnd, companyStartY + (index * companyLineHeight), { align: "right" });
  });

  // Position AUTHORISED SIGNATORIE below both sections
  const maxEndY = Math.max(
    rsStartY + (textLines.length - 1) * rsLineHeight,
    companyStartY + (companyLines.length - 1) * companyLineHeight
  );

  yPos -= 5;
  doc.setFontSize(11);
  doc.text("AUTHORISED SIGNATORIE", margin + 5, yPos, { align: "left" });
};