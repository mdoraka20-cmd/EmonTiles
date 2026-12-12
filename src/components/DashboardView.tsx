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
  Zap,
  CheckCircle2,
  TrendingUp,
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
  const resolvedContacts = contactsInfo || defaultContactsInfo;
  const today = getTodayLocalDateStr();

  // Today's invoices & sales metrics
  const { todayInvoices, dailyBillsCount, dailySalesAmount, dailyCollection, salesSparklinePoints, salesSparklinePath, salesSparklineArea } =
    useMemo(() => {
      const todayList = invoices.filter((inv) => (inv.date || '').startsWith(today));
      const billsCount = todayList.length;

      const calcInvoiceTotal = (inv: Invoice) => {
        const lineSum = inv.items.reduce((s, it) => s + (it.total || 0), 0);
        return lineSum + (inv.labor || 0) - (inv.discount || 0);
      };

      const todaySales = todayList.reduce((sum, inv) => sum + calcInvoiceTotal(inv), 0);
      const invoicePaidToday = todayList.reduce(
        (sum, inv) => sum + (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0),
        0
      );
      const paymentReceiptsToday = payments
        .filter((p) => (p.date || '').startsWith(today))
        .reduce((sum, p) => sum + (p.amount || 0), 0);

      // Build real 7-day sales sparkline ending today
      const dayTotals: number[] = [];
      const [ty, tm, td] = today.split('-').map(Number);
      const baseDate = new Date(ty, (tm || 1) - 1, td || 1);
      for (let offset = 6; offset >= 0; offset--) {
        const d = new Date(baseDate);
        d.setDate(baseDate.getDate() - offset);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const prefix = `${y}-${m}-${day}`;
        const sumForDay = invoices
          .filter((inv) => (inv.date || '').startsWith(prefix))
          .reduce((s, inv) => s + calcInvoiceTotal(inv), 0);
        dayTotals.push(Math.max(0, sumForDay));
      }

      const maxVal = Math.max(...dayTotals, 0);
      const width = 108;
      const height = 34;
      const padX = 4;
      const padY = 5;
      const usableW = width - padX * 2;
      const usableH = height - padY * 2;

      const pts = dayTotals.map((val, idx) => {
        const x = padX + (idx / Math.max(1, dayTotals.length - 1)) * usableW;
        const y = maxVal > 0 ? padY + usableH - (val / maxVal) * usableH : height - padY - 3;
        return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), val };
      });

      const linePath = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
      const areaPath =
        pts.length > 0
          ? `${linePath} L ${pts[pts.length - 1].x} ${height} L ${pts[0].x} ${height} Z`
          : '';

      return {
        todayInvoices: todayList,
        dailyBillsCount: billsCount,
        dailySalesAmount: todaySales,
        dailyCollection: invoicePaidToday + paymentReceiptsToday,
        salesSparklinePoints: pts,
        salesSparklinePath: linePath,
        salesSparklineArea: areaPath,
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
            const lsum = inv.items.reduce((s, it) => s + (it.total || 0), 0);
            const sub2 = lsum + (inv.labor || 0) - (inv.discount || 0);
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

  // Live operational summary counts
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

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto">
      {/* Top Executive Overview Strip */}
      <div className="bg-white border border-slate-200/90 rounded-xl px-4 sm:px-5 py-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-slate-900 text-emerald-400 flex items-center justify-center shrink-0 shadow-xs">
            {shop.logoUrl ? (
              <img
                src={shop.logoUrl}
                alt={shop.name}
                className="w-full h-full rounded-lg object-cover"
              />
            ) : (
              <Building2 className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
              {shop.name} — {tr('ড্যাশবোর্ড', 'Dashboard')}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
              <span className="font-mono tabular-nums text-slate-600">{today}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onNavigate('stock_inventory')}
                className="hover:text-emerald-700 font-medium cursor-pointer transition-colors"
              >
                {tr(`${pendingChallansCount} টি পেন্ডিং চালান`, `${pendingChallansCount} pending challans`)}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="hover:text-indigo-700 font-medium cursor-pointer transition-colors"
              >
                {tr(`${inStockCount} টি পণ্য স্টকে`, `${inStockCount} items in stock`)}
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowContactsModal(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-amber-300 border border-slate-700 rounded-lg text-xs font-bold shadow-xs cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{tr('যোগাযোগ / সাপোর্ট', 'Contacts')}</span>
        </button>
      </div>

      {/* 6 Jewel-Toned KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. Daily Invoices */}
        <button
          type="button"
          onClick={() => onNavigate('order')}
          className="text-left bg-gradient-to-br from-blue-600 via-blue-600 to-blue-700 text-white rounded-xl p-5 shadow-md hover:shadow-xl hover:-translate-y-0.5 ring-1 ring-inset ring-white/15 transition-all duration-200 cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex justify-between items-start gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
                {tr('দৈনিক বিল', 'Daily Invoices')}
              </h2>
              <p className="text-xs text-blue-100/90 font-medium mt-0.5">
                {tr('আজকের মোট চালান', 'Today Invoice Count')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-white" />
            </div>
          </div>

          <div className="mt-5 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight text-white">
              {dailyBillsCount}
            </span>
            <span className="text-xs font-semibold text-white/95 bg-white/15 border border-white/20 rounded-md px-2.5 py-0.5 whitespace-nowrap font-mono tabular-nums">
              {dailyBillsCount} {tr('টি বিল', 'Bills')}
            </span>
          </div>

          <div className="mt-4 pt-2.5 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-white/90 group-hover:text-white">
            <span>{tr('বিস্তারিত দেখুন', 'View Details')}</span>
            <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </button>

        {/* 2. Daily Sales (with 7-day real sparkline) */}
        <button
          type="button"
          onClick={() => onNavigate('order')}
          className="text-left bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white rounded-xl p-5 shadow-md hover:shadow-xl hover:-translate-y-0.5 ring-1 ring-inset ring-white/15 transition-all duration-200 cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex justify-between items-start gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
                {tr('দৈনিক বিক্রয়', 'Today Sales')}
              </h2>
              <p className="text-xs text-emerald-100/90 font-medium mt-0.5">
                {tr('আজকের মোট বিক্রয়', 'Today Sales Volume')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <DollarSign className="w-5 h-5 text-white" />
            </div>
          </div>

          <div className="mt-4 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight text-white block truncate">
                ৳ {formatMoney(dailySalesAmount)}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-100/85 mt-1">
                <TrendingUp className="w-3 h-3 shrink-0" />
                <span>{tr('৭ দিনের ধারা', '7-day trend')}</span>
              </span>
            </div>

            <svg
              viewBox="0 0 108 34"
              className="w-24 h-9 shrink-0 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="dashSalesSparkGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              {salesSparklineArea && (
                <path d={salesSparklineArea} fill="url(#dashSalesSparkGrad)" />
              )}
              {salesSparklinePath && (
                <path
                  d={salesSparklinePath}
                  fill="none"
                  stroke="rgba(255,255,255,0.88)"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {salesSparklinePoints.map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.x}
                  cy={pt.y}
                  r={i === salesSparklinePoints.length - 1 ? 2.8 : 1.7}
                  fill="#ffffff"
                  fillOpacity={i === salesSparklinePoints.length - 1 ? 1 : 0.75}
                />
              ))}
            </svg>
          </div>

          <div className="mt-3.5 pt-2.5 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-white/90 group-hover:text-white">
            <span>{tr('বিস্তারিত দেখুন', 'View Details')}</span>
            <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </button>

        {/* 3. Daily Collection */}
        <button
          type="button"
          onClick={() => onNavigate('payment')}
          className="text-left bg-gradient-to-br from-pink-600 via-rose-600 to-rose-700 text-white rounded-xl p-5 shadow-md hover:shadow-xl hover:-translate-y-0.5 ring-1 ring-inset ring-white/15 transition-all duration-200 cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex justify-between items-start gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
                {tr('দৈনিক জমা', 'Daily Collection')}
              </h2>
              <p className="text-xs text-pink-100/90 font-medium mt-0.5">
                {tr('ক্যাশ, ব্যাংক ও বিকাশ', 'Cash, Bank & bKash')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5 text-white" />
            </div>
          </div>

          <div className="mt-5 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight text-white truncate">
              ৳ {formatMoney(dailyCollection)}
            </span>
          </div>

          <div className="mt-4 pt-2.5 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-white/90 group-hover:text-white">
            <span>{tr('বিস্তারিত দেখুন', 'View Details')}</span>
            <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </button>

        {/* 4. Total Due */}
        <button
          type="button"
          onClick={() => onNavigate('due_list')}
          className="text-left bg-gradient-to-br from-red-600 via-rose-700 to-rose-800 text-white rounded-xl p-5 shadow-md hover:shadow-xl hover:-translate-y-0.5 ring-1 ring-inset ring-white/15 transition-all duration-200 cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex justify-between items-start gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
                {tr('মোট বাকি', 'Total Due')}
              </h2>
              <p className="text-xs text-rose-100/90 font-medium mt-0.5">
                {tr('সকল গ্রাহকের বকেয়া', 'Total Outstanding')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5 text-white" />
            </div>
          </div>

          <div className="mt-5 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight text-white truncate">
              ৳ {formatMoney(totalDue)}
            </span>
            <span className="text-xs font-semibold text-white/95 bg-white/15 border border-white/20 rounded-md px-2.5 py-0.5 whitespace-nowrap font-mono tabular-nums shrink-0">
              {customersWithDue.length} {tr('জন গ্রাহক', 'Customers')}
            </span>
          </div>

          <div className="mt-4 pt-2.5 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-white/90 group-hover:text-white">
            <span>{tr('বিস্তারিত দেখুন', 'View Details')}</span>
            <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </button>

        {/* 5. Total Customers */}
        <button
          type="button"
          onClick={() => onNavigate('customer')}
          className="text-left bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-800 text-white rounded-xl p-5 shadow-md hover:shadow-xl hover:-translate-y-0.5 ring-1 ring-inset ring-white/15 transition-all duration-200 cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex justify-between items-start gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
                {tr('মোট গ্রাহক', 'Total Customers')}
              </h2>
              <p className="text-xs text-teal-100/90 font-medium mt-0.5">
                {tr('নিবন্ধিত গ্রাহক সংখ্যা', 'Registered Customers')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-white" />
            </div>
          </div>

          <div className="mt-5 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight text-white">
              {customers.length}
            </span>
            <span className="text-xs font-semibold text-white/90 whitespace-nowrap">
              {tr('জন', 'Total')}
            </span>
          </div>

          <div className="mt-4 pt-2.5 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-white/90 group-hover:text-white">
            <span>{tr('বিস্তারিত দেখুন', 'View Details')}</span>
            <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </button>

        {/* 6. Total Products */}
        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="text-left bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 text-white rounded-xl p-5 shadow-md hover:shadow-xl hover:-translate-y-0.5 ring-1 ring-inset ring-white/15 transition-all duration-200 cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex justify-between items-start gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
                {tr('মোট পণ্য', 'Total Products')}
              </h2>
              <p className="text-xs text-indigo-100/90 font-medium mt-0.5">
                {tr('স্টক ও পণ্যের তালিকা', 'Products Catalog')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5 text-white" />
            </div>
          </div>

          <div className="mt-5 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight text-white">
              {products.length}
            </span>
            <span className="text-xs font-semibold text-white/90 whitespace-nowrap">
              {tr('আইটেম', 'Items')}
            </span>
          </div>

          <div className="mt-4 pt-2.5 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-white/90 group-hover:text-white">
            <span>{tr('বিস্তারিত দেখুন', 'View Details')}</span>
            <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </button>
      </div>

      {/* Quick Actions Strip */}
      <div className="bg-white border border-slate-200/90 rounded-xl px-4 sm:px-5 py-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
          <Zap className="w-4 h-4 text-amber-500 shrink-0" />
          <span>{tr('দ্রুত কাজ (Quick Actions)', 'Quick Actions')}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('order')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('নতুন বিল তৈরি', 'New Order')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('stock_inventory')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Truck className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('স্টক ও চালান', 'Stock & Challan')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('payment')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-pink-600 hover:bg-pink-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Receipt className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('টাকা জমা রশিদ', 'Pay Receipt')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('customer')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('নতুন গ্রাহক', 'New Customer')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Package className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('নতুন পণ্য', 'New Product')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('sales_report')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('রিপোর্ট ও খতিয়ান', 'Sales Report')}</span>
          </button>
        </div>
      </div>

      {/* Main Content Grid: Recent Invoices & Top Due Balances */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Left (2 cols): Recent Invoices */}
        <div className="lg:col-span-2 bg-white border border-slate-200/90 rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="bg-slate-50/70 px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 text-sm truncate">
                  {tr('সাম্প্রতিক বিক্রয় চালান', 'Recent Invoices')}
                </h3>
                <p className="text-[11px] text-slate-500 truncate">
                  {tr('সর্বশেষ ৮টি বিল ও চালানের তালিকা', 'Latest 8 invoices')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('order')}
              className="text-xs text-blue-700 hover:text-blue-800 font-bold inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{tr('সব চালান দেখুন', 'View All')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full min-w-[600px] text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-[11px] uppercase tracking-wide">
                <tr>
                  <th className="py-2.5 px-3.5 text-center">{tr('বিল নং', 'Invoice')}</th>
                  <th className="py-2.5 px-3.5">{tr('গ্রাহকের নাম', 'Customer Name')}</th>
                  <th className="py-2.5 px-3.5">{tr('তারিখ', 'Date')}</th>
                  <th className="py-2.5 px-3.5 text-right">{tr('বিক্রয় মূল্য', 'Total')}</th>
                  <th className="py-2.5 px-3.5 text-right">{tr('জমা', 'Paid')}</th>
                  <th className="py-2.5 px-3.5 text-right">{tr('বাকি', 'Due')}</th>
                  <th className="py-2.5 px-3.5 text-center">{tr('প্রিন্ট', 'Print')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.slice(0, 8).map((inv) => {
                  const lineSum = inv.items.reduce((s, it) => s + (it.total || 0), 0);
                  const sub2 = lineSum + (inv.labor || 0) - (inv.discount || 0);
                  const paid = (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0);
                  const due = sub2 - paid;
                  return (
                    <tr key={inv.no} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3.5 text-center font-mono tabular-nums font-bold text-slate-900">
                        #{inv.no}
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-semibold text-slate-800">{inv.custName}</div>
                        <div className="text-[11px] text-slate-500">
                          {inv.phone || inv.address || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-600 font-mono tabular-nums text-[11px] whitespace-nowrap">
                        {inv.date?.slice(0, 10)}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums font-bold text-slate-900">
                        ৳ {formatMoney(sub2)}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        ৳ {formatMoney(paid)}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums font-bold">
                        {due > 0 ? (
                          <span className="text-rose-700">৳ {formatMoney(due)}</span>
                        ) : (
                          <span className="inline-flex items-center justify-end gap-1 text-emerald-700 font-sans font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{tr('পরিশোধ', 'Paid')}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-center">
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
                            className="px-2 py-1 text-slate-600 hover:text-teal-700 hover:bg-teal-50 rounded-md cursor-pointer text-[11px] font-bold transition-colors"
                          >
                            {tr('চ', 'C')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {invoices.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-10 text-center">
                      <div className="inline-flex p-3 rounded-xl bg-slate-100 text-slate-500 mb-2.5">
                        <FileText className="w-5 h-5" />
                      </div>
                      <p className="text-slate-600 font-medium text-xs mb-3">
                        {tr('এখনো কোনো বিক্রয় চালান তৈরি করা হয়নি।', 'No invoices created yet.')}
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigate('order')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>{tr('প্রথম বিল তৈরি করুন', 'Create First Invoice')}</span>
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right (1 col): Top Due Customers */}
        <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="bg-slate-50/70 px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-lg bg-rose-50 text-rose-600 border border-rose-100 shrink-0">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 text-sm truncate">
                  {tr('সর্বোচ্চ বাকিদার গ্রাহক', 'Top Due Customers')}
                </h3>
                <p className="text-[11px] text-slate-500 truncate">
                  {tr('বকেয়া আদায় তালিকা', 'Top Due Balances')}
                </p>
              </div>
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
                className="px-4 sm:px-5 py-3 hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold text-xs flex items-center justify-center shrink-0">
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
                    className="text-[11px] text-blue-700 hover:text-blue-800 hover:bg-blue-50 px-1.5 py-0.5 rounded font-bold cursor-pointer mt-0.5 inline-block transition-colors"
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

      {/* Bottom Info & Backup Bar */}
      <div className="bg-white border border-slate-200/90 rounded-xl px-4 sm:px-5 py-2.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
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
