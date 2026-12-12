import React, { useState, useRef, useEffect } from 'react';
import { Customer, DeliveryChallan, Invoice, Payment, Product, ShopConfig, StockInRecord, Txn } from '../types';
import { formatMoney, formatQty, formatDateBangla, getTodayLocalDateStr, parseLocalDateTime } from '../utils/numberWords';
import { StorageService } from '../services/storage';
import { BarChart3, Printer, ZoomIn, ZoomOut, Maximize2, History, ArrowDownCircle, ArrowUpCircle, Package } from 'lucide-react';
import { printHtmlContent } from '../utils/printHelper';
import { useLanguage } from '../contexts/LanguageContext';
import { ProductSearchSelect } from './ProductSearchSelect';

interface SalesReportViewProps {
  invoices: Invoice[];
  payments: Payment[];
  products: Product[];
  customers: Customer[];
  txns: Txn[];
  shop: ShopConfig;
  onOpenPrintModal: (reportData: any) => void;
}

export interface ReportBlock {
  caption?: string;
  heads: string[];
  rows: string[][];
  total?: string[];
}

export interface ProductHistoryMovementRow {
  sl: number;
  dateStr: string;
  type: 'OPENING' | 'IN' | 'OUT';
  challanRef: string;
  party: string;
  note?: string;
  inBoxPiece: string;
  inSft: string;
  outBoxPiece: string;
  outSft: string;
  balBoxPiece: string;
  balSft: string;
}

export interface ProductHistoryMeta {
  product: Product;
  totalInBoxPiece: string;
  totalInSft: string;
  totalInCount: number;
  totalOutBoxPiece: string;
  totalOutSft: string;
  totalOutCount: number;
  closingBoxPiece: string;
  closingSft: string;
  liveBoxPiece: string;
  liveSft: string;
  movements: ProductHistoryMovementRow[];
}

export interface ReportData {
  title: string;
  period: string;
  info?: string[];
  blocks: ReportBlock[];
  summary?: Array<[string, string]>;
  reportType?: 'stock_report' | 'customer_transaction' | 'dealer_due' | 'product_history' | 'standard';
  supplierName?: string;
  stockDate?: string;
  printDate?: string;
  customerHeader?: string;
  productHistoryMeta?: ProductHistoryMeta;
  totalsRight?: {
    debit: string;
    credit: string;
    due: string;
  };
}

const formatDateDDMMYY = (dateStr?: string) => {
  if (!dateStr) return '';
  const d = parseLocalDateTime(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, '0');
  const mon = String(d.getMonth() + 1).padStart(2, '0');
  const yr = String(d.getFullYear()).slice(-2);
  return `${day}/${mon}/${yr}`;
};

const formatMMDDYYYY = (dateStr?: string) => {
  const d = dateStr ? parseLocalDateTime(dateStr) : new Date();
  if (isNaN(d.getTime())) return dateStr || '';
  const day = String(d.getDate()).padStart(2, '0');
  const mon = String(d.getMonth() + 1).padStart(2, '0');
  const yr = d.getFullYear();
  return `${mon}/${day}/${yr}`;
};

const formatDDMMYYYY = (dateStr?: string) => {
  if (!dateStr) return '—';
  const d = parseLocalDateTime(dateStr);
  if (isNaN(d.getTime())) return dateStr.slice(0, 10);
  const day = String(d.getDate()).padStart(2, '0');
  const mon = String(d.getMonth() + 1).padStart(2, '0');
  const yr = d.getFullYear();
  return `${day}/${mon}/${yr}`;
};

const getPrintDateTime = () => {
  const d = new Date();
  const mon = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const yr = d.getFullYear();
  let hr = d.getHours();
  const ampm = hr >= 12 ? 'PM' : 'AM';
  hr = hr % 12;
  hr = hr ? hr : 12;
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${mon}/${day}/${yr} ${hr}:${min} ${ampm}`;
};

export const SalesReportView: React.FC<SalesReportViewProps> = ({
  invoices,
  payments,
  products,
  customers,
  txns,
  shop,
  onOpenPrintModal,
}) => {
  const { tr } = useLanguage();
  const reportOptions = [
    { id: 0, title: tr('১. দৈনিক বিক্রয় ও লেনদেন রিপোর্ট', '1. Daily Sales & Transaction Report'), desc: tr('দৈনিক বিক্রয়, জমা, খরচ ও নগদ হিসাব', 'Daily sales, collections, expenses & cash summary') },
    { id: 1, title: tr('২. তারিখভিত্তিক বিক্রয় (Date Wise)', '2. Date Wise Sales'), desc: tr('তারিখ অনুযায়ী মোট বিক্রয়, জমা ও বাকি', 'Total sales, paid & due by date') },
    { id: 2, title: tr('৩. ক্রেতা লেনদেন বিবরণী (Customer Ledger)', '3. Customer Transaction Detail'), desc: tr('চালান ও জমা রশিদের ডেবিট-ক্রেডিট খতিয়ান ও বকেয়া হিসাব', 'Debit-credit ledger of invoices & receipts with due') },
    { id: 3, title: tr('৪. তারিখ ও পণ্যভিত্তিক বিক্রয়', '4. Date and Product Wise Sales'), desc: tr('তারিখ ও পণ্যভিত্তিক বিক্রয়ের বিবরণ', 'Sales details by date & product') },
    { id: 4, title: tr('৫. হিসাবের ধরনভিত্তিক বিক্রয়', '5. Account Type Wise Sales'), desc: tr('নগদ (Full Paid) বনাম বাকি (Credit)', 'Cash (Full Paid) vs Credit (Due)') },
    { id: 5, title: tr('৬. ডিলার / রেফারেন্স রিপোর্ট', '6. Dealer Wise Report'), desc: tr('ডিলার / রেফারেন্স অনুযায়ী বিক্রয়', 'Sales grouped by dealer / reference') },
    { id: 6, title: tr('৭. পণ্যভিত্তিক বিক্রয় (Product Wise)', '7. Product Wise Sales'), desc: tr('পণ্য অনুযায়ী মোট বিক্রয় পরিমাণ ও মূল্য', 'Total sold quantity & amount per product') },
    { id: 7, title: tr('৮. স্টক রিপোর্ট (Stock Report)', '8. Stock Report'), desc: tr('সাপ্লায়ার অনুযায়ী ProductID, Size, Grade, Type, Sft ও সমাপনী কার্টন|পিস', 'ProductID, Size, Grade, Type, SFT & Closing Carton|Pcs by supplier') },
    { id: 8, title: tr('৯. ডিলার ভিত্তিক বকেয়া তালিকা', '9. Dealer Wise Due List'), desc: tr('ডিলার ভিত্তিক কাস্টমারের বকেয়া ও সর্বশেষ জমার তারিখ', 'Dealer-wise customer dues & last payment date') },
    { id: 9, title: tr('১০. প্রোডাক্ট হিস্টোরি (Product History)', '10. Product Stock History'), desc: tr('কোন চালানে কত তারিখে স্টক ইন (+) ও মাইনাস (-) হয়ে কত Sft ও বক্স আছে', 'Challan-wise stock-in (+), out (-) & running Sft/Box balance per product') },
  ];

  const [selectedReportId, setSelectedReportId] = useState<number>(0);
  const [dateFrom, setDateFrom] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [dateTo, setDateTo] = useState<string>(() => getTodayLocalDateStr());

  // Reactive Stock In & Delivery Challan records for Product History
  const [stockInRecords, setStockInRecords] = useState<StockInRecord[]>(() =>
    StorageService.getStockInRecords()
  );
  const [deliveryChallans, setDeliveryChallans] = useState<DeliveryChallan[]>(() =>
    StorageService.getDeliveryChallans()
  );

  useEffect(() => {
    const reloadStockLogs = () => {
      setStockInRecords(StorageService.getStockInRecords());
      setDeliveryChallans(StorageService.getDeliveryChallans());
    };
    window.addEventListener('storage', reloadStockLogs);
    window.addEventListener('app-storage-updated', reloadStockLogs);
    return () => {
      window.removeEventListener('storage', reloadStockLogs);
      window.removeEventListener('app-storage-updated', reloadStockLogs);
    };
  }, []);

  // Selection keys for reports
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(
    customers.length > 0 ? customers[0].id : null
  );
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null); // null = all
  const [historyProductId, setHistoryProductId] = useState<number | null>(() => {
    const ins = StorageService.getStockInRecords();
    const outs = StorageService.getDeliveryChallans();
    for (const r of ins) {
      if (r.items.length > 0) return r.items[0].productId;
    }
    for (const c of outs) {
      if (c.items.length > 0) return c.items[0].productId;
    }
    return products[0]?.id ?? null;
  });
  const [historyShowAllDates, setHistoryShowAllDates] = useState<boolean>(true);
  const [historyFilterType, setHistoryFilterType] = useState<'all' | 'IN' | 'OUT'>('all');
  const [selectedAccountType, setSelectedAccountType] = useState<number>(0); // 0=all, 1=cash, 2=credit
  const [selectedDealer, setSelectedDealer] = useState<string>('');
  const [selectedReportVendor, setSelectedReportVendor] = useState<string>('all');
  const [selectedReportGrade, setSelectedReportGrade] = useState<string>('all');

  // Products that have stock-in, delivery out, or live stock for quick switching
  const productsWithActivity = React.useMemo(() => {
    const stats = new Map<number, { inCount: number; outCount: number }>();
    stockInRecords.forEach((rec) => {
      rec.items.forEach((it) => {
        const cur = stats.get(it.productId) || { inCount: 0, outCount: 0 };
        cur.inCount += 1;
        stats.set(it.productId, cur);
      });
    });
    deliveryChallans.forEach((ch) => {
      ch.items.forEach((it) => {
        const cur = stats.get(it.productId) || { inCount: 0, outCount: 0 };
        cur.outCount += 1;
        stats.set(it.productId, cur);
      });
    });
    return products
      .filter((p) => stats.has(p.id) || (p.stockBox || 0) > 0 || (p.stockPiece || 0) > 0 || (p.stockSft || 0) > 0)
      .map((p) => ({
        product: p,
        inCount: stats.get(p.id)?.inCount || 0,
        outCount: stats.get(p.id)?.outCount || 0,
      }))
      .sort((a, b) => (b.inCount + b.outCount) - (a.inCount + a.outCount));
  }, [products, stockInRecords, deliveryChallans]);

  // Available Vendors
  const availableVendors = React.useMemo(() => {
    const list = StorageService.getVendors();
    products.forEach((p) => {
      if (p.vendor && !list.includes(p.vendor)) {
        list.push(p.vendor);
      }
    });
    return Array.from(new Set(list)).sort();
  }, [products]);

  // Zoom level for preview
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [statusNotice, setStatusNotice] = useState<string>('');
  const reportPaperRef = useRef<HTMLDivElement>(null);

  const handlePrintReport = () => {
    if (!reportData) return;
    if (reportPaperRef.current) {
      printHtmlContent(reportPaperRef.current.innerHTML, reportData.title);
      setStatusNotice(tr('প্রিন্ট ডায়ালগ চালু করা হয়েছে।', 'Print dialog opened.'));
    } else {
      onOpenPrintModal(reportData);
    }
  };

  // Distinct dealers (combined from invoices, customers, and master dealers)
  const distinctDealers = React.useMemo(() => {
    const map = new Map<string, string>();
    const addDeal = (raw?: string) => {
      const t = (raw || '').trim();
      if (!t) return;
      const k = t.toLowerCase();
      if (!map.has(k)) map.set(k, t);
    };
    StorageService.getDealers().forEach((d) => addDeal(d.name));
    customers.forEach((c) => addDeal(c.deal));
    invoices.forEach((v) => addDeal(v.deal));
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [customers, invoices]);

  // Helper: Filter invoices in date range
  const getInvoicesInRange = () => {
    return invoices
      .filter((v) => {
        const d = v.date?.slice(0, 10) || '';
        return (!dateFrom || d >= dateFrom) && (!dateTo || d <= dateTo);
      })
      .sort((a, b) => a.no - b.no);
  };

  const getPaymentsInRange = () => {
    return payments.filter((p) => {
      const d = p.date?.slice(0, 10) || '';
      return (!dateFrom || d >= dateFrom) && (!dateTo || d <= dateTo);
    });
  };

  // Compile Report Data Structure
  const generateReportData = (): ReportData | null => {
    const invs = getInvoicesInRange();
    const pays = getPaymentsInRange();
    const fmtDate = (d?: string) => (d ? tr(formatDateBangla(d), formatDDMMYYYY(d)) : '—');
    const periodText = tr(
      `${formatDateBangla(dateFrom)} হতে ${formatDateBangla(dateTo)} পর্যন্ত`,
      `From ${formatDDMMYYYY(dateFrom)} to ${formatDDMMYYYY(dateTo)}`
    );

    switch (selectedReportId) {
      case 0: {
        // Daily Transaction
        const payRows: string[][] = [];
        let paySum = 0;
        let payDiscountSum = 0;
        let sl = 1;
        pays.forEach((p) => {
          payRows.push([
            String(sl++),
            String(p.id),
            p.custName,
            p.remark || '—',
            p.method,
            formatMoney(p.amount),
            (p.discount || 0) > 0 ? formatMoney(p.discount || 0) : '0.00',
            formatMoney(StorageService.getCustomerBalance(p.custId)),
          ]);
          paySum += p.amount || 0;
          payDiscountSum += p.discount || 0;
        });

        const invRows: string[][] = [];
        let invPaidSum = 0;
        let invDueSum = 0;
        invs.forEach((v) => {
          const lsum = v.items.reduce((s, it) => s + (it.total || 0), 0);
          const sub2 = lsum + (v.labor || 0) - (v.discount || 0);
          const paid = (v.cash || 0) + (v.bank || 0) + (v.bkash || 0);
          const due = sub2 - paid;
          invRows.push([
            String(sl++),
            String(v.no),
            v.custName,
            v.comment || '—',
            v.deal || '—',
            formatMoney(paid),
            formatMoney(due),
          ]);
          invPaidSum += paid;
          invDueSum += due;
        });

        // Received by table (core channels + any configured/used custom methods)
        const invCashTotal = invs.reduce((s, v) => s + (v.cash || 0), 0);
        const payCashTotal = pays.filter((p) => p.method === 'Cash' || !p.method).reduce((s, p) => s + (p.amount || 0), 0);
        const cashTotal = invCashTotal + payCashTotal;

        const invBankTotal = invs.reduce((s, v) => s + (v.bank || 0), 0);
        const payBankTotal = pays.filter((p) => p.method === 'Bank').reduce((s, p) => s + (p.amount || 0), 0);
        const bankTotal = invBankTotal + payBankTotal;

        const invBkashTotal = invs.reduce((s, v) => s + (v.bkash || 0), 0);
        const payBkashTotal = pays.filter((p) => p.method === 'Bkash').reduce((s, p) => s + (p.amount || 0), 0);
        const bkashTotal = invBkashTotal + payBkashTotal;

        const coreSet = new Set(['cash', 'bank', 'bkash']);
        const configuredMethods = StorageService.getPaymentMethods();
        const usedCustomMethods = pays
          .map((p) => (p.method || '').trim())
          .filter((m) => m.length > 0 && !coreSet.has(m.toLowerCase()));
        const customMethodsMap = new Map<string, string>();
        [...configuredMethods, ...usedCustomMethods].forEach((m) => {
          const trimmed = m.trim();
          if (trimmed && !coreSet.has(trimmed.toLowerCase()) && !customMethodsMap.has(trimmed.toLowerCase())) {
            customMethodsMap.set(trimmed.toLowerCase(), trimmed);
          }
        });

        let customMethodsGrandTotal = 0;
        const customMethodRows: string[][] = Array.from(customMethodsMap.values()).map((methodName) => {
          const payAmt = pays
            .filter((p) => (p.method || '').trim().toLowerCase() === methodName.toLowerCase())
            .reduce((s, p) => s + (p.amount || 0), 0);
          customMethodsGrandTotal += payAmt;
          return [
            methodName,
            formatMoney(0),
            formatMoney(payAmt),
            formatMoney(payAmt),
          ];
        });

        const incomeSum = txns
          .filter((t) => t.isIncome && (!dateFrom || t.date >= dateFrom) && (!dateTo || t.date <= dateTo))
          .reduce((s, t) => s + (t.amount || 0), 0);
        const expenseSum = txns
          .filter((t) => !t.isIncome && (!dateFrom || t.date >= dateFrom) && (!dateTo || t.date <= dateTo))
          .reduce((s, t) => s + (t.amount || 0), 0);

        const totalCashCollections = invPaidSum + paySum;
        const totalCashWithIncome = totalCashCollections + incomeSum;
        const netCashBalance = totalCashWithIncome - expenseSum;

        return {
          title: tr('দৈনিক সার্বিক লেনদেন রিপোর্ট (Daily Transaction)', 'Daily Transaction Report'),
          period: periodText,
          blocks: [
            {
              caption: tr('টাকা জমার তালিকা (Pay Receipts)', 'Pay Receipts'),
              heads: [
                'SL',
                tr('রশিদ', 'Receipt'),
                tr('গ্রাহকের নাম', 'Customer Name'),
                tr('মন্তব্য', 'Remark'),
                tr('মাধ্যম', 'Method'),
                tr('জমা (৳)', 'Paid (৳)'),
                tr('ডিসকাউন্ট (৳)', 'Discount (৳)'),
                tr('বর্তমান বাকি', 'Current Due'),
              ],
              rows: payRows,
              total: ['', '', '', '', tr('মোট =', 'Total ='), `৳ ${formatMoney(paySum)}`, `৳ ${formatMoney(payDiscountSum)}`, ''],
            },
            {
              caption: tr('দৈনিক বিক্রয় চালান (Daily Invoices)', 'Daily Invoices'),
              heads: [
                'SL',
                tr('চালান', 'Invoice'),
                tr('গ্রাহকের নাম', 'Customer Name'),
                tr('মন্তব্য', 'Remark'),
                tr('ডিল', 'Deal'),
                tr('নগদ জমা (৳)', 'Cash Paid (৳)'),
                tr('বাকি (৳)', 'Due (৳)'),
              ],
              rows: invRows,
              total: ['', '', '', '', tr('মোট =', 'Total ='), `৳ ${formatMoney(invPaidSum)}`, `৳ ${formatMoney(invDueSum)}`],
            },
            {
              caption: tr('মাধ্যমে ভাগ (Received By)', 'Received By Method'),
              heads: [
                tr('মাধ্যম (Method)', 'Method'),
                tr('ইনভয়েস হতে (৳)', 'From Invoices (৳)'),
                tr('জমা রশিদ হতে (৳)', 'From Receipts (৳)'),
                tr('সর্বমোট (৳)', 'Grand Total (৳)'),
              ],
              rows: [
                [
                  tr('নগদ (Cash)', 'Cash'),
                  formatMoney(invCashTotal),
                  formatMoney(payCashTotal),
                  formatMoney(cashTotal),
                ],
                [
                  tr('ব্যাংক (Bank)', 'Bank'),
                  formatMoney(invBankTotal),
                  formatMoney(payBankTotal),
                  formatMoney(bankTotal),
                ],
                [
                  tr('বিকাশ (bKash)', 'bKash'),
                  formatMoney(invBkashTotal),
                  formatMoney(payBkashTotal),
                  formatMoney(bkashTotal),
                ],
                ...customMethodRows,
              ],
              total: [tr('সর্বমোট =', 'Total ='), '', '', `৳ ${formatMoney(cashTotal + bankTotal + bkashTotal + customMethodsGrandTotal)}`],
            },
          ],
          summary: [
            [tr('বিক্রয় হতে নগদ প্রাপ্তি', 'Total Sales Received'), `৳ ${formatMoney(invPaidSum)}`],
            [tr('(+) জমা রশিদ হতে প্রাপ্তি', '(+) Total Pay Receipts'), `৳ ${formatMoney(paySum)}`],
            [tr('মোট নগদ সংগ্রহ', 'Total Cash Collected'), `৳ ${formatMoney(totalCashCollections)}`],
            [tr('(+) অন্যান্য আয়', '(+) Total Other Income'), `৳ ${formatMoney(incomeSum)}`],
            [tr('হাতে মোট নগদ', 'Gross Cash In Hand'), `৳ ${formatMoney(totalCashWithIncome)}`],
            [tr('(-) অন্যান্য খরচ', '(-) Total Other Expense'), `৳ ${formatMoney(expenseSum)}`],
            [tr('নিট নগদ ব্যালেন্স', 'Net Cash Balance'), `৳ ${formatMoney(netCashBalance)}`],
          ] as Array<[string, string]>,
        };
      }

      case 1: {
        // Date Wise Sales
        const dateGroups: { [dt: string]: { count: number; qty: number; amount: number; paid: number } } = {};
        invs.forEach((v) => {
          const dt = v.date?.slice(0, 10) || '';
          if (!dateGroups[dt]) {
            dateGroups[dt] = { count: 0, qty: 0, amount: 0, paid: 0 };
          }
          const lsum = v.items.reduce((s, it) => s + (it.total || 0), 0);
          const sub2 = lsum + (v.labor || 0) - (v.discount || 0);
          const paid = (v.cash || 0) + (v.bank || 0) + (v.bkash || 0);
          const qty = v.items.reduce((s, it) => s + (it.isTile ? it.sft : it.piece), 0);

          dateGroups[dt].count += 1;
          dateGroups[dt].qty += qty;
          dateGroups[dt].amount += sub2;
          dateGroups[dt].paid += paid;
        });

        const rows: string[][] = [];
        let totalCount = 0;
        let totalQty = 0;
        let totalAmount = 0;
        let totalPaid = 0;
        let sl = 1;

        Object.keys(dateGroups)
          .sort()
          .forEach((dt) => {
            const g = dateGroups[dt];
            rows.push([
              String(sl++),
              tr(formatDateBangla(dt), formatDDMMYYYY(dt)),
              String(g.count),
              g.qty.toFixed(2),
              formatMoney(g.amount),
              formatMoney(g.paid),
              formatMoney(g.amount - g.paid),
            ]);
            totalCount += g.count;
            totalQty += g.qty;
            totalAmount += g.amount;
            totalPaid += g.paid;
          });

        return {
          title: tr('তারিখভিত্তিক বিক্রয় খতিয়ান (Date Wise Sales)', 'Date Wise Sales Report'),
          period: periodText,
          blocks: [
            {
              heads: [
                'SL',
                tr('বিক্রয় তারিখ', 'Sales Date'),
                tr('চালান সংখ্যা', 'Invoices'),
                tr('মোট পরিমাণ (Sft/Pcs)', 'Total Qty (Sft/Pcs)'),
                tr('বিক্রয় মূল্য (৳)', 'Sales Amount (৳)'),
                tr('জমা (৳)', 'Paid (৳)'),
                tr('বাকি (৳)', 'Due (৳)'),
              ],
              rows,
              total: [
                '',
                tr('সর্বমোট =', 'Total ='),
                String(totalCount),
                totalQty.toFixed(2),
                `৳ ${formatMoney(totalAmount)}`,
                `৳ ${formatMoney(totalPaid)}`,
                `৳ ${formatMoney(totalAmount - totalPaid)}`,
              ],
            },
          ],
        };
      }

      case 2: {
        // Customer Transaction Detail
        const targetCust = customers.find((c) => c.id === selectedCustomerId) || customers[0];
        if (!targetCust) return null;

        interface TxnItem {
          sl: number;
          invoiceNo: string;
          payDate: string;
          rawDate: string;
          paymentType: string;
          particulars: string;
          debit: number;
          credit: number;
        }

        const txList: TxnItem[] = [];

        // 1. Opening balance if any
        if (targetCust.openDue && targetCust.openDue > 0) {
          txList.push({
            sl: 0,
            invoiceNo: '',
            payDate: formatDateDDMMYY(dateFrom || '2026-01-01'),
            rawDate: dateFrom || '2026-01-01',
            paymentType: '',
            particulars: tr('পূর্বের বকেয়া (Opening Balance)', 'Opening Balance'),
            debit: targetCust.openDue,
            credit: 0,
          });
        }

        // 2. Invoices (Debit)
        const custInvs = invoices.filter((v) => v.custId === targetCust.id);
        custInvs.forEach((v) => {
          if (dateFrom && v.date && v.date.slice(0, 10) < dateFrom) return;
          if (dateTo && v.date && v.date.slice(0, 10) > dateTo) return;

          const { sub2 } = StorageService.getInvoiceTotals(v);
          txList.push({
            sl: 0,
            invoiceNo: String(v.no),
            payDate: formatDateDDMMYY(v.date),
            rawDate: v.date || '',
            paymentType: '',
            particulars: v.comment || '',
            debit: sub2,
            credit: 0,
          });

          // If immediate payment made on invoice (cash, bank, bkash)
          const invPaid = (v.cash || 0) + (v.bank || 0) + (v.bkash || 0);
          if (invPaid > 0) {
            let pType = tr('নগদ', 'Cash');
            if (v.bank && v.bank > 0) pType = tr('ব্যাংক জমা', 'Bank Deposit');
            else if (v.bkash && v.bkash > 0) pType = tr('বিকাশ জমা', 'bKash Deposit');
            else if (v.cash && v.cash > 0) pType = tr('নগদ জমা', 'Cash Deposit');

            txList.push({
              sl: 0,
              invoiceNo: String(v.no),
              payDate: formatDateDDMMYY(v.date),
              rawDate: v.date || '',
              paymentType: pType,
              particulars: tr(`(${v.no}) নগদ গ্রহণ`, `(${v.no}) Cash in Hand`),
              debit: 0,
              credit: invPaid,
            });
          }
        });

        // 3. Separate payment receipts (Credit — including Discount)
        const custPays = payments.filter((p) => p.custId === targetCust.id);
        custPays.forEach((p) => {
          if (dateFrom && p.date && p.date.slice(0, 10) < dateFrom) return;
          if (dateTo && p.date && p.date.slice(0, 10) > dateTo) return;

          const invMatch = p.remark?.match(/\d{4,}/)?.[0] || '';

          if ((p.amount || 0) > 0) {
            txList.push({
              sl: 0,
              invoiceNo: invMatch,
              payDate: formatDateDDMMYY(p.date),
              rawDate: p.date || '',
              paymentType:
                p.method === 'Bank'
                  ? tr('ব্যাংক জমা', 'Bank Deposit')
                  : p.method === 'Bkash'
                  ? tr('বিকাশ জমা', 'bKash Deposit')
                  : !p.method || p.method === 'Cash'
                  ? tr('নগদ জমা', 'Cash Deposit')
                  : tr(`${p.method} জমা`, `${p.method} Deposit`),
              particulars: p.remark
                ? p.remark
                : invMatch
                ? tr(`(${invMatch}) নগদ গ্রহণ`, `(${invMatch}) Cash in Hand`)
                : tr('নগদ গ্রহণ', 'Cash in Hand'),
              debit: 0,
              credit: p.amount || 0,
            });
          }

          if ((p.discount || 0) > 0) {
            txList.push({
              sl: 0,
              invoiceNo: invMatch,
              payDate: formatDateDDMMYY(p.date),
              rawDate: p.date || '',
              paymentType: tr('ছাড় / ডিসকাউন্ট', 'Discount'),
              particulars: p.remark
                ? `${tr('ছাড়', 'Discount')}: ${p.remark}`
                : tr('রশিদ ডিসকাউন্ট (ছাড়)', 'Pay Receipt Discount'),
              debit: 0,
              credit: p.discount || 0,
            });
          }
        });

        // Sort chronologically
        txList.sort((a, b) => (a.rawDate > b.rawDate ? 1 : a.rawDate < b.rawDate ? -1 : 0));

        let totalDebit = 0;
        let totalCredit = 0;
        const rows: string[][] = txList.map((item, idx) => {
          totalDebit += item.debit;
          totalCredit += item.credit;
          return [
            String(idx + 1),
            item.invoiceNo,
            item.payDate,
            item.paymentType,
            item.particulars,
            item.debit > 0 ? formatMoney(item.debit) : '0.00',
            item.credit > 0 ? formatMoney(item.credit) : '0.00',
          ];
        });

        const totalDue = totalDebit - totalCredit;

        return {
          title: tr('ক্রেতার লেনদেন বিবরণী (Transaction Detail)', 'Customer Transaction Detail'),
          period: dateFrom && dateTo ? `${fmtDate(dateFrom)} ${tr('হতে', 'to')} ${fmtDate(dateTo)}` : '',
          reportType: 'customer_transaction',
          customerHeader: `${targetCust.id} -${targetCust.name}. (${targetCust.address || '—'}),`,
          blocks: [
            {
              heads: [
                'SL',
                tr('ইনভয়েস নং', 'Invoice No'),
                tr('তারিখ', 'Pay Date'),
                tr('জমার ধরন', 'Payment Type'),
                tr('বিবরণ', 'Particulars'),
                tr('ডেবিট (৳)', 'Debit'),
                tr('ক্রেডিট (৳)', 'Credit'),
              ],
              rows,
            },
          ],
          totalsRight: {
            debit: formatMoney(totalDebit),
            credit: formatMoney(totalCredit),
            due: formatMoney(totalDue),
          },
        };
      }

      case 3: {
        // Date and Product Wise Sales
        const prod = products.find((p) => p.id === selectedProductId);
        const rows: string[][] = [];
        let tQty = 0;
        let tTotal = 0;
        let sl = 1;

        invs.forEach((v) => {
          v.items.forEach((it) => {
            if (selectedProductId && it.productId !== selectedProductId) return;
            const q = it.isTile ? it.sft : it.piece;
            rows.push([
              String(sl++),
              String(v.no),
              fmtDate(v.date),
              `${v.custName} ${!selectedProductId ? `| ${it.name}` : ''}`,
              q.toFixed(2),
              formatMoney(it.unit),
              formatMoney(it.total),
            ]);
            tQty += q;
            tTotal += it.total;
          });
        });

        return {
          title: tr('তারিখ ও পণ্যভিত্তিক বিক্রয় রিপোর্ট', 'Date and Product Wise Sales Report'),
          period: periodText,
          info: [
            `${tr('নির্বাচিত পণ্য', 'Selected Product')}: ${
              prod ? prod.name : tr('সকল পণ্য', 'All Products')
            }`,
          ],
          blocks: [
            {
              heads: [
                'SL',
                tr('ইনভয়েস', 'Invoice'),
                tr('তারিখ', 'Date'),
                tr('গ্রাহক ও পণ্য', 'Customer & Product'),
                tr('পরিমাণ (Sft/Pcs)', 'Qty (Sft/Pcs)'),
                tr('দর (৳)', 'Rate (৳)'),
                tr('মোট টাকা (৳)', 'Total (৳)'),
              ],
              rows,
              total: ['', '', '', tr('সর্বমোট =', 'Total ='), tQty.toFixed(2), '', `৳ ${formatMoney(tTotal)}`],
            },
          ],
        };
      }

      case 4: {
        // Account Type Wise Sales (Cash vs Credit)
        const typeText =
          selectedAccountType === 1
            ? tr('নগদ / সম্পূর্ণ পরিশোধ', 'Cash / Full Paid')
            : selectedAccountType === 2
            ? tr('বাকি / বকেয়া আছে', 'Credit / Has Due')
            : tr('সকল লেনদেন', 'All Account Types');

        const rows: string[][] = [];
        let tSub2 = 0;
        let tPaid = 0;
        let sl = 1;

        invs.forEach((v) => {
          const lsum = v.items.reduce((s, it) => s + (it.total || 0), 0);
          const sub2 = lsum + (v.labor || 0) - (v.discount || 0);
          const paid = (v.cash || 0) + (v.bank || 0) + (v.bkash || 0);
          const due = sub2 - paid;

          if (selectedAccountType === 1 && due > 0) return;
          if (selectedAccountType === 2 && due <= 0) return;

          rows.push([
            String(sl++),
            String(v.no),
            fmtDate(v.date),
            v.custName,
            formatMoney(sub2),
            formatMoney(paid),
            formatMoney(due),
          ]);
          tSub2 += sub2;
          tPaid += paid;
        });

        return {
          title: tr('হিসাবের ধরনভিত্তিক বিক্রয় রিপোর্ট', 'Account Type Wise Sales Report'),
          period: periodText,
          info: [`${tr('লেনদেনের ধরন', 'Transaction Type')}: ${typeText}`],
          blocks: [
            {
              heads: [
                'SL',
                tr('ইনভয়েস', 'Invoice'),
                tr('তারিখ', 'Date'),
                tr('গ্রাহকের নাম', 'Customer Name'),
                tr('বিক্রয় মূল্য (৳)', 'Sales Amount (৳)'),
                tr('জমা (৳)', 'Paid (৳)'),
                tr('বাকি (৳)', 'Due (৳)'),
              ],
              rows,
              total: [
                '',
                '',
                '',
                tr('সর্বমোট =', 'Total ='),
                `৳ ${formatMoney(tSub2)}`,
                `৳ ${formatMoney(tPaid)}`,
                `৳ ${formatMoney(tSub2 - tPaid)}`,
              ],
            },
          ],
        };
      }

      case 5: {
        // Dealer Wise Report
        const dealerInvs = invs.filter((v) => v.deal === selectedDealer);
        const rows: string[][] = [];
        let tQty = 0;
        let tSub2 = 0;
        let sl = 1;

        dealerInvs.forEach((v) => {
          const lsum = v.items.reduce((s, it) => s + (it.total || 0), 0);
          const sub2 = lsum + (v.labor || 0) - (v.discount || 0);
          const q = v.items.reduce((s, it) => s + (it.isTile ? it.sft : it.piece), 0);
          rows.push([String(sl++), String(v.no), fmtDate(v.date), q.toFixed(2), formatMoney(sub2)]);
          tQty += q;
          tSub2 += sub2;
        });

        return {
          title: tr('ডিলার / রেফারেন্সভিত্তিক বিক্রয় রিপোর্ট', 'Dealer Wise Sales Report'),
          period: periodText,
          info: [`${tr('ডিলার / রেফারেন্স নাম', 'Dealer / Reference')}: ${selectedDealer || '—'}`],
          blocks: [
            {
              heads: [
                'SL',
                tr('ইনভয়েস', 'Invoice'),
                tr('তারিখ', 'Date'),
                tr('পরিমাণ (Sft/Qty)', 'Qty (Sft/Qty)'),
                tr('বিক্রয় মূল্য (৳)', 'Sales Amount (৳)'),
              ],
              rows,
              total: ['', '', tr('সর্বমোট =', 'Total ='), tQty.toFixed(2), `৳ ${formatMoney(tSub2)}`],
            },
          ],
        };
      }

      case 6: {
        // Product Wise Sales
        const prod = products.find((p) => p.id === selectedProductId);
        const prodGroups: { [pName: string]: { qty: number; amount: number } } = {};

        invs.forEach((v) => {
          v.items.forEach((it) => {
            if (selectedProductId && it.productId !== selectedProductId) return;
            if (!prodGroups[it.name]) {
              prodGroups[it.name] = { qty: 0, amount: 0 };
            }
            const q = it.isTile ? it.sft : it.piece;
            prodGroups[it.name].qty += q;
            prodGroups[it.name].amount += it.total;
          });
        });

        const rows: string[][] = [];
        let tQty = 0;
        let tAmount = 0;
        let sl = 1;

        Object.keys(prodGroups)
          .sort()
          .forEach((pName) => {
            const g = prodGroups[pName];
            rows.push([String(sl++), pName, g.qty.toFixed(2), formatMoney(g.amount)]);
            tQty += g.qty;
            tAmount += g.amount;
          });

        return {
          title: tr('পণ্যভিত্তিক বিক্রয় খতিয়ান', 'Product Wise Sales Report'),
          period: periodText,
          info: [`${tr('পণ্য', 'Product')}: ${prod ? prod.name : tr('সকল পণ্য', 'All Products')}`],
          blocks: [
            {
              heads: [
                'SL',
                tr('পণ্যের নাম', 'Product Name'),
                tr('মোট বিক্রয় পরিমাণ (Sft/Pcs)', 'Total Sold Qty (Sft/Pcs)'),
                tr('মোট বিক্রয় মূল্য (৳)', 'Total Sales Value (৳)'),
              ],
              rows,
              total: ['', tr('সর্বমোট =', 'Total ='), tQty.toFixed(2), `৳ ${formatMoney(tAmount)}`],
            },
          ],
        };
      }

      case 7: {
        // Stock Report
        const filtered = products.filter((p) => {
          const matchVendor =
            selectedReportVendor === 'all' ||
            (p.vendor && p.vendor.trim().toLowerCase() === selectedReportVendor.trim().toLowerCase());
          const pGrade = (p.grade || 'A').toUpperCase();
          const matchGrade = selectedReportGrade === 'all' || pGrade === selectedReportGrade.toUpperCase();
          return matchVendor && matchGrade;
        });

        // Grade stats calculation for summary
        const gradeStats = {
          A: { count: 0, box: 0, piece: 0, sft: 0, val: 0 },
          B: { count: 0, box: 0, piece: 0, sft: 0, val: 0 },
          C: { count: 0, box: 0, piece: 0, sft: 0, val: 0 },
        };

        let grandBox = 0;
        let grandPiece = 0;
        let grandSft = 0;
        let grandValue = 0;

        filtered.forEach((p) => {
          const rawG = (p.grade || 'A').toUpperCase();
          const g = rawG === 'B' ? 'B' : rawG === 'C' ? 'C' : 'A';
          const box = p.stockBox || 0;
          const piece = p.stockPiece || 0;
          const sft = p.stockSft || 0;
          const val = p.isTile ? (p.stockSft || 0) * (p.price || 0) : (p.stockPiece || 0) * (p.price || 0);

          gradeStats[g].count += 1;
          gradeStats[g].box += box;
          gradeStats[g].piece += piece;
          gradeStats[g].sft += sft;
          gradeStats[g].val += val;

          grandBox += box;
          grandPiece += piece;
          grandSft += sft;
          grandValue += val;
        });

        const rows: string[][] = filtered.map((p) => {
          const pId = String(p.id);
          const pName = p.name;
          const pSize = p.w && p.h ? `(${p.w}X${p.h})` : '—';
          const pGrade = (p.grade || 'A').toUpperCase();
          const pType = p.category || 'Wall';
          const pSft = p.stockSft ? Number(p.stockSft).toFixed(2).replace(/\.00$/, '') : '0';
          const closingCartoon = `${p.stockBox || 0}|${p.stockPiece || 0}`;

          return [pId, pName, pSize, pGrade, pType, pSft, closingCartoon];
        });

        const supplierDisplay = selectedReportVendor === 'all' ? (availableVendors[0] || 'Aura') : selectedReportVendor;
        const stockDateStr = formatMMDDYYYY(dateFrom || getTodayLocalDateStr());
        const printDateStr = getPrintDateTime();

        return {
          title: tr('স্টক রিপোর্ট (Stock Report)', 'Stock Report'),
          period: `${tr('স্টক তারিখ', 'Stock Date')}: ${stockDateStr}`,
          reportType: 'stock_report',
          supplierName: supplierDisplay,
          stockDate: stockDateStr,
          printDate: printDateStr,
          blocks: [
            {
              heads: [
                'ProductID',
                tr('পণ্য', 'Product'),
                tr('মাপ', 'Size'),
                tr('গ্রেড', 'GradeName'),
                tr('ধরন', 'TypeName'),
                'Stock(Sft)',
                'Closing Cartoon|Pcs',
              ],
              rows,
              total: [
                tr('মোট', 'Total'),
                `${filtered.length} ${tr('টি আইটেম', 'items')}`,
                '',
                selectedReportGrade !== 'all' ? `Grade ${selectedReportGrade}` : tr('সকল গ্রেড', 'All Grades'),
                '',
                grandSft.toFixed(2),
                `${grandBox}|${grandPiece}`,
              ],
            },
          ],
          summary: [
            [tr('সাপ্লায়ার / ভেন্ডর', 'Supplier / Vendor'), supplierDisplay],
            [tr('মোট প্রোডাক্ট', 'Total Products'), `${filtered.length} ${tr('টি', 'items')}`],
            [
              tr('Grade A আইটেম', 'Grade A Items'),
              `${gradeStats.A.count} (${gradeStats.A.box} ${tr('বক্স', 'Box')}, ${gradeStats.A.sft.toFixed(2)} Sft)`,
            ],
            [
              tr('Grade B আইটেম', 'Grade B Items'),
              `${gradeStats.B.count} (${gradeStats.B.box} ${tr('বক্স', 'Box')}, ${gradeStats.B.sft.toFixed(2)} Sft)`,
            ],
            [
              tr('Grade C আইটেম', 'Grade C Items'),
              `${gradeStats.C.count} (${gradeStats.C.box} ${tr('বক্স', 'Box')}, ${gradeStats.C.sft.toFixed(2)} Sft)`,
            ],
            [tr('মোট কার্টন ও পিস স্টক', 'Total Cartoon & Pcs'), `${grandBox} Cartoon | ${grandPiece} Pcs`],
            [tr('মোট স্টক স্কয়ার ফিট (Sft)', 'Total Stock (Sft)'), `${grandSft.toFixed(2)} Sft`],
            [tr('মোট স্টক বিক্রয় মূল্য', 'Total Stock Value'), `৳ ${formatMoney(grandValue)}`],
          ] as Array<[string, string]>,
        };
      }

      case 8: {
        // 9. Dealer Wise Due list
        const dealerMap = new Map<
          string,
          {
            dealerLabel: string;
            items: Array<{ lastPayDate: string; lastPayTs: number; custName: string; due: number }>;
          }
        >();

        const filterDealerLower = selectedDealer.trim().toLowerCase();

        customers.forEach((cust) => {
          const due = StorageService.getCustomerBalance(cust.id);
          if (due <= 0) return;

          // Resolve Deal name from Customer profile, or fall back to customer's latest invoice Deal
          let dealerName = (cust.deal || '').trim();
          const custInvoicesDesc = invoices
            .filter((v) => v.custId === cust.id)
            .sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : b.no - a.no));

          if (!dealerName) {
            const invWithDeal = custInvoicesDesc.find((v) => v.deal && v.deal.trim().length > 0);
            if (invWithDeal) dealerName = invWithDeal.deal.trim();
          }

          if (!dealerName) return;
          if (filterDealerLower && dealerName.toLowerCase() !== filterDealerLower) return;

          // Find latest payment date (from Pay Receipts or paid Invoice)
          let latestDateStr = '';
          let latestTs = 0;

          payments
            .filter((p) => p.custId === cust.id && ((p.amount || 0) > 0 || (p.discount || 0) > 0))
            .forEach((p) => {
              const t = parseLocalDateTime(p.date).getTime();
              if (!isNaN(t) && t >= latestTs) {
                latestTs = t;
                latestDateStr = p.date;
              } else if (!latestDateStr && p.date) {
                latestDateStr = p.date;
              }
            });

          custInvoicesDesc.forEach((inv) => {
            const invPaid = (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0);
            if (invPaid > 0) {
              const t = parseLocalDateTime(inv.date).getTime();
              if (!isNaN(t) && t > latestTs) {
                latestTs = t;
                latestDateStr = inv.date;
              } else if (!latestDateStr && inv.date) {
                latestDateStr = inv.date;
              }
            }
          });

          const key = dealerName.toLowerCase();
          if (!dealerMap.has(key)) {
            dealerMap.set(key, { dealerLabel: dealerName, items: [] });
          }
          dealerMap.get(key)!.items.push({
            lastPayDate: latestDateStr ? formatDDMMYYYY(latestDateStr) : tr('জমা নেই', 'No Payment'),
            lastPayTs: latestTs,
            custName: cust.name,
            due,
          });
        });

        const sortedGroups = Array.from(dealerMap.values()).sort((a, b) =>
          a.dealerLabel.localeCompare(b.dealerLabel)
        );

        let grandTotalDue = 0;
        let totalDueCustomers = 0;

        const blocks: ReportBlock[] = sortedGroups.map((grp) => {
          const sortedItems = [...grp.items].sort((a, b) => b.due - a.due);
          const groupTotal = sortedItems.reduce((s, it) => s + it.due, 0);
          grandTotalDue += groupTotal;
          totalDueCustomers += sortedItems.length;
          return {
            caption: `${tr('ডিলার', 'Dealer')}: ${grp.dealerLabel}`,
            heads: [tr('তারিখ', 'Date'), tr('গ্রাহকের নাম', 'Customer Name'), tr('বকেয়া (৳)', 'Due amount')],
            rows: sortedItems.map((it) => [it.lastPayDate, it.custName, formatMoney(it.due)]),
            total: [
              '',
              `${tr('মোট', 'Total')} (${sortedItems.length} ${tr('জন কাস্টমার', 'customers')}) =`,
              `৳ ${formatMoney(groupTotal)}`,
            ],
          };
        });

        return {
          title: tr('ডিলারভিত্তিক বকেয়া তালিকা', 'Dealer Wise Due List'),
          period: `${tr('তারিখ', 'Date')}: ${fmtDate(getTodayLocalDateStr())}`,
          reportType: 'dealer_due',
          info: [
            selectedDealer
              ? `${tr('নির্বাচিত ডিলার', 'Selected Dealer')}: ${selectedDealer}`
              : tr(
                  `সকল ডিলার (${sortedGroups.length} জন ডিলার, ${totalDueCustomers} জন বাকিদার কাস্টমার)`,
                  `All Dealers (${sortedGroups.length} dealers, ${totalDueCustomers} due customers)`
                ),
          ],
          blocks,
          summary: [
            [tr('মোট ডিলার', 'Total Dealers'), `${sortedGroups.length}`],
            [tr('মোট বাকিদার কাস্টমার', 'Total Due Customers'), `${totalDueCustomers}`],
            [tr('সর্বমোট ডিউ (Total Due)', 'Grand Total Due'), `৳ ${formatMoney(grandTotalDue)}`],
          ] as Array<[string, string]>,
        };
      }

      case 9: {
        // 10. Product Stock History (Challan-wise Stock In & Stock Out ledger)
        const targetProd =
          products.find((p) => p.id === historyProductId) || products[0] || null;

        if (!targetProd) {
          return {
            title: tr('প্রোডাক্ট স্টক হিস্টোরি (Product Stock History)', 'Product Stock History'),
            period: periodText,
            reportType: 'product_history',
            blocks: [],
          };
        }

        const qp = targetProd.qtyPack || 0;
        const sp = targetProd.sftPack || 0;
        const isTileWithPack = Boolean(targetProd.isTile && qp > 0);

        const formatBoxPieceText = (b: number, pc: number) => {
          if (targetProd.isTile) {
            return `${b} ${tr('বক্স', 'Box')} ${pc > 0 ? `${formatQty(pc)} ${tr('পিস', 'Pcs')}` : ''}`.trim();
          }
          return `${formatQty(pc)} ${tr('পিস', 'Pcs')}${b > 0 ? ` (${b} Box)` : ''}`;
        };

        const pcsToBoxPieceSft = (totalPcs: number, fallbackSft: number) => {
          if (isTileWithPack) {
            const safePcs = Math.max(0, totalPcs);
            const b = Math.floor(safePcs / qp);
            const pc = Math.round((safePcs - b * qp) * 100) / 100;
            const sft =
              sp > 0
                ? Math.round(safePcs * (sp / qp) * 100) / 100
                : Math.round(Math.max(0, fallbackSft) * 100) / 100;
            return { box: b, piece: pc, sft };
          }
          return {
            box: 0,
            piece: Math.round(Math.max(0, totalPcs) * 100) / 100,
            sft: Math.round(Math.max(0, fallbackSft) * 100) / 100,
          };
        };

        interface RawEvent {
          kind: 'IN' | 'OUT';
          ts: number;
          dateOnly: string;
          dateDisplay: string;
          recId: number;
          challanRef: string;
          party: string;
          note: string;
          box: number;
          piece: number;
          sft: number;
          deltaPcs: number;
          deltaSft: number;
        }

        const rawEvents: RawEvent[] = [];

        const formatDateTimePretty = (rawDate: string) => {
          if (!rawDate) return '—';
          const datePart = rawDate.slice(0, 10);
          const timePart = rawDate.length > 10 ? rawDate.slice(11, 16) : '';
          const dFormatted = tr(formatDateBangla(datePart), formatDDMMYYYY(datePart));
          return timePart ? `${dFormatted} (${timePart})` : dFormatted;
        };

        stockInRecords.forEach((rec) => {
          rec.items.forEach((it) => {
            if (it.productId !== targetProd.id) return;
            const b = it.box || 0;
            const pc = it.piece || 0;
            const pcs = isTileWithPack ? b * qp + pc : pc > 0 ? pc : b;
            const calcSft =
              isTileWithPack && sp > 0
                ? Math.round(pcs * (sp / qp) * 100) / 100
                : Math.round((it.sft || 0) * 100) / 100;
            const dStr = rec.date || '';
            const ts = parseLocalDateTime(dStr).getTime();
            const refParts: string[] = [];
            if (rec.vendorChallanNo) refParts.push(`${tr('ভেন্ডর চালান', 'Vendor Challan')}: ${rec.vendorChallanNo}`);
            if (rec.referenceNo) refParts.push(`${tr('রেফ', 'Ref')}: ${rec.referenceNo}`);
            if (refParts.length === 0) refParts.push(`Stock-In #${rec.id}`);

            rawEvents.push({
              kind: 'IN',
              ts: isNaN(ts) ? 0 : ts,
              dateOnly: dStr.slice(0, 10),
              dateDisplay: formatDateTimePretty(dStr),
              recId: rec.id,
              challanRef: refParts.join(' | '),
              party: `${rec.vendorName || '—'}${rec.receivedBy ? ` (${rec.receivedBy})` : ''}`,
              note: rec.note || '',
              box: b,
              piece: pc,
              sft: calcSft,
              deltaPcs: pcs,
              deltaSft: calcSft,
            });
          });
        });

        deliveryChallans.forEach((ch) => {
          ch.items.forEach((it) => {
            if (it.productId !== targetProd.id) return;
            const b = it.box || 0;
            const pc = it.piece || 0;
            const pcs = isTileWithPack ? b * qp + pc : pc > 0 ? pc : b;
            const calcSft =
              isTileWithPack && sp > 0
                ? Math.round(pcs * (sp / qp) * 100) / 100
                : Math.round((it.sft || 0) * 100) / 100;
            const dStr = ch.date || '';
            const ts = parseLocalDateTime(dStr).getTime();
            const challanLabel =
              ch.outType === 'manual' || ch.invoiceNo === 0
                ? `${tr('ম্যানুয়াল আউট', 'Manual Out')}: ${ch.manualRefNo || ch.challanNo}${
                    ch.referenceNo ? ` (${tr('রেফ', 'Ref')}: ${ch.referenceNo})` : ''
                  }`
                : `${tr('চালান', 'Challan')}: ${ch.challanNo}${ch.invoiceNo > 0 ? ` | ${tr('ইনভয়েস', 'Inv')} #${ch.invoiceNo}` : ''}`;

            rawEvents.push({
              kind: 'OUT',
              ts: isNaN(ts) ? 0 : ts,
              dateOnly: dStr.slice(0, 10),
              dateDisplay: formatDateTimePretty(dStr),
              recId: ch.id,
              challanRef: challanLabel,
              party: `${ch.custName || '—'}${ch.deal ? ` • ${ch.deal}` : ''}`,
              note: ch.note || (ch.vehicleNo ? `${tr('গাড়ি', 'Vehicle')}: ${ch.vehicleNo}` : ''),
              box: b,
              piece: pc,
              sft: calcSft,
              deltaPcs: -pcs,
              deltaSft: -calcSft,
            });
          });
        });

        // Sort chronologically (IN before OUT if exact same timestamp)
        rawEvents.sort((a, b) => {
          if (a.ts !== b.ts) return a.ts - b.ts;
          if (a.kind !== b.kind) return a.kind === 'IN' ? -1 : 1;
          return a.recId - b.recId;
        });

        // Infer any opening / unlogged stock so running balance reconciles with live stock
        const allInPcs = rawEvents.filter((e) => e.kind === 'IN').reduce((s, e) => s + e.deltaPcs, 0);
        const allOutPcs = rawEvents.filter((e) => e.kind === 'OUT').reduce((s, e) => s + Math.abs(e.deltaPcs), 0);
        const netTrackedPcs = allInPcs - allOutPcs;
        const livePcs = isTileWithPack
          ? (targetProd.stockBox || 0) * qp + (targetProd.stockPiece || 0)
          : (targetProd.stockPiece || 0) > 0
          ? targetProd.stockPiece || 0
          : targetProd.stockBox || 0;
        const inferredOpeningPcs = livePcs - netTrackedPcs;
        const baseOpeningPcs = inferredOpeningPcs > 0 ? inferredOpeningPcs : 0;
        const baseOpeningSft =
          baseOpeningPcs > 0
            ? isTileWithPack && sp > 0
              ? Math.round(baseOpeningPcs * (sp / qp) * 100) / 100
              : Math.max(0, Math.round(((targetProd.stockSft || 0) - rawEvents.reduce((s, e) => s + e.deltaSft, 0)) * 100) / 100)
            : 0;

        let runningPcs = baseOpeningPcs;
        let runningSft = baseOpeningSft;

        const movements: ProductHistoryMovementRow[] = [];
        let sl = 1;

        // If showing all dates and there is opening/manual stock, show Opening row
        if (historyShowAllDates && baseOpeningPcs > 0 && historyFilterType === 'all') {
          const openConv = pcsToBoxPieceSft(runningPcs, runningSft);
          movements.push({
            sl: sl++,
            dateStr: tr('প্রারম্ভিক', 'Opening'),
            type: 'OPENING',
            challanRef: tr('প্রারম্ভিক / সমন্বয়কৃত স্টক', 'Opening / Manual Stock'),
            party: '—',
            inBoxPiece: formatBoxPieceText(openConv.box, openConv.piece),
            inSft: targetProd.isTile ? `${openConv.sft.toFixed(2)}` : '—',
            outBoxPiece: '—',
            outSft: '—',
            balBoxPiece: `${openConv.box}|${formatQty(openConv.piece)}`,
            balSft: targetProd.isTile ? `${openConv.sft.toFixed(2)} Sft` : `${formatQty(openConv.piece)} Pcs`,
          });
        }

        // Accumulate events before dateFrom if date filter is active
        let preRangeAdded = false;
        let rangeInPcs = 0;
        let rangeInSft = 0;
        let rangeInCount = 0;
        let rangeOutPcs = 0;
        let rangeOutSft = 0;
        let rangeOutCount = 0;

        rawEvents.forEach((ev) => {
          const isBeforeRange = !historyShowAllDates && dateFrom && ev.dateOnly < dateFrom;
          const isAfterRange = !historyShowAllDates && dateTo && ev.dateOnly > dateTo;

          if (isBeforeRange) {
            runningPcs = Math.max(0, runningPcs + ev.deltaPcs);
            runningSft = Math.max(0, Math.round((runningSft + ev.deltaSft) * 100) / 100);
            return;
          }

          if (!historyShowAllDates && !preRangeAdded && (runningPcs > 0 || baseOpeningPcs > 0)) {
            preRangeAdded = true;
            const openConv = pcsToBoxPieceSft(runningPcs, runningSft);
            if (historyFilterType === 'all') {
              movements.push({
                sl: sl++,
                dateStr: tr(formatDateBangla(dateFrom), formatDDMMYYYY(dateFrom)),
                type: 'OPENING',
                challanRef: tr(`${formatDDMMYYYY(dateFrom)} এর পূর্বের স্থিতি`, `Opening Balance before ${formatDDMMYYYY(dateFrom)}`),
                party: '—',
                inBoxPiece: formatBoxPieceText(openConv.box, openConv.piece),
                inSft: targetProd.isTile ? `${openConv.sft.toFixed(2)}` : '—',
                outBoxPiece: '—',
                outSft: '—',
                balBoxPiece: `${openConv.box}|${formatQty(openConv.piece)}`,
                balSft: targetProd.isTile ? `${openConv.sft.toFixed(2)} Sft` : `${formatQty(openConv.piece)} Pcs`,
              });
            }
          }

          if (isAfterRange) return;

          runningPcs = Math.max(0, runningPcs + ev.deltaPcs);
          runningSft = Math.max(0, Math.round((runningSft + ev.deltaSft) * 100) / 100);
          const balConv = pcsToBoxPieceSft(runningPcs, runningSft);

          if (ev.kind === 'IN') {
            rangeInPcs += ev.deltaPcs;
            rangeInSft += ev.deltaSft;
            rangeInCount += 1;
          } else {
            rangeOutPcs += Math.abs(ev.deltaPcs);
            rangeOutSft += Math.abs(ev.deltaSft);
            rangeOutCount += 1;
          }

          if (historyFilterType !== 'all' && historyFilterType !== ev.kind) {
            return;
          }

          movements.push({
            sl: sl++,
            dateStr: ev.dateDisplay,
            type: ev.kind,
            challanRef: ev.challanRef,
            party: ev.party,
            note: ev.note,
            inBoxPiece: ev.kind === 'IN' ? formatBoxPieceText(ev.box, ev.piece) : '—',
            inSft: ev.kind === 'IN' ? (targetProd.isTile ? `+${ev.sft.toFixed(2)}` : `+${formatQty(ev.piece)}`) : '—',
            outBoxPiece: ev.kind === 'OUT' ? formatBoxPieceText(ev.box, ev.piece) : '—',
            outSft: ev.kind === 'OUT' ? (targetProd.isTile ? `-${ev.sft.toFixed(2)}` : `-${formatQty(ev.piece)}`) : '—',
            balBoxPiece: targetProd.isTile
              ? `${balConv.box} ${tr('বক্স', 'Box')}${balConv.piece > 0 ? ` ${formatQty(balConv.piece)} ${tr('পিস', 'Pcs')}` : ''}`
              : `${formatQty(balConv.piece)} ${tr('পিস', 'Pcs')}`,
            balSft: targetProd.isTile ? `${balConv.sft.toFixed(2)} Sft` : `${formatQty(balConv.piece)} Pcs`,
          });
        });

        const totalInConv = pcsToBoxPieceSft(rangeInPcs, rangeInSft);
        const totalOutConv = pcsToBoxPieceSft(rangeOutPcs, rangeOutSft);
        const closingConv = pcsToBoxPieceSft(runningPcs, runningSft);

        const totalInBoxPieceStr = formatBoxPieceText(totalInConv.box, totalInConv.piece);
        const totalOutBoxPieceStr = formatBoxPieceText(totalOutConv.box, totalOutConv.piece);
        const closingBoxPieceStr = formatBoxPieceText(closingConv.box, closingConv.piece);
        const liveBoxPieceStr = formatBoxPieceText(targetProd.stockBox || 0, targetProd.stockPiece || 0);

        const tableRows: string[][] = movements.map((m) => [
          String(m.sl),
          m.dateStr,
          m.type === 'IN' ? tr('স্টক ইন (+)', 'Stock In (+)') : m.type === 'OUT' ? tr('আউট (-)', 'Stock Out (-)') : tr('প্রারম্ভিক', 'Opening'),
          `${m.challanRef} (${m.party})`,
          m.type === 'IN' || m.type === 'OPENING' ? `${m.inBoxPiece}${targetProd.isTile ? ` | ${m.inSft} Sft` : ''}` : '—',
          m.type === 'OUT' ? `${m.outBoxPiece}${targetProd.isTile ? ` | ${m.outSft} Sft` : ''}` : '—',
          `${m.balBoxPiece} | ${m.balSft}`,
        ]);

        const metaObj: ProductHistoryMeta = {
          product: targetProd,
          totalInBoxPiece: totalInBoxPieceStr,
          totalInSft: targetProd.isTile ? `${rangeInSft.toFixed(2)} Sft` : `${formatQty(totalInConv.piece)} Pcs`,
          totalInCount: rangeInCount,
          totalOutBoxPiece: totalOutBoxPieceStr,
          totalOutSft: targetProd.isTile ? `${rangeOutSft.toFixed(2)} Sft` : `${formatQty(totalOutConv.piece)} Pcs`,
          totalOutCount: rangeOutCount,
          closingBoxPiece: closingBoxPieceStr,
          closingSft: targetProd.isTile ? `${closingConv.sft.toFixed(2)} Sft` : `${formatQty(closingConv.piece)} Pcs`,
          liveBoxPiece: liveBoxPieceStr,
          liveSft: targetProd.isTile ? `${(targetProd.stockSft || 0).toFixed(2)} Sft` : `${formatQty(targetProd.stockPiece || 0)} Pcs`,
          movements,
        };

        return {
          title: tr('প্রোডাক্ট স্টক হিস্টোরি খতিয়ান (Product Stock History)', 'Product Stock History Ledger'),
          period: historyShowAllDates ? tr('সকল তারিখের সম্পূর্ণ হিস্টোরি', 'All Dates (Complete History)') : periodText,
          reportType: 'product_history',
          productHistoryMeta: metaObj,
          info: [
            `${tr('পণ্য', 'Product')}: ${targetProd.name} (PID: ${targetProd.id} | ${tr('কোড', 'Code')}: ${targetProd.code})`,
            `${tr('ব্র্যান্ড/ভেন্ডর', 'Vendor')}: ${targetProd.vendor || '—'} | ${tr('ক্যাটাগরি', 'Category')}: ${targetProd.category || '—'} | ${tr('গ্রেড', 'Grade')}: ${targetProd.grade || 'A'}${targetProd.isTile ? ` | ${tr('মাপ', 'Size')}: ${targetProd.w}x${targetProd.h}" (${targetProd.qtyPack} Pcs / ${targetProd.sftPack} Sft per Box)` : ''}`,
          ],
          blocks: [
            {
              heads: [
                'SL',
                tr('তারিখ ও সময়', 'Date & Time'),
                tr('ধরন', 'Type'),
                tr('চালান / রেফারেন্স ও পার্টি', 'Challan / Ref & Party'),
                tr('স্টক ইন (+) বক্স / Sft', 'Stock In (+) Box / Sft'),
                tr('মাইনাস (-) বক্স / Sft', 'Out (-) Box / Sft'),
                tr('অবশিষ্ট মোট (বক্স ও Sft)', 'Running Balance (Box & Sft)'),
              ],
              rows: tableRows,
              total: [
                '',
                '',
                '',
                tr('সর্বমোট হিসাব =', 'Grand Total ='),
                `+${totalInBoxPieceStr}${targetProd.isTile ? ` (${rangeInSft.toFixed(2)} Sft)` : ''}`,
                `-${totalOutBoxPieceStr}${targetProd.isTile ? ` (${rangeOutSft.toFixed(2)} Sft)` : ''}`,
                `${closingBoxPieceStr}${targetProd.isTile ? ` (${closingConv.sft.toFixed(2)} Sft)` : ''}`,
              ],
            },
          ],
          summary: [
            [tr('মোট স্টক ইন (+)', 'Total Stock In (+)'), `${totalInBoxPieceStr} (${rangeInSft.toFixed(2)} Sft) — ${rangeInCount} ${tr('টি চালান', 'challans')}`],
            [tr('মোট চালান আউট (-)', 'Total Stock Out (-)'), `${totalOutBoxPieceStr} (${rangeOutSft.toFixed(2)} Sft) — ${rangeOutCount} ${tr('টি চালান', 'challans')}`],
            [tr('বর্তমান লাইভ স্টক', 'Current Live Stock'), `${liveBoxPieceStr} (${(targetProd.stockSft || 0).toFixed(2)} Sft)`],
          ] as Array<[string, string]>,
        };
      }

      default:
        return null;
    }
  };

  const reportData = generateReportData();

  return (
    <div className="flex flex-col lg:flex-row min-h-[calc(100vh-85px)] lg:h-[calc(100vh-85px)] bg-slate-100 lg:overflow-hidden text-xs">
      {/* Left Control Column */}
      <div className="w-full lg:w-[320px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-300 flex flex-col lg:overflow-y-auto p-3 sm:p-4 space-y-4">
        <div>
          <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5 pb-2 border-b border-slate-200">
            <BarChart3 className="w-4 h-4 text-emerald-700" />
            {tr('রিপোর্ট নির্বাচন', 'Select Report')}
          </h3>
          <div className="space-y-1 mt-2">
            {reportOptions.map((r) => (
              <button
                key={r.id}
                onClick={() => setSelectedReportId(r.id)}
                className={`w-full text-left p-2 rounded transition cursor-pointer ${
                  selectedReportId === r.id
                    ? 'bg-emerald-700 text-white font-bold shadow-xs'
                    : 'hover:bg-slate-100 text-slate-800'
                }`}
              >
                <div className="font-semibold">{r.title}</div>
                <div className={`text-[10px] ${selectedReportId === r.id ? 'text-emerald-100' : 'text-slate-500'}`}>
                  {r.desc}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Date Range */}
        <div className={`bg-slate-50 p-3 rounded border border-slate-200 space-y-2 ${selectedReportId === 9 && historyShowAllDates ? 'opacity-50' : ''}`}>
          <div className="flex items-center justify-between">
            <label className="font-bold text-slate-700 block">{tr('তারিখের সীমা :', 'Date Range :')}</label>
            {selectedReportId === 9 && historyShowAllDates && (
              <span className="text-[10px] font-semibold text-emerald-700">{tr('সব তারিখ চালু', 'All Dates On')}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="w-10 text-slate-500 font-medium">{tr('হতে:', 'From:')}</span>
            <input
              type="date"
              value={dateFrom}
              disabled={selectedReportId === 9 && historyShowAllDates}
              onChange={(e) => setDateFrom(e.target.value)}
              className="flex-1 bg-white border border-slate-300 rounded px-2 py-1 font-mono text-[11px] disabled:bg-slate-100"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="w-10 text-slate-500 font-medium">{tr('পর্যন্ত:', 'To:')}</span>
            <input
              type="date"
              value={dateTo}
              disabled={selectedReportId === 9 && historyShowAllDates}
              onChange={(e) => setDateTo(e.target.value)}
              className="flex-1 bg-white border border-slate-300 rounded px-2 py-1 font-mono text-[11px] disabled:bg-slate-100"
            />
          </div>
        </div>

        {/* Dynamic Selectors depending on Report */}
        {selectedReportId === 2 && (
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">{tr('গ্রাহক নির্বাচন :', 'Select Customer :')}</label>
            <select
              value={selectedCustomerId || ''}
              onChange={(e) => setSelectedCustomerId(Number(e.target.value))}
              className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-slate-900 font-medium"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>
          </div>
        )}

        {(selectedReportId === 3 || selectedReportId === 6) && (
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">{tr('পণ্য নির্বাচন :', 'Select Product :')}</label>
            <select
              value={selectedProductId || ''}
              onChange={(e) => setSelectedProductId(e.target.value ? Number(e.target.value) : null)}
              className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-slate-900 font-medium"
            >
              <option value="">{tr('(সব পণ্য)', '(All Products)')}</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {selectedReportId === 4 && (
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">{tr('হিসাবের ধরন :', 'Account Type :')}</label>
            <select
              value={selectedAccountType}
              onChange={(e) => setSelectedAccountType(Number(e.target.value))}
              className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-slate-900 font-medium"
            >
              <option value={0}>{tr('সকল লেনদেন', 'All Transactions')}</option>
              <option value={1}>{tr('নগদ (সম্পূর্ণ পরিশোধ)', 'Cash (Full Paid)')}</option>
              <option value={2}>{tr('বাকি (বকেয়া আছে)', 'Credit (Has Due)')}</option>
            </select>
          </div>
        )}

        {(selectedReportId === 5 || selectedReportId === 8) && (
          <div className="space-y-1">
            <label className="font-bold text-slate-700 block">{tr('ডিলার / রেফারেন্স :', 'Dealer / Reference :')}</label>
            <select
              value={selectedDealer}
              onChange={(e) => setSelectedDealer(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-slate-900 font-medium"
            >
              <option value="">
                {selectedReportId === 8
                  ? tr('-- সকল ডিলার --', '-- All Dealers --')
                  : tr('-- ডিলার বাছুন --', '-- Select Dealer --')}
              </option>
              {distinctDealers.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        )}

        {selectedReportId === 7 && (
          <div className="space-y-3 bg-slate-50 p-3 rounded border border-slate-200">
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block text-xs">{tr('সরবরাহকারী / ভেন্ডর :', 'Supplier :')}</label>
              <select
                value={selectedReportVendor}
                onChange={(e) => setSelectedReportVendor(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-slate-900 font-semibold"
              >
                <option value="all">{tr('-- সকল ভেন্ডর --', '-- All Suppliers / Vendors --')}</option>
                {availableVendors.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block text-xs">{tr('তারিখ থেকে :', 'From :')}</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 font-mono text-[11px]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                // Trigger refresh / re-render
                setSelectedReportId(7);
              }}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded shadow-xs cursor-pointer text-xs flex items-center justify-center gap-1.5"
            >
              {tr('রিপোর্ট দেখুন', 'Submit')}
            </button>

            <div className="space-y-1 pt-1 border-t border-slate-200">
              <label className="font-bold text-slate-700 block text-[11px]">{tr('ফিল্টার গ্রেড :', 'Grade Filter :')}</label>
              <div className="grid grid-cols-4 gap-1">
                {[
                  { id: 'all', label: tr('সকল', 'All'), color: 'bg-slate-700' },
                  { id: 'A', label: 'Grade A', color: 'bg-emerald-700' },
                  { id: 'B', label: 'Grade B', color: 'bg-amber-700' },
                  { id: 'C', label: 'Grade C', color: 'bg-rose-700' },
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedReportGrade(g.id)}
                    className={`py-1 px-1.5 rounded text-[11px] font-bold text-center cursor-pointer transition ${
                      selectedReportGrade === g.id
                        ? `${g.color} text-white shadow-xs`
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {selectedReportId === 9 && (
          <div className="space-y-3 bg-emerald-50/70 p-3 rounded border border-emerald-200">
            <div className="space-y-1">
              <label className="font-bold text-emerald-900 flex items-center gap-1.5 text-xs">
                <History className="w-3.5 h-3.5 text-emerald-700" />
                {tr('প্রোডাক্ট খুঁজুন / বাছুন :', 'Search / Select Product :')}
              </label>
              <ProductSearchSelect
                products={products}
                selectedProductId={historyProductId}
                onSelectProduct={(p) => setHistoryProductId(p ? p.id : null)}
                placeholder={tr('কোড বা নাম লিখুন (যেমন: DR3060-033K)...', 'Type code or name (e.g. DR3060-033K)...')}
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={historyShowAllDates}
                onChange={(e) => setHistoryShowAllDates(e.target.checked)}
                className="accent-emerald-700 w-3.5 h-3.5"
              />
              <span>{tr('সকল তারিখের সম্পূর্ণ হিস্টোরি দেখুন', 'Show All Dates (Complete History)')}</span>
            </label>

            <div className="space-y-1 pt-1 border-t border-emerald-200/70">
              <label className="font-bold text-slate-700 block text-[11px]">{tr('লেনদেনের ধরন ফিল্টার :', 'Filter Movement Type :')}</label>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { id: 'all' as const, label: tr('সবগুলো', 'All'), active: 'bg-slate-800 text-white' },
                  { id: 'IN' as const, label: tr('স্টক ইন (+)', 'In (+)'), active: 'bg-emerald-700 text-white' },
                  { id: 'OUT' as const, label: tr('আউট (-)', 'Out (-)'), active: 'bg-rose-700 text-white' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setHistoryFilterType(opt.id)}
                    className={`py-1 px-1.5 rounded text-[11px] font-bold text-center cursor-pointer transition ${
                      historyFilterType === opt.id
                        ? `${opt.active} shadow-xs`
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {productsWithActivity.length > 0 && (
              <div className="space-y-1 pt-1 border-t border-emerald-200/70">
                <label className="font-bold text-slate-700 block text-[11px]">
                  {tr(`স্টক লেনদেনযুক্ত পণ্য (${productsWithActivity.length} টি) :`, `Products with Stock Activity (${productsWithActivity.length}) :`)}
                </label>
                <div className="max-h-48 overflow-y-auto space-y-1 pr-0.5">
                  {productsWithActivity.slice(0, 40).map(({ product: p, inCount, outCount }) => {
                    const isActive = p.id === historyProductId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setHistoryProductId(p.id)}
                        className={`w-full text-left px-2 py-1.5 rounded border text-[11px] transition cursor-pointer ${
                          isActive
                            ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                            : 'bg-white border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/50 text-slate-800'
                        }`}
                      >
                        <div className="font-bold truncate">{p.code} — {p.name}</div>
                        <div className={`flex items-center justify-between text-[10px] font-mono mt-0.5 ${isActive ? 'text-emerald-100' : 'text-slate-500'}`}>
                          <span>+{inCount} In / -{outCount} Out</span>
                          <span>{p.stockBox || 0}B {p.stockPiece || 0}P | {(p.stockSft || 0).toFixed(1)} Sft</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            onClick={handlePrintReport}
            className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded shadow-sm transition cursor-pointer flex items-center justify-center gap-2 text-xs active:scale-95"
          >
            <Printer className="w-4 h-4" />
            {tr('প্রিন্ট করুন', 'Print')}
          </button>
          <button
            onClick={() => {
              if (reportData) onOpenPrintModal(reportData);
            }}
            className="w-full py-2.5 px-2 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5 text-xs"
          >
            {tr('প্রিভিউ মোডাল', 'Preview Modal')}
          </button>
        </div>
      </div>

      {/* Right Canvas: Live Preview */}
      <div className="flex-1 flex flex-col min-w-0 lg:overflow-hidden bg-slate-200">
        {/* Top Zoom & Print Bar */}
        <div className="bg-slate-800 text-white px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700">
          <span className="font-bold text-xs truncate">{reportData?.title}</span>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setZoomScale((z) => Math.max(0.5, z - 0.1))}
              className="p-1 hover:bg-slate-700 rounded text-slate-300 cursor-pointer"
              title={tr('ছোট করুন', 'Zoom Out')}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="font-mono text-[11px] text-slate-300">{Math.round(zoomScale * 100)}%</span>
            <button
              onClick={() => setZoomScale((z) => Math.min(2.0, z + 0.1))}
              className="p-1 hover:bg-slate-700 rounded text-slate-300 cursor-pointer"
              title={tr('বড় করুন', 'Zoom In')}
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoomScale(1)}
              className="p-1 hover:bg-slate-700 rounded text-slate-300 cursor-pointer"
              title={tr('স্বাভাবিক মাপ', 'Fit Normal')}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handlePrintReport}
              className="ml-1 sm:ml-3 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold text-xs cursor-pointer flex items-center gap-1.5 shadow-xs active:scale-95"
            >
              <Printer className="w-3.5 h-3.5" />
              {tr('প্রিন্ট করুন', 'Print')}
            </button>
          </div>
        </div>

        {/* Action feedback banner */}
        {statusNotice && (
          <div className="bg-emerald-700 text-white px-4 py-2 text-xs font-medium flex items-center justify-between border-b border-emerald-800 shadow-inner">
            <span>{statusNotice}</span>
            <button
              onClick={() => setStatusNotice('')}
              className="text-emerald-200 hover:text-white font-bold ml-3 text-xs cursor-pointer px-1.5 py-0.5 rounded hover:bg-emerald-800"
            >
              ✕ {tr('বন্ধ করুন', 'Close')}
            </button>
          </div>
        )}

        {/* Paper Container */}
        <div className="flex-1 overflow-auto p-2 sm:p-6 flex justify-start sm:justify-center">
          <div
            ref={reportPaperRef}
            style={{ transform: `scale(${zoomScale})`, transformOrigin: 'top center' }}
            className="bg-white p-4 sm:p-8 w-full min-w-[640px] sm:min-w-0 max-w-[850px] shadow-lg rounded-sm border border-slate-300 text-slate-900 transition-transform duration-100"
          >
            {/* 1. CUSTOMER TRANSACTION DETAIL VIEW */}
            {reportData?.reportType === 'customer_transaction' ? (
              <div>
                <div className="text-center pb-2">
                  <h1 className="text-2xl font-black uppercase tracking-wider text-slate-900">{shop.name}</h1>
                  <p className="text-xs font-semibold text-slate-700 mt-0.5">{shop.address}</p>
                  <p className="text-xs font-semibold text-slate-700">{shop.phones}</p>

                  <div className="my-3 flex justify-center">
                    <div className="border border-slate-900 px-6 py-1 text-sm font-bold text-slate-900">
                      {tr('ক্রেতার লেনদেন বিবরণী (Transaction Detail)', 'Customer Transaction Detail')}
                    </div>
                  </div>
                </div>

                <div className="text-xs font-bold text-slate-900 mb-2 font-mono">
                  {reportData.customerHeader}
                </div>

                {reportData.blocks.map((block, bIdx) => (
                  <div key={bIdx} className="mb-4">
                    <table className="w-full text-xs border-collapse border border-slate-900">
                      <thead className="bg-white text-slate-900 font-bold border-b border-slate-900">
                        <tr>
                          {block.heads.map((h, hIdx) => (
                            <th
                              key={hIdx}
                              className={`border border-slate-900 p-1.5 ${
                                hIdx === 0
                                  ? 'text-center w-10'
                                  : hIdx === 5 || hIdx === 6
                                  ? 'text-right'
                                  : 'text-left'
                              }`}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {block.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="border-b border-slate-400 hover:bg-slate-50">
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`border border-slate-400 p-1.5 ${
                                  cIdx === 0
                                    ? 'text-center font-mono w-10'
                                    : cIdx === 5 || cIdx === 6
                                    ? 'text-right font-mono'
                                    : 'text-left'
                                }`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}

                {/* Right Bottom Summary */}
                {reportData.totalsRight && (
                  <div className="flex justify-end mt-4">
                    <div className="w-64 font-mono text-xs">
                      <div className="flex justify-between py-1 font-bold text-slate-800">
                        <span>{tr('সর্বমোট ডে.', 'Total Debit')}</span>
                        <span>{reportData.totalsRight.debit}</span>
                      </div>
                      <div className="flex justify-between py-1 font-bold text-slate-800">
                        <span>{tr('সর্বমোট ক্রে.', 'Total Credit')}</span>
                        <span>{reportData.totalsRight.credit}</span>
                      </div>
                      <div className="border-t border-slate-900 my-1"></div>
                      <div className="flex justify-between py-1 font-black text-sm text-red-600">
                        <span>{tr('মোট বকেয়া', 'Total Due')}</span>
                        <span>{reportData.totalsRight.due}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : reportData?.reportType === 'stock_report' ? (
              /* 2. STOCK REPORT VIEW */
              <div>
                <div className="text-center pb-1">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">{shop.name}</h1>
                  <p className="text-xs font-semibold text-slate-700 mt-0.5">{shop.address}</p>
                  <h2 className="text-base font-bold text-slate-900 mt-2">{reportData.supplierName}</h2>
                  <p className="text-xs text-slate-600">{tr('স্টক তারিখ:', 'Stock Date:')} {reportData.stockDate}</p>
                </div>

                <div className="flex justify-end text-[11px] text-slate-700 font-mono mb-1">
                  | {tr('প্রিন্ট সময়:', 'Print Date :')} {reportData.printDate}
                </div>

                {reportData.blocks.map((block, bIdx) => (
                  <div key={bIdx} className="mb-4">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b-2 border-slate-800 text-slate-900 font-bold text-left">
                          {block.heads.map((h, hIdx) => (
                            <th
                              key={hIdx}
                              className={`py-1.5 px-2 ${
                                hIdx === 3
                                  ? 'text-center'
                                  : 'text-left'
                              }`}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {block.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-slate-50">
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`py-1.5 px-2 ${
                                  cIdx === 0
                                    ? 'text-left font-mono font-medium text-slate-800'
                                    : cIdx === 3
                                    ? 'text-center font-bold text-slate-800'
                                    : 'text-left'
                                }`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                        {block.total && (
                          <tr className="font-bold border-t-2 border-slate-800 bg-slate-50">
                            {block.total.map((tCell, tIdx) => (
                              <td
                                key={tIdx}
                                className={`py-1.5 px-2 ${tIdx === 3 ? 'text-center' : 'text-left'}`}
                              >
                                {tCell}
                              </td>
                            ))}
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                ))}

                {/* Stock Summary Box */}
                {reportData.summary && (
                  <div className="flex justify-end mt-4">
                    <div className="w-80 border border-slate-300 rounded p-2.5 bg-slate-50 text-xs font-mono space-y-1">
                      {reportData.summary.map(([label, val], sIdx) => (
                        <div key={sIdx} className="flex justify-between border-b border-slate-200 pb-1">
                          <span className="font-medium text-slate-600">{label}:</span>
                          <span className="font-bold text-slate-900">{val}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : reportData?.reportType === 'product_history' && reportData.productHistoryMeta ? (
              /* 3. PRODUCT STOCK HISTORY LEDGER VIEW */
              (() => {
                const meta = reportData.productHistoryMeta!;
                const prod = meta.product;
                return (
                  <div>
                    <div className="border-b-2 border-slate-800 pb-3 mb-4 text-center">
                      <h2 className="text-2xl font-bold tracking-tight text-slate-900">{shop.name}</h2>
                      <p className="text-xs text-slate-600 mt-0.5">{shop.address}</p>
                      <p className="text-xs text-slate-600">{tr('ফোন:', 'Phone:')} {shop.phones}</p>
                      <div className="mt-3">
                        <h3 className="text-base font-bold uppercase tracking-wider text-emerald-900 border-b-2 border-emerald-700 inline-block px-4 pb-0.5">
                          {reportData.title}
                        </h3>
                        <p className="text-xs text-slate-600 font-semibold mt-1">{reportData.period}</p>
                      </div>
                    </div>

                    {/* Product Spec Banner */}
                    <div className="mb-3 p-3 bg-slate-50 border border-slate-300 rounded flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Package className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span className="font-mono font-bold bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded">
                            {prod.code}
                          </span>
                          <span className="font-bold text-sm text-slate-900">{prod.name}</span>
                          <span className="text-[11px] font-mono text-slate-500">PID #{prod.id}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-3 gap-y-0.5">
                          <span><strong>{tr('ক্যাটাগরি:', 'Category:')}</strong> {prod.category || '—'}</span>
                          <span><strong>{tr('ভেন্ডর:', 'Vendor:')}</strong> {prod.vendor || '—'}</span>
                          <span><strong>{tr('গ্রেড:', 'Grade:')}</strong> {prod.grade || 'A'}</span>
                          {prod.isTile && (
                            <span className="font-mono">
                              <strong>{tr('সাইজ/প্যাক:', 'Size/Pack:')}</strong> {prod.w}x{prod.h}" ({prod.qtyPack} Pcs | {prod.sftPack} Sft/Box)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 3 Summary KPI Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-4">
                      <div className="border border-emerald-300 bg-emerald-50 rounded p-2.5">
                        <div className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                          <ArrowDownCircle className="w-3.5 h-3.5" />
                          {tr('মোট স্টক ইন (+)', 'Total Stock In (+)')} ({meta.totalInCount} {tr('টি চালান', 'challans')})
                        </div>
                        <div className="font-mono font-black text-sm text-emerald-900 mt-1">
                          +{meta.totalInBoxPiece}
                        </div>
                        {prod.isTile && (
                          <div className="font-mono text-xs font-bold text-emerald-700">
                            +{meta.totalInSft}
                          </div>
                        )}
                      </div>

                      <div className="border border-rose-300 bg-rose-50 rounded p-2.5">
                        <div className="text-[11px] font-bold text-rose-800 flex items-center gap-1">
                          <ArrowUpCircle className="w-3.5 h-3.5" />
                          {tr('মোট চালান আউট (-)', 'Total Delivered Out (-)')} ({meta.totalOutCount} {tr('টি চালান', 'challans')})
                        </div>
                        <div className="font-mono font-black text-sm text-rose-900 mt-1">
                          -{meta.totalOutBoxPiece}
                        </div>
                        {prod.isTile && (
                          <div className="font-mono text-xs font-bold text-rose-700">
                            -{meta.totalOutSft}
                          </div>
                        )}
                      </div>

                      <div className="border border-blue-300 bg-blue-50 rounded p-2.5">
                        <div className="text-[11px] font-bold text-blue-800">
                          {tr('বর্তমান অবশিষ্ট স্টক (Current Stock)', 'Current Closing Stock')}
                        </div>
                        <div className="font-mono font-black text-sm text-blue-950 mt-1">
                          {meta.liveBoxPiece}
                        </div>
                        {prod.isTile && (
                          <div className="font-mono text-xs font-bold text-blue-800">
                            {meta.liveSft}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Movement Table */}
                    <table className="w-full text-xs border-collapse border border-slate-300">
                      <thead className="bg-slate-100 text-slate-800 font-bold border-b-2 border-slate-400">
                        <tr>
                          <th className="border border-slate-300 p-1.5 text-center w-9">SL</th>
                          <th className="border border-slate-300 p-1.5 text-left">{tr('তারিখ ও সময়', 'Date & Time')}</th>
                          <th className="border border-slate-300 p-1.5 text-center">{tr('ধরন', 'Type')}</th>
                          <th className="border border-slate-300 p-1.5 text-left">{tr('চালান / রেফারেন্স ও পার্টি', 'Challan / Ref & Party')}</th>
                          <th className="border border-slate-300 p-1.5 text-right text-emerald-800">{tr('স্টক ইন (+) বক্স / Sft', 'In (+) Box / Sft')}</th>
                          <th className="border border-slate-300 p-1.5 text-right text-rose-800">{tr('মাইনাস (-) বক্স / Sft', 'Out (-) Box / Sft')}</th>
                          <th className="border border-slate-300 p-1.5 text-right text-blue-900">{tr('অবশিষ্ট (বক্স ও Sft)', 'Running Bal (Box & Sft)')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {meta.movements.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="p-6 text-center text-slate-500">
                              {tr(
                                'এই পণ্যের জন্য এখনো কোনো স্টক ইন বা ডেলিভারি চালান পাওয়া যায়নি।',
                                'No Stock-In or Delivery Challan history found for this product yet.'
                              )}
                            </td>
                          </tr>
                        ) : (
                          meta.movements.map((m) => (
                            <tr key={`${m.sl}-${m.type}-${m.challanRef}`} className="hover:bg-slate-50">
                              <td className="border border-slate-200 p-1.5 text-center font-mono text-slate-500">{m.sl}</td>
                              <td className="border border-slate-200 p-1.5 font-mono text-[11px] text-slate-700 whitespace-nowrap">{m.dateStr}</td>
                              <td className="border border-slate-200 p-1.5 text-center">
                                {m.type === 'IN' ? (
                                  <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                    {tr('ইন (+)', 'IN (+)')}
                                  </span>
                                ) : m.type === 'OUT' ? (
                                  <span className="inline-block px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">
                                    {tr('আউট (-)', 'OUT (-)')}
                                  </span>
                                ) : (
                                  <span className="inline-block px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold text-[10px]">
                                    {tr('প্রারম্ভিক', 'OPEN')}
                                  </span>
                                )}
                              </td>
                              <td className="border border-slate-200 p-1.5">
                                <div className="font-semibold text-slate-900">{m.challanRef}</div>
                                <div className="text-[10px] text-slate-600">{m.party}{m.note ? ` • ${m.note}` : ''}</div>
                              </td>
                              <td className="border border-slate-200 p-1.5 text-right font-mono">
                                {m.type === 'IN' || m.type === 'OPENING' ? (
                                  <div className="text-emerald-800">
                                    <div className="font-bold">{m.inBoxPiece}</div>
                                    {prod.isTile && <div className="text-[10px]">{m.inSft} Sft</div>}
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                              <td className="border border-slate-200 p-1.5 text-right font-mono">
                                {m.type === 'OUT' ? (
                                  <div className="text-rose-800">
                                    <div className="font-bold">{m.outBoxPiece}</div>
                                    {prod.isTile && <div className="text-[10px]">{m.outSft} Sft</div>}
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                              <td className="border border-slate-200 p-1.5 text-right font-mono bg-blue-50/40">
                                <div className="font-bold text-slate-900">{m.balBoxPiece}</div>
                                {prod.isTile && <div className="text-[10px] font-semibold text-blue-800">{m.balSft}</div>}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {meta.movements.length > 0 && (
                        <tfoot>
                          <tr className="bg-slate-100 font-bold border-t-2 border-slate-400">
                            <td colSpan={4} className="border border-slate-300 p-1.5 text-right">
                              {tr('সর্বমোট =', 'Grand Total =')}
                            </td>
                            <td className="border border-slate-300 p-1.5 text-right font-mono text-emerald-800">
                              <div>+{meta.totalInBoxPiece}</div>
                              {prod.isTile && <div className="text-[10px]">+{meta.totalInSft}</div>}
                            </td>
                            <td className="border border-slate-300 p-1.5 text-right font-mono text-rose-800">
                              <div>-{meta.totalOutBoxPiece}</div>
                              {prod.isTile && <div className="text-[10px]">-{meta.totalOutSft}</div>}
                            </td>
                            <td className="border border-slate-300 p-1.5 text-right font-mono text-blue-900">
                              <div>{meta.closingBoxPiece}</div>
                              {prod.isTile && <div className="text-[10px]">{meta.closingSft}</div>}
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                );
              })()
            ) : (
              /* 3. STANDARD REPORT VIEW */
              <div>
                <div className="border-b-2 border-slate-800 pb-3 mb-4 text-center">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">{shop.name}</h2>
                  <p className="text-xs text-slate-600 mt-0.5">{shop.address}</p>
                  <p className="text-xs text-slate-600">{tr('ফোন:', 'Phone:')} {shop.phones}</p>
                  <div className="mt-3">
                    <h3 className="text-base font-bold uppercase tracking-wider text-slate-800 border-b border-slate-400 inline-block px-3 pb-0.5">
                      {reportData?.title}
                    </h3>
                    <p className="text-xs text-slate-500 font-semibold mt-1">{reportData?.period}</p>
                  </div>
                </div>

                {reportData?.info && (
                  <div className="mb-3 p-2 bg-slate-50 border border-slate-200 rounded text-xs font-semibold text-slate-800 space-y-0.5">
                    {reportData.info.map((inf, i) => (
                      <p key={i}>{inf}</p>
                    ))}
                  </div>
                )}

                {/* Blocks */}
                {reportData?.blocks && reportData.blocks.length === 0 && reportData.reportType === 'dealer_due' && (
                  <div className="p-8 text-center text-slate-500 border border-dashed border-slate-300 rounded mb-5">
                    {tr('ডিল অনুযায়ী কোনো কাস্টমারের বকেয়া পাওয়া যায়নি।', 'No due found for customers by dealer.')}
                  </div>
                )}
                {reportData?.blocks.map((block, bIdx) => (
                  <div key={bIdx} className="mb-5">
                    {block.caption && (
                      <h4 className="font-bold text-slate-800 text-xs bg-slate-100 px-2.5 py-1 rounded-t border-t border-x border-slate-300 inline-block">
                        {block.caption}
                      </h4>
                    )}
                    <table className="w-full text-xs text-left border-collapse border border-slate-300">
                      <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                        <tr>
                          {block.heads.map((h, hIdx) => (
                            <th key={hIdx} className="border border-slate-300 p-1.5 text-center">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {block.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-slate-50">
                            {row.map((cell, cIdx) => {
                              const isDealerDue = reportData?.reportType === 'dealer_due';
                              const cellAlignClass = isDealerDue
                                ? cIdx === 0
                                  ? 'text-center font-mono w-28 text-slate-700'
                                  : cIdx === 1
                                  ? 'text-left font-semibold text-slate-900'
                                  : 'text-right font-mono font-bold text-rose-700 w-32'
                                : cIdx === 0
                                ? 'text-center font-mono w-10 text-slate-500'
                                : cIdx >= row.length - 2
                                ? 'text-right font-mono font-medium'
                                : 'text-left';
                              return (
                                <td
                                  key={cIdx}
                                  className={`border border-slate-200 p-1.5 ${cellAlignClass}`}
                                >
                                  {cell}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                        {block.total && (
                          <tr className="bg-slate-100 font-bold border-t-2 border-slate-400">
                            {block.total.map((tCell, tIdx) => {
                              const isDealerDue = reportData?.reportType === 'dealer_due';
                              const totalAlignClass = isDealerDue
                                ? tIdx === block.total!.length - 1
                                  ? 'text-right font-mono text-rose-800'
                                  : 'text-right'
                                : tIdx >= block.total!.length - 2
                                ? 'text-right font-mono'
                                : 'text-left';
                              return (
                                <td
                                  key={tIdx}
                                  className={`border border-slate-300 p-1.5 ${totalAlignClass}`}
                                >
                                  {tCell}
                                </td>
                              );
                            })}
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                ))}

                {/* Summary Box */}
                {reportData?.summary && (
                  <div className="flex justify-end mt-4">
                    <div className="w-72 border border-slate-400 rounded p-3 bg-slate-50 text-xs font-mono space-y-1">
                      {reportData.summary.map(([label, val], sIdx) => (
                        <div key={sIdx} className="flex justify-between border-b border-slate-200 pb-1">
                          <span className="font-semibold text-slate-700">{label}:</span>
                          <span className="font-bold text-slate-900">{val}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
