// components/PDFTemplatePreview.tsx
import { useEffect, useRef, useState } from 'react';
import jsPDF from 'jspdf';
import { Bill, Client, BankDetails, CompanyInfo } from '@/types';
import { templateOneRenderBill } from '@/utils/templates/templateOne';
import { templateTwoRenderBill } from '@/utils/templates/templateTwo';
import { templateThreeRenderBill } from '@/utils/templates/templateThree';

// Sample data for preview
const SAMPLE_DATA = {
    bill: {
        id: 'sample-1',
        billNo: 'INV-001',
        date: new Date().toISOString(),
        clientId: 'sample-client',
        bankId: 'sample-bank',
        items: [
            {
                description: 'Professional Services - Web Development',
                hsnNo: '998314',
                qty: 10,
                rate: 5000.00,
                amount: 50000.00
            },
            {
                description: 'UI/UX Design Services',
                hsnNo: '998315',
                qty: 5,
                rate: 3000.00,
                amount: 15000.00
            },
            {
                description: 'Consultation Services',
                hsnNo: '998316',
                qty: 8,
                rate: 2500.00,
                amount: 20000.00
            }
        ],
        subtotal: 85000.00,
        cgstPercent: 9,
        cgstAmount: 7650.00,
        sgstPercent: 9,
        sgstAmount: 7650.00,
        totalAfterGst: 100300.00
    } as Bill,

    client: {
        id: 'sample-client',
        name: 'ABC Corporation Ltd.',
        address: '123 Business Park, Industrial Area, Mumbai - 400001, sdfdsfsdfd, sdfd  sdsdfl lsdlshlghdklghljdfhgkldhksnhkljvhklxhvkljhsjkhdkferjdlgjldfkgjl;dkjgdflgjdl;gjfdl;',
        gstNo: '27AABCU9603R1ZM',
        panNo: 'AABCU9603R',
        stateCode: '27'
    } as Client,

    bank: {
        id: 'sample-bank',
        bankName: 'HDFC Bank',
        accountNo: '50200012345678',
        ifscCode: 'HDFC0001234'
    } as BankDetails,

    company: {
        name: 'Your Company Name',
        address: '456 Corporate Tower, Business District, Bangalore - 560001, Karnataka, India',
        gstNo: '29AABCT1234E1Z5',
        panNo: 'AABCT1234E',
        stateCode: '29',
        phone: '9876543210'
    } as CompanyInfo
};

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

// Template renderers map
const TEMPLATE_RENDERERS: Record<string, (doc: jsPDF, bill: Bill, client: Client, bank: BankDetails, company: CompanyInfo, isFirstPage: boolean, numberToWords: (num: number) => string) => void> = {
    'template-one': templateOneRenderBill,
    'template-two': templateTwoRenderBill,
    'template-three': templateThreeRenderBill,
    // 'corporate-navy': templateOneRenderBill,
    // 'creative-purple': templateOneRenderBill,
};

interface PDFTemplatePreviewProps {
    templateId: string;
    bill?: Bill;
    client?: Client;
    bank?: BankDetails;
    company?: CompanyInfo;
    scale?: number;
    renderScale?: number;
    className?: string;
}

export const PDFTemplatePreview = ({
    templateId,
    bill,
    client,
    bank,
    company,
    scale = 0.4,
    renderScale = 5,
    className = '',
}: PDFTemplatePreviewProps) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isLoading, setIsLoading] = useState(true);
    useEffect(() => {
        const generatePreview = async () => {
            setIsLoading(true);

            try {
                // Use provided data or sample data
                const billData = bill || SAMPLE_DATA.bill;
                const clientData = client || SAMPLE_DATA.client;
                const bankData = bank || SAMPLE_DATA.bank;
                const companyData = company || SAMPLE_DATA.company;

                // Create PDF document
                const doc = new jsPDF();

                // Get the renderer for this template
                const renderer = TEMPLATE_RENDERERS[templateId] || TEMPLATE_RENDERERS['classic-red'];

                // Render the template
                renderer(doc, billData, clientData, bankData, companyData, true, numberToWords);

                // Convert PDF to canvas
                const pdfDataUrl = doc.output('dataurlstring');

                // Load PDF.js
                const pdfjsLib = (window as any).pdfjsLib;
                if (!pdfjsLib) {
                    console.error('PDF.js not loaded');
                    return;
                }

                // Render PDF to canvas
                const loadingTask = pdfjsLib.getDocument(pdfDataUrl);
                const pdf = await loadingTask.promise;
                const page = await pdf.getPage(1);

                const canvas = canvasRef.current;
                if (!canvas) return;

                const viewport = page.getViewport({ scale: scale });
                const context = canvas.getContext('2d');
                if (!context) return;

                canvas.height = viewport.height ;
                canvas.width = viewport.width ;
                // canvas.style.width = viewport.width * renderScale + 'px';
                // canvas.style.height = viewport.height * renderScale + 'px';

                const renderContext = {
                    canvasContext: context,
                    viewport: viewport,
                    // transform: [renderScale, 0, 0, renderScale, 0, 0]
                };

                await page.render(renderContext).promise;
                setIsLoading(false);
            } catch (error) {
                console.error('Error generating preview:', error);
                setIsLoading(false);
            }
        };

        generatePreview();
    }, [templateId, bill, client, bank, company, scale]);

    return (
        <div className={`relative ${className}`}>
            {isLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
                </div>
            )}
            <canvas
                ref={canvasRef}
                className="w-full h-full object-contain bg-white shadow-sm"
            />
        </div>
    );
};