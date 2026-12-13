import React, { useMemo, useState } from 'react';
import { Customer, Invoice, Payment, Product, ShopConfig, AppUser, ContactsInfo } from '../types';
import { StorageService, defaultContactsInfo } from '../services/storage';
import { formatMoney, getTodayLocalDateStr } from '../utils/numberWords';
import { useLanguage } from '../contexts/LanguageContext';
import {
  FileText,
  DollarSign,
  CreditCard,
  AlertCircle,
  Users,
  Package,
  PlusCircle,
  ArrowRight,
  Printer,
  Receipt,
  FileSpreadsheet,
  Database,
  Phone,
  MessageCircle,
  Building2,
  X,
  Truck,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Zap,
} from 'lucide-react';

interface DashboardViewProps {
  invoices: Invoice[];
  customers: Customer[];
  products: Product[];
  payments: Payment[];
  shop: ShopConfig;
  contactsInfo?: ContactsInfo;
  onNavigate: (tab: any) => void;
  onPrintInvoice: (inv: Invoice, isChallan: boolean) => void;
  onSelectCustomerForPayment: (cust: Customer) => void;
  currentUser?: AppUser;
  onOpenLoginModal?: () => void;
}

const CHART_COLORS = ['#9FE02E', '#FF5C6C', '#18A9DF', '#8F6BFF', '#14B8A6'];

export const DashboardView: React.FC<DashboardViewProps> = ({
  invoices,
  customers,
  products,
  payments,
  shop,
  contactsInfo,
  onNavigate,
  onPrintInvoice,
  onSelectCustomerForPayment,
  currentUser,
}) => {
  const { tr } = useLanguage();
  const [showContactsModal, setShowContactsModal] = useState(false);
  const [chartRange, setChartRange] = useState<'6m' | '7d'>('6m');
  const [donutMode, setDonutMode] = useState<'payment' | 'category'>('payment');
  const [invoiceFilter, setInvoiceFilter] = useState<'all' | 'due' | 'paid'>('all');
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  const resolvedContacts = contactsInfo || defaultContactsInfo;
  const today = getTodayLocalDateStr();

  const calcInvoiceTotal = (inv: Invoice) => {
    const lineSum = inv.items.reduce((s, it) => s + (it.total || 0), 0);
    return lineSum + (inv.labor || 0) - (inv.discount || 0);
  };

  // Core daily & yesterday comparison metrics
  const {
    dailyBillsCount,
    dailySalesAmount,
    dailyCollection,
    salesDeltaPct,
    collectionDeltaPct,
  } = useMemo(() => {
    const [ty, tm, td] = today.split('-').map(Number);
    const yesterdayObj = new Date(ty, (tm || 1) - 1, td || 1);
    yesterdayObj.setDate(yesterdayObj.getDate() - 1);
    const yesterday = `${yesterdayObj.getFullYear()}-${String(yesterdayObj.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(yesterdayObj.getDate()).padStart(2, '0')}`;

    const todayList = invoices.filter((inv) => (inv.date || '').startsWith(today));
    const yesterdayList = invoices.filter((inv) => (inv.date || '').startsWith(yesterday));

    const todaySales = todayList.reduce((sum, inv) => sum + calcInvoiceTotal(inv), 0);
    const yesterdaySales = yesterdayList.reduce((sum, inv) => sum + calcInvoiceTotal(inv), 0);

    const todayInvPaid = todayList.reduce(
      (sum, inv) => sum + (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0),
      0
    );
    const todayReceipts = payments
      .filter((p) => (p.date || '').startsWith(today))
      .reduce((sum, p) => sum + (p.amount || 0), 0);
    const todayCol = todayInvPaid + todayReceipts;

    const yestInvPaid = yesterdayList.reduce(
      (sum, inv) => sum + (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0),
      0
    );
    const yestReceipts = payments
      .filter((p) => (p.date || '').startsWith(yesterday))
      .reduce((sum, p) => sum + (p.amount || 0), 0);
    const yestCol = yestInvPaid + yestReceipts;

    const sDelta =
      yesterdaySales > 0 ? Math.round(((todaySales - yesterdaySales) / yesterdaySales) * 100) : null;
    const cDelta = yestCol > 0 ? Math.round(((todayCol - yestCol) / yestCol) * 100) : null;

    return {
      dailyBillsCount: todayList.length,
      dailySalesAmount: todaySales,
      dailyCollection: todayCol,
      salesDeltaPct: sDelta,
      collectionDeltaPct: cDelta,
    };
  }, [invoices, payments, today]);

  // Outstanding due customers
  const { totalDue, customersWithDue } = useMemo(() => {
    let dueSum = 0;
    const list = customers
      .map((cust) => {
        let balance = cust.openDue || 0;
        for (const inv of invoices) {
          if (inv.custId === cust.id) {
            const sub2 = calcInvoiceTotal(inv);
            const paid = (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0);
            balance += sub2 - paid;
          }
        }
        for (const p of payments) {
          if (p.custId === cust.id) {
            balance -= (p.amount || 0) + (p.discount || 0);
          }
        }
        if (balance > 0) dueSum += balance;
        return { ...cust, currentDue: balance };
      })
      .filter((c) => c.currentDue > 0)
      .sort((a, b) => b.currentDue - a.currentDue);

    return { totalDue: dueSum, customersWithDue: list };
  }, [customers, invoices, payments]);

  // Operational stats
  const { pendingChallansCount, inStockCount } = useMemo(() => {
    const allDeliveries = StorageService.getDeliveryChallans();
    const pendingCount = invoices.filter((inv) => {
      if (!inv.sentToChallan) return false;
      const st = StorageService.getInvoiceDeliveryStatus(inv.no, inv, allDeliveries);
      return !st.isFullyDelivered;
    }).length;
    const stockCount = products.filter(
      (p) => (p.stockBox || 0) > 0 || (p.stockPiece || 0) > 0 || (p.stockSft || 0) > 0
    ).length;
    return { pendingChallansCount: pendingCount, inStockCount: stockCount };
  }, [invoices, products]);

  // Real Sales vs Collection Bar Chart Data (6 Months or 7 Days)
  const chartData = useMemo(() => {
    const [ty, tm, td] = today.split('-').map(Number);
    const baseDate = new Date(ty, (tm || 1) - 1, td || 1);
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const items: Array<{ label: string; sales: number; collection: number }> = [];

    if (chartRange === '6m') {
      for (let offset = 5; offset >= 0; offset--) {
        const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - offset, 1);
        const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = monthNames[d.getMonth()];

        const invsInMonth = invoices.filter((inv) => (inv.date || '').startsWith(prefix));
        const sales = invsInMonth.reduce((s, inv) => s + calcInvoiceTotal(inv), 0);
        const invCol = invsInMonth.reduce(
          (s, inv) => s + (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0),
          0
        );
        const recCol = payments
          .filter((p) => (p.date || '').startsWith(prefix))
          .reduce((s, p) => s + (p.amount || 0), 0);

        items.push({ label, sales: Math.max(0, sales), collection: Math.max(0, invCol + recCol) });
      }
    } else {
      for (let offset = 6; offset >= 0; offset--) {
        const d = new Date(baseDate);
        d.setDate(baseDate.getDate() - offset);
        const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
        const label = `${d.getDate()} ${monthNames[d.getMonth()]}`;

        const invsOnDay = invoices.filter((inv) => (inv.date || '').startsWith(prefix));
        const sales = invsOnDay.reduce((s, inv) => s + calcInvoiceTotal(inv), 0);
        const invCol = invsOnDay.reduce(
          (s, inv) => s + (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0),
          0
        );
        const recCol = payments
          .filter((p) => (p.date || '').startsWith(prefix))
          .reduce((s, p) => s + (p.amount || 0), 0);

        items.push({ label, sales: Math.max(0, sales), collection: Math.max(0, invCol + recCol) });
      }
    }

    const maxVal = Math.max(1000, ...items.map((x) => Math.max(x.sales, x.collection)));
    return { items, maxVal };
  }, [invoices, payments, today, chartRange]);

  // Real Donut Breakdown Data (Payment Channels or Product Categories)
  const donutSegments = useMemo(() => {
    if (donutMode === 'payment') {
      let cashTotal = 0;
      let bankTotal = 0;
      let bkashTotal = 0;
      let otherTotal = 0;

      for (const inv of invoices) {
        cashTotal += inv.cash || 0;
        bankTotal += inv.bank || 0;
        bkashTotal += inv.bkash || 0;
      }
      for (const p of payments) {
        const m = (p.method || '').toLowerCase();
        if (m.includes('bank')) bankTotal += p.amount || 0;
        else if (m.includes('bkash') || m.includes('বিকাশ')) bkashTotal += p.amount || 0;
        else if (m.includes('cash') || m.includes('নগদ') || m === '') cashTotal += p.amount || 0;
        else otherTotal += p.amount || 0;
      }

      const raw = [
        { label: tr('ক্যাশ (Cash)', 'Cash'), value: cashTotal, color: CHART_COLORS[0] },
        { label: tr('ব্যাংক (Bank)', 'Bank'), value: bankTotal, color: CHART_COLORS[1] },
        { label: tr('বিকাশ (bKash)', 'bKash'), value: bkashTotal, color: CHART_COLORS[2] },
        ...(otherTotal > 0 ? [{ label: tr('অন্যান্য', 'Other'), value: otherTotal, color: CHART_COLORS[3] }] : []),
      ].filter((x) => x.value > 0);

      const total = raw.reduce((s, x) => s + x.value, 0);
      return {
        total,
        isCurrency: true,
        segments: raw.map((r) => ({
          ...r,
          pct: total > 0 ? Math.round((r.value / total) * 100) : 0,
        })),
      };
    }

    // Category stock breakdown
    const catMap = new Map<string, number>();
    for (const p of products) {
      const key = p.category || tr('অন্যান্য', 'Other');
      catMap.set(key, (catMap.get(key) || 0) + 1);
    }
    const sorted = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1]);
    const top3 = sorted.slice(0, 3);
    const restCount = sorted.slice(3).reduce((s, [, c]) => s + c, 0);
    const raw = [
      ...top3.map(([label, value], i) => ({ label, value, color: CHART_COLORS[i] })),
      ...(restCount > 0 ? [{ label: tr('অন্যান্য', 'Others'), value: restCount, color: CHART_COLORS[3] }] : []),
    ];
    const total = raw.reduce((s, x) => s + x.value, 0);
    return {
      total,
      isCurrency: false,
      segments: raw.map((r) => ({
        ...r,
        pct: total > 0 ? Math.round((r.value / total) * 100) : 0,
      })),
    };
  }, [donutMode, invoices, payments, products, tr]);

  // Filtered Recent Invoices
  const filteredRecentInvoices = useMemo(() => {
    return invoices
      .filter((inv) => {
        if (invoiceFilter === 'all') return true;
        const total = calcInvoiceTotal(inv);
        const paid = (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0);
        const due = total - paid;
        return invoiceFilter === 'due' ? due > 0 : due <= 0;
      })
      .slice(0, 8);
  }, [invoices, invoiceFilter]);

  const kpiCards = [
    {
      title: tr('দৈনিক বিক্রয়', 'Total Sales (Today)'),
      value: `৳ ${formatMoney(dailySalesAmount)}`,
      icon: DollarSign,
      iconBg: 'bg-gradient-to-br from-[#B57FFF] to-[#8F55F6]',
      delta: salesDeltaPct,
      fallbackNote: tr(`আজ ${dailyBillsCount} টি বিল তৈরি`, `${dailyBillsCount} bills today`),
      action: () => onNavigate('order'),
    },
    {
      title: tr('দৈনিক জমা', 'Daily Collection'),
      value: `৳ ${formatMoney(dailyCollection)}`,
      icon: CreditCard,
      iconBg: 'bg-gradient-to-br from-[#768FFF] to-[#566EF2]',
      delta: collectionDeltaPct,
      fallbackNote: tr('ক্যাশ, ব্যাংক ও বিকাশ', 'Cash, Bank & bKash'),
      action: () => onNavigate('payment'),
    },
    {
      title: tr('মোট বাকি', 'Total Due'),
      value: `৳ ${formatMoney(totalDue)}`,
      icon: AlertCircle,
      iconBg: 'bg-gradient-to-br from-[#FF6B7F] to-[#E13E55]',
      delta: null,
      fallbackNote: tr(`${customersWithDue.length} জন গ্রাহকের বকেয়া`, `${customersWithDue.length} customers with due`),
      action: () => onNavigate('due_list'),
    },
    {
      title: tr('দৈনিক বিল', 'Today Invoices'),
      value: String(dailyBillsCount),
      icon: FileText,
      iconBg: 'bg-gradient-to-br from-[#19B5E8] to-[#0891C7]',
      delta: null,
      fallbackNote: tr(`${pendingChallansCount} টি পেন্ডিং চালান`, `${pendingChallansCount} pending challans`),
      action: () => onNavigate('stock_inventory'),
    },
    {
      title: tr('মোট গ্রাহক', 'Total Customers'),
      value: String(customers.length),
      icon: Users,
      iconBg: 'bg-gradient-to-br from-[#89CF1D] to-[#65A30D]',
      delta: null,
      fallbackNote: tr('নিবন্ধিত পার্টি ও ক্রেতা', 'Registered customers'),
      action: () => onNavigate('customer'),
    },
    {
      title: tr('মোট পণ্য', 'Total Products'),
      value: String(products.length),
      icon: Package,
      iconBg: 'bg-gradient-to-br from-[#14B8A6] to-[#0D9488]',
      delta: null,
      fallbackNote: tr(`${inStockCount} টি পণ্য স্টকে আছে`, `${inStockCount} items in stock`),
      action: () => onNavigate('products'),
    },
  ];

  // SVG Donut Arc Builder
  const donutArcs = useMemo(() => {
    const cx = 76;
    const cy = 76;
    const r = 56;
    const circumference = 2 * Math.PI * r;
    let accumulatedPct = 0;

    return donutSegments.segments.map((seg) => {
      const exactPct = donutSegments.total > 0 ? (seg.value / donutSegments.total) * 100 : 0;
      const dashLen = (exactPct / 100) * circumference;
      const offset = -((accumulatedPct / 100) * circumference);
      accumulatedPct += exactPct;
      return {
        ...seg,
        dashArray: `${dashLen} ${circumference}`,
        dashOffset: offset,
      };
    });
  }, [donutSegments]);

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1440px] mx-auto">
      {/* Compact Store Context & Contacts Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
          <span className="font-bold text-slate-800 text-sm">{shop.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{today}</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigate('stock_inventory')}
            className="hover:text-[#357A78] font-medium cursor-pointer transition-colors"
          >
            {tr(`${pendingChallansCount} টি পেন্ডিং চালান`, `${pendingChallansCount} pending challans`)}
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="hover:text-[#357A78] font-medium cursor-pointer transition-colors"
          >
            {tr(`${inStockCount} টি স্টকে`, `${inStockCount} in stock`)}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowContactsModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#111322] hover:bg-slate-800 text-amber-300 rounded-lg text-xs font-bold shadow-xs cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <Phone className="w-3.5 h-3.5 text-teal-400 shrink-0" />
          <span>{tr('যোগাযোগ / সাপোর্ট', 'Contacts')}</span>
        </button>
      </div>

      {/* Top KPI Cards Panel (White Canvas with Soft Tinted Metric Tiles matching Reference) */}
      <section className="bg-white rounded-2xl border border-slate-200/75 p-4 sm:p-5 shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {kpiCards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <button
                key={idx}
                type="button"
                onClick={card.action}
                className="text-left bg-[#F6F8FC] hover:bg-[#EFF3FA] border border-slate-200/60 rounded-xl p-4 sm:p-5 transition-colors duration-150 cursor-pointer group flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className={`w-10 h-10 rounded-xl ${card.iconBg} text-white flex items-center justify-center shrink-0 shadow-xs`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                </div>

                <div className="mt-4">
                  <div className="text-xs font-medium text-slate-500">{card.title}</div>
                  <div className="text-2xl sm:text-[26px] font-bold text-slate-900 font-mono tabular-nums tracking-tight mt-0.5 truncate">
                    {card.value}
                  </div>
                </div>

                <div className="mt-2.5 flex items-center gap-1.5 text-xs">
                  {card.delta !== null ? (
                    <>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold font-mono tabular-nums ${
                          card.delta >= 0 ? 'text-teal-600' : 'text-rose-600'
                        }`}
                      >
                        {card.delta >= 0 ? (
                          <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                        )}
                        {Math.abs(card.delta)}%
                      </span>
                      <span className="text-slate-500">
                        {tr('গতকালের তুলনায়', 'Than Yesterday')}
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-500 font-medium truncate">{card.fallbackNote}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Middle Analytics Row: Sales & Collections Bar Chart + Payment / Stock Donut Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Left 2 cols: Sales & Collections Grouped Bar Chart */}
        <section className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/75 p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">
                {tr('বিক্রয় ও জমা বিশ্লেষণ', 'Sales & Collections')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {chartRange === '6m'
                  ? tr('সর্বশেষ ৬ মাসের বিক্রয় ও নগদ/ব্যাংক আদায়', 'Last 6 months sales vs collection')
                  : tr('সর্বশেষ ৭ দিনের বিক্রয় ও নগদ/ব্যাংক আদায়', 'Last 7 days sales vs collection')}
              </p>
            </div>

            <select
              aria-label={tr('সময়সীমা নির্বাচন', 'Select Timeframe')}
              value={chartRange}
              onChange={(e) => setChartRange(e.target.value as '6m' | '7d')}
              className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 focus:outline-hidden focus:border-[#357A78] cursor-pointer"
            >
              <option value="6m">{tr('৬ মাস (6 Months)', '6 Months')}</option>
              <option value="7d">{tr('৭ দিন (7 Days)', '7 Days')}</option>
            </select>
          </div>

          {/* Custom Responsive SVG Grouped Column Chart */}
          <div className="relative pt-2">
            <div className="grid grid-cols-[54px_1fr] gap-2 items-end h-[220px]">
              {/* Y-Axis Labels */}
              <div className="h-[190px] flex flex-col justify-between text-[11px] font-mono tabular-nums text-slate-400 text-right pr-2 pb-1">
                {[1, 0.75, 0.5, 0.25, 0].map((ratio, idx) => {
                  const val = Math.round(chartData.maxVal * ratio);
                  const formatted =
                    val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : String(val);
                  return <span key={idx}>৳{formatted}</span>;
                })}
              </div>

              {/* Plot Area */}
              <div className="relative h-[215px] flex flex-col justify-end">
                {/* Horizontal Dashed Grid Lines */}
                <div className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between pointer-events-none">
                  {[0, 1, 2, 3, 4].map((line) => (
                    <div key={line} className="w-full border-b border-dashed border-slate-200/80" />
                  ))}
                </div>

                {/* Columns */}
                <div className="relative z-10 grid gap-2 sm:gap-4 items-end h-[190px]" style={{ gridTemplateColumns: `repeat(${chartData.items.length}, minmax(0, 1fr))` }}>
                  {chartData.items.map((pt, idx) => {
                    const salesH = Math.max(4, Math.round((pt.sales / chartData.maxVal) * 100));
                    const colH = Math.max(4, Math.round((pt.collection / chartData.maxVal) * 100));
                    const isHovered = hoveredBarIdx === idx;

                    return (
                      <div
                        key={pt.label}
                        onMouseEnter={() => setHoveredBarIdx(idx)}
                        onMouseLeave={() => setHoveredBarIdx(null)}
                        className="relative h-full flex items-end justify-center gap-1.5 sm:gap-2 group cursor-pointer"
                      >
                        {/* Hover Tooltip */}
                        {isHovered && (
                          <div className="absolute -top-11 left-1/2 -translate-x-1/2 z-20 bg-slate-900 text-white px-2.5 py-1.5 rounded-lg text-[10px] font-mono tabular-nums whitespace-nowrap shadow-lg pointer-events-none">
                            <div>{tr('বিক্রয়:', 'Sales:')} ৳{formatMoney(pt.sales)}</div>
                            <div className="text-purple-300">{tr('জমা:', 'Paid:')} ৳{formatMoney(pt.collection)}</div>
                          </div>
                        )}

                        {/* Sales Bar with light reference track */}
                        <div className="relative w-3 sm:w-4 h-full bg-[#ECEFF6] rounded-full overflow-hidden flex items-end">
                          <div
                            className="w-full rounded-full bg-gradient-to-t from-[#FF4F5E] to-[#FF8A7A] transition-all duration-300"
                            style={{ height: `${pt.sales > 0 ? salesH : 2}%` }}
                          />
                        </div>

                        {/* Collection Bar */}
                        <div className="relative w-3 sm:w-4 h-full flex items-end">
                          <div
                            className="w-full rounded-full bg-gradient-to-t from-[#8758F6] to-[#B490FF] transition-all duration-300"
                            style={{ height: `${pt.collection > 0 ? colH : 2}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* X-Axis Labels */}
                <div
                  className="grid gap-2 sm:gap-4 pt-2 text-center text-[11px] font-medium text-slate-500"
                  style={{ gridTemplateColumns: `repeat(${chartData.items.length}, minmax(0, 1fr))` }}
                >
                  {chartData.items.map((pt) => (
                    <span key={pt.label} className="truncate">
                      {pt.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Chart Legend */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-600">
              <div className="inline-flex items-center gap-2">
                <span className="w-4 h-2 rounded-full bg-[#ECEFF6] inline-block border border-slate-200" />
                <span>{tr('মাসিক স্কেল', 'Scale Track')}</span>
              </div>
              <div className="inline-flex items-center gap-2">
                <span className="w-4 h-2 rounded-full bg-gradient-to-r from-[#FF4F5E] to-[#FF8A7A] inline-block" />
                <span className="font-medium">{tr('মোট বিক্রয় (Sales)', 'Sales')}</span>
              </div>
              <div className="inline-flex items-center gap-2">
                <span className="w-4 h-2 rounded-full bg-gradient-to-r from-[#8758F6] to-[#B490FF] inline-block" />
                <span className="font-medium">{tr('মোট আদায় (Collections)', 'Collections')}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Right 1 col: Payment Mix & Stock Breakdown Donut Card */}
        <section className="bg-white rounded-2xl border border-slate-200/75 p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">
                {donutMode === 'payment'
                  ? tr('পেমেন্ট মাধ্যম', 'Payment Mix')
                  : tr('পণ্যের ক্যাটাগরি', 'Stock Categories')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {donutMode === 'payment'
                  ? tr('মোট আদায়ের অনুপাত', 'Collection breakdown')
                  : tr('তালিকাভুক্ত পণ্যের অনুপাত', 'Catalog distribution')}
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setDonutMode('payment')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  donutMode === 'payment'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tr('পেমেন্ট', 'Pay')}
              </button>
              <button
                type="button"
                onClick={() => setDonutMode('category')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  donutMode === 'category'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tr('পণ্য', 'Stock')}
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center my-2">
            {donutSegments.total > 0 ? (
              <div className="relative w-40 h-40 flex items-center justify-center">
                <svg viewBox="0 0 152 152" className="w-full h-full -rotate-90">
                  <circle cx="76" cy="76" r="56" fill="none" stroke="#F1F5F9" strokeWidth="24" />
                  {donutArcs.map((arc, idx) => (
                    <circle
                      key={idx}
                      cx="76"
                      cy="76"
                      r="56"
                      fill="none"
                      stroke={arc.color}
                      strokeWidth="24"
                      strokeDasharray={arc.dashArray}
                      strokeDashoffset={arc.dashOffset}
                      className="transition-all duration-300"
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                  <span className="text-[10px] font-medium text-slate-400">
                    {donutMode === 'payment' ? tr('মোট জমা', 'Total Paid') : tr('মোট আইটেম', 'Total Items')}
                  </span>
                  <span className="text-xs font-bold text-slate-900 font-mono tabular-nums mt-0.5 truncate max-w-[92px]">
                    {donutSegments.isCurrency
                      ? `৳${formatMoney(donutSegments.total)}`
                      : donutSegments.total}
                  </span>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-slate-400">
                {tr('এখনো পর্যাপ্ত ডাটা নেই', 'No data recorded yet')}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-3 border-t border-slate-100 text-xs">
            {donutSegments.segments.map((seg, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3.5 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="text-slate-600 truncate">{seg.label}</span>
                </div>
                <span className="font-mono tabular-nums font-bold text-slate-800 shrink-0">
                  {seg.pct}%
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Quick Actions Strip */}
      <section className="bg-white border border-slate-200/75 rounded-2xl px-4 sm:px-5 py-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
          <Zap className="w-4 h-4 text-amber-500 shrink-0" />
          <span>{tr('দ্রুত কাজ (Quick Actions)', 'Quick Actions')}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('order')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#357A78] hover:bg-[#2B6664] text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('নতুন বিল তৈরি', 'New Order')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('stock_inventory')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
          >
            <Truck className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('স্টক ও চালান', 'Stock & Challan')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('payment')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
          >
            <Receipt className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('টাকা জমা রশিদ', 'Pay Receipt')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('customer')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('নতুন গ্রাহক', 'New Customer')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Package className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('নতুন পণ্য', 'New Product')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('sales_report')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('রিপোর্ট ও খতিয়ান', 'Sales Report')}</span>
          </button>
        </div>
      </section>

      {/* Bottom Split Row: Recent Invoices & Top Due Customers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Left (2 cols): Recent Invoice */}
        <div className="lg:col-span-2 bg-white border border-slate-200/75 rounded-2xl shadow-2xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <h3 className="font-bold text-slate-900 text-base truncate">
                {tr('সাম্প্রতিক বিক্রয় চালান', 'Recent Invoice')}
              </h3>
              <span className="text-xs text-slate-400 hidden sm:inline">
                · {tr('সর্বশেষ ৮টি বিল', 'Latest 8')}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                aria-label={tr('বিল ফিল্টার', 'Filter Invoices')}
                value={invoiceFilter}
                onChange={(e) => setInvoiceFilter(e.target.value as 'all' | 'due' | 'paid')}
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 focus:outline-hidden focus:border-[#357A78] cursor-pointer"
              >
                <option value="all">{tr('সব চালান', 'All Invoices')}</option>
                <option value="due">{tr('বাকি আছে', 'With Due')}</option>
                <option value="paid">{tr('পরিশোধিত', 'Paid Only')}</option>
              </select>

              <button
                type="button"
                onClick={() => onNavigate('order')}
                className="text-xs text-[#357A78] hover:text-[#285E5C] font-bold inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-teal-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{tr('সব দেখুন', 'View All')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full min-w-[600px] text-xs text-left">
              <thead className="bg-[#F6F8FC] text-slate-600 font-semibold border-b border-slate-200/80 text-[11px] uppercase tracking-wide">
                <tr>
                  <th className="py-2.5 px-4 text-center">{tr('বিল নং', 'Invoice')}</th>
                  <th className="py-2.5 px-4">{tr('গ্রাহকের নাম', 'Customer Name')}</th>
                  <th className="py-2.5 px-4">{tr('তারিখ', 'Date')}</th>
                  <th className="py-2.5 px-4 text-right">{tr('বিক্রয় মূল্য', 'Total')}</th>
                  <th className="py-2.5 px-4 text-right">{tr('জমা', 'Paid')}</th>
                  <th className="py-2.5 px-4 text-right">{tr('বাকি', 'Due')}</th>
                  <th className="py-2.5 px-4 text-center">{tr('প্রিন্ট', 'Print')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecentInvoices.map((inv) => {
                  const sub2 = calcInvoiceTotal(inv);
                  const paid = (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0);
                  const due = sub2 - paid;
                  return (
                    <tr key={inv.no} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 text-center font-mono tabular-nums font-bold text-slate-900">
                        #{inv.no}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-slate-800">{inv.custName}</div>
                        <div className="text-[11px] text-slate-500">
                          {inv.phone || inv.address || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 font-mono tabular-nums text-[11px] whitespace-nowrap">
                        {inv.date?.slice(0, 10)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                        ৳ {formatMoney(sub2)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        ৳ {formatMoney(paid)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold">
                        {due > 0 ? (
                          <span className="text-rose-700">৳ {formatMoney(due)}</span>
                        ) : (
                          <span className="inline-flex items-center justify-end gap-1 text-emerald-700 font-sans font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{tr('পরিশোধ', 'Paid')}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => onPrintInvoice(inv, false)}
                            title={tr('বিল প্রিন্ট (Invoice)', 'Print Invoice')}
                            className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrintInvoice(inv, true)}
                            title={tr('চালান প্রিন্ট (Challan)', 'Print Challan')}
                            className="px-2 py-1 text-slate-600 hover:text-[#357A78] hover:bg-teal-50 rounded-md cursor-pointer text-[11px] font-bold transition-colors"
                          >
                            {tr('চ', 'C')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredRecentInvoices.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-10 text-center">
                      <div className="inline-flex p-3 rounded-xl bg-slate-100 text-slate-500 mb-2.5">
                        <FileText className="w-5 h-5" />
                      </div>
                      <p className="text-slate-600 font-medium text-xs mb-3">
                        {invoices.length === 0
                          ? tr('এখনো কোনো বিক্রয় চালান তৈরি করা হয়নি।', 'No invoices created yet.')
                          : tr('নির্বাচিত ফিল্টারে কোনো চালান পাওয়া যায়নি।', 'No invoices match this filter.')}
                      </p>
                      {invoices.length === 0 && (
                        <button
                          type="button"
                          onClick={() => onNavigate('order')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#357A78] hover:bg-[#2B6664] text-white rounded-lg text-xs font-bold cursor-pointer transition-colors"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>{tr('প্রথম বিল তৈরি করুন', 'Create First Invoice')}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right (1 col): Top Due Customers */}
        <div className="bg-white border border-slate-200/75 rounded-2xl shadow-2xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900 text-base truncate">
                {tr('সর্বোচ্চ বাকিদার গ্রাহক', 'Top Due Customers')}
              </h3>
              <p className="text-xs text-slate-500 truncate">
                {tr('বকেয়া আদায় তালিকা', 'Top Due Balances')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('due_list')}
              className="text-xs text-rose-700 hover:text-rose-800 font-bold inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{tr('সব দেখুন', 'View All')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[390px]">
            {customersWithDue.slice(0, 6).map((c) => (
              <div
                key={c.id}
                className="px-5 py-3 hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold text-xs flex items-center justify-center shrink-0">
                    {(c.name || '?').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-xs text-slate-800 truncate">{c.name}</h4>
                    <p className="text-[11px] text-slate-500 truncate">
                      {c.phone || c.address || `ID: ${c.id}`}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono tabular-nums font-bold text-xs text-rose-700">
                    ৳ {formatMoney(c.currentDue)}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCustomerForPayment(c);
                      onNavigate('payment');
                    }}
                    className="text-[11px] text-[#357A78] hover:text-[#285E5C] hover:bg-teal-50 px-1.5 py-0.5 rounded font-bold cursor-pointer mt-0.5 inline-block transition-colors"
                  >
                    {tr('জমা নিন →', 'Collect →')}
                  </button>
                </div>
              </div>
            ))}
            {customersWithDue.length === 0 && (
              <div className="p-10 text-center text-slate-500 text-xs flex flex-col items-center justify-center h-full">
                <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600 mb-2.5">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <p className="font-medium text-slate-600">
                  {tr('কোনো বাকি অবশিষ্ট নেই! সব হিসাব পরিশোধিত।', 'No outstanding due! All accounts cleared.')}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Shop Info & Admin Backup Link */}
      <div className="bg-white border border-slate-200/75 rounded-2xl px-5 py-2.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
        <span className="font-medium text-slate-600">
          {shop.name} · {shop.address} · {shop.phones}
        </span>
        {currentUser?.role === 'admin' && (
          <button
            type="button"
            onClick={() => onNavigate('data_backup')}
            className="inline-flex items-center gap-1.5 text-xs text-indigo-700 hover:text-indigo-800 hover:bg-indigo-50 px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-colors"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{tr('ডাটা ব্যাকআপ ও রিস্টোর প্যানেল', 'Data Backup & Restore')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Contacts & Service Validity Modal */}
      {showContactsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setShowContactsModal(false)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-300 overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-slate-800 border border-amber-500/40 rounded-lg text-amber-300">
                  <Phone className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-sm text-amber-300 tracking-wide">
                  {tr('যোগাযোগ ও সাপোর্ট', 'Contacts & Support')}
                </h3>
              </div>
              <button
                type="button"
                aria-label={tr('বন্ধ করুন', 'Close')}
                onClick={() => setShowContactsModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer p-1.5 rounded-lg hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-slate-900 text-emerald-400 rounded-lg shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {tr('সফটওয়্যার ও সার্ভার সাপোর্ট', 'Software & Server Support')}
                    </div>
                    <h4 className="text-base font-bold text-slate-900">
                      {resolvedContacts.companyName}
                    </h4>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-200 flex items-center gap-2 text-slate-800 font-mono tabular-nums font-bold text-xs sm:text-sm">
                  <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {tr('মোবাইল:', 'Mobile:')} {resolvedContacts.phones}
                  </span>
                </div>
              </div>

              {resolvedContacts.serviceMessage && (
                <div className="bg-amber-50 border-2 border-amber-400 rounded-lg p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    <span>{tr('এডমিন বার্তা', 'Admin Notice')}</span>
                    {resolvedContacts.updatedAt && (
                      <span className="font-normal text-amber-700">{resolvedContacts.updatedAt}</span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">
                    "{resolvedContacts.serviceMessage}"
                  </p>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowContactsModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg font-bold cursor-pointer transition"
                >
                  {tr('বন্ধ করুন', 'Close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
