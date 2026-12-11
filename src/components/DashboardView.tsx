import React, { useState } from 'react';
import { Customer, Invoice, Payment, Product, ShopConfig, AppUser, ContactsInfo } from '../types';
import { defaultContactsInfo } from '../services/storage';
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

  // Daily invoices
  const todayInvoices = invoices.filter((inv) => (inv.date || '').startsWith(today));
  const dailyBillsCount = todayInvoices.length;

  // Daily sales (Sub2 total)
  const dailySalesAmount = todayInvoices.reduce((sum, inv) => {
    const lineSum = inv.items.reduce((s, it) => s + (it.total || 0), 0);
    const sub2 = lineSum + (inv.labor || 0) - (inv.discount || 0);
    return sum + sub2;
  }, 0);

  // Daily collections: (cash+bank+bkash from today's invoices) + (today's payment receipts)
  const invoicePaidToday = todayInvoices.reduce(
    (sum, inv) => sum + (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0),
    0
  );
  const paymentReceiptsToday = payments
    .filter((p) => (p.date || '').startsWith(today))
    .reduce((sum, p) => sum + (p.amount || 0), 0);
  const dailyCollection = invoicePaidToday + paymentReceiptsToday;

  // Total Outstanding Due
  let totalDue = 0;
  const customersWithDue = customers
    .map((cust) => {
      let b = cust.openDue || 0;
      for (const inv of invoices) {
        if (inv.custId === cust.id) {
          const lsum = inv.items.reduce((s, it) => s + (it.total || 0), 0);
          const sub2 = lsum + (inv.labor || 0) - (inv.discount || 0);
          const paid = (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0);
          b += sub2 - paid;
        }
      }
      for (const p of payments) {
        if (p.custId === cust.id) {
          b -= (p.amount || 0) + (p.discount || 0);
        }
      }
      if (b > 0) totalDue += b;
      return { ...cust, currentDue: b };
    })
    .filter((c) => c.currentDue > 0)
    .sort((a, b) => b.currentDue - a.currentDue);

  const tiles = [
    {
      title: tr('দৈনিক বিল', 'Daily Invoices'),
      subtitle: tr('আজকের মোট চালান', 'Today Invoice Count'),
      value: String(dailyBillsCount),
      unit: tr('টি বিল', 'Bills'),
      bgClass: 'bg-blue-600 hover:bg-blue-700',
      iconBg: 'bg-blue-500/40',
      icon: FileText,
      action: () => onNavigate('order'),
    },
    {
      title: tr('দৈনিক বিক্রয়', 'Today Sales'),
      subtitle: tr('আজকের মোট বিক্রয়', 'Today Sales Volume'),
      value: `৳ ${formatMoney(dailySalesAmount)}`,
      unit: '',
      bgClass: 'bg-emerald-700 hover:bg-emerald-800',
      iconBg: 'bg-emerald-600/40',
      icon: DollarSign,
      action: () => onNavigate('order'),
    },
    {
      title: tr('দৈনিক জমা', 'Daily Collection'),
      subtitle: tr('ক্যাশ, ব্যাংক ও বিকাশ', 'Cash, Bank & bKash'),
      value: `৳ ${formatMoney(dailyCollection)}`,
      unit: '',
      bgClass: 'bg-pink-700 hover:bg-pink-800',
      iconBg: 'bg-pink-600/40',
      icon: CreditCard,
      action: () => onNavigate('payment'),
    },
    {
      title: tr('মোট বাকি', 'Total Due'),
      subtitle: tr('সকল গ্রাহকের বকেয়া', 'Total Outstanding'),
      value: `৳ ${formatMoney(totalDue)}`,
      unit: tr(`${customersWithDue.length} জন গ্রাহক`, `${customersWithDue.length} Customers`),
      bgClass: 'bg-rose-800 hover:bg-rose-900',
      iconBg: 'bg-rose-700/40',
      icon: AlertCircle,
      action: () => onNavigate('due_list'),
    },
    {
      title: tr('মোট গ্রাহক', 'Total Customers'),
      subtitle: tr('নিবন্ধিত গ্রাহক সংখ্যা', 'Registered Customers'),
      value: String(customers.length),
      unit: tr('জন', 'Total'),
      bgClass: 'bg-teal-700 hover:bg-teal-800',
      iconBg: 'bg-teal-600/40',
      icon: Users,
      action: () => onNavigate('customer'),
    },
    {
      title: tr('মোট পণ্য', 'Total Products'),
      subtitle: tr('স্টক ও পণ্যের তালিকা', 'Products Catalog'),
      value: String(products.length),
      unit: tr('আইটেম', 'Items'),
      bgClass: 'bg-indigo-700 hover:bg-indigo-800',
      iconBg: 'bg-indigo-600/40',
      icon: Package,
      action: () => onNavigate('products'),
    },
  ];

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto">
      {/* Top Status & Contacts Bar */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0 animate-pulse"></span>
          <h1 className="text-sm sm:text-base font-bold text-slate-800 truncate">
            {shop.name} — {tr('ড্যাশবোর্ড', 'Dashboard')}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowContactsModal(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/40 rounded-md text-xs font-bold shadow-xs cursor-pointer transition whitespace-nowrap shrink-0"
        >
          <Phone className="w-3.5 h-3.5 text-emerald-400" />
          <span>{tr('যোগাযোগ / সাপোর্ট', 'Contacts')}</span>
        </button>
      </div>

      {/* 6 Colored KPI Metric Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {tiles.map((tile, idx) => {
          const Icon = tile.icon;
          return (
            <button
              key={idx}
              type="button"
              onClick={tile.action}
              className={`text-left ${tile.bgClass} text-white rounded-lg p-4 sm:p-5 shadow-md hover:shadow-lg transition-all cursor-pointer group flex flex-col justify-between`}
            >
              <div className="flex justify-between items-start gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
                    {tile.title}
                  </h2>
                  <p className="text-[11px] text-white/80 font-medium mt-0.5">{tile.subtitle}</p>
                </div>
                <div className={`w-10 h-10 rounded-lg ${tile.iconBg} flex items-center justify-center shrink-0`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
              </div>

              <div className="mt-4 flex items-baseline justify-between gap-2">
                <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight text-white">
                  {tile.value}
                </span>
                {tile.unit && (
                  <span className="text-xs font-semibold text-white/90 whitespace-nowrap">
                    {tile.unit}
                  </span>
                )}
              </div>

              <div className="mt-3 pt-2 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-white/90 group-hover:text-white">
                <span>{tr('বিস্তারিত দেখুন', 'View Details')}</span>
                <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Quick Actions Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
          {tr('দ্রুত কাজ (Quick Actions)', 'Quick Actions')}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('order')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold transition cursor-pointer shadow-xs whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>{tr('নতুন বিল তৈরি', 'New Order')}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('payment')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-pink-700 hover:bg-pink-800 text-white rounded-md text-xs font-bold transition cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>{tr('টাকা জমা রশিদ', 'Pay Receipt')}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('customer')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-md text-xs font-bold transition cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5" />
            <span>{tr('নতুন গ্রাহক', 'New Customer')}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white rounded-md text-xs font-bold transition cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Package className="w-3.5 h-3.5" />
            <span>{tr('নতুন পণ্য', 'New Product')}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('sales_report')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-md text-xs font-bold transition cursor-pointer shadow-xs whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{tr('রিপোর্ট ও খতিয়ান', 'Sales Report')}</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Recent Invoices & Top Due Balances */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left (2 cols): Recent Invoices */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden flex flex-col">
          <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600 shrink-0" />
              <div>
                <h3 className="font-bold text-slate-800 text-sm">
                  {tr('সাম্প্রতিক বিক্রয় চালান', 'Recent Invoices')}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {tr('সর্বশেষ ৮টি বিল ও চালানের তালিকা', 'Latest 8 invoices')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('order')}
              className="text-xs text-blue-700 hover:text-blue-800 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>{tr('সব চালান দেখুন', 'View All')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full min-w-[580px] text-xs text-left">
              <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="py-2.5 px-3 text-center">{tr('বিল নং', 'Invoice')}</th>
                  <th className="py-2.5 px-3">{tr('গ্রাহকের নাম', 'Customer Name')}</th>
                  <th className="py-2.5 px-3">{tr('তারিখ', 'Date')}</th>
                  <th className="py-2.5 px-3 text-right">{tr('বিক্রয় মূল্য', 'Total')}</th>
                  <th className="py-2.5 px-3 text-right">{tr('জমা', 'Paid')}</th>
                  <th className="py-2.5 px-3 text-right">{tr('বাকি', 'Due')}</th>
                  <th className="py-2.5 px-3 text-center">{tr('প্রিন্ট', 'Print')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {invoices.slice(0, 8).map((inv) => {
                  const lineSum = inv.items.reduce((s, it) => s + (it.total || 0), 0);
                  const sub2 = lineSum + (inv.labor || 0) - (inv.discount || 0);
                  const paid = (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0);
                  const due = sub2 - paid;
                  return (
                    <tr key={inv.no} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums font-bold text-slate-900">
                        #{inv.no}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-800">{inv.custName}</div>
                        <div className="text-[11px] text-slate-500">{inv.phone || inv.address || '—'}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 font-mono tabular-nums text-[11px] whitespace-nowrap">
                        {inv.date?.slice(0, 10)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                        ৳ {formatMoney(sub2)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        ৳ {formatMoney(paid)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">
                        {due > 0 ? (
                          <span className="text-rose-700">৳ {formatMoney(due)}</span>
                        ) : (
                          <span className="text-emerald-700 font-sans font-semibold">
                            {tr('পরিশোধ', 'Paid')}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => onPrintInvoice(inv, false)}
                            title={tr('বিল প্রিন্ট (Invoice)', 'Print Invoice')}
                            className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded cursor-pointer transition"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrintInvoice(inv, true)}
                            title={tr('চালান প্রিন্ট (Challan)', 'Print Challan')}
                            className="px-1.5 py-1 text-slate-600 hover:text-teal-700 hover:bg-teal-50 rounded cursor-pointer text-[11px] font-bold transition"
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
                    <td colSpan={7} className="p-8 text-center">
                      <div className="inline-flex p-3 rounded-lg bg-slate-100 text-slate-500 mb-2">
                        <FileText className="w-5 h-5" />
                      </div>
                      <p className="text-slate-600 font-medium text-xs mb-3">
                        {tr('এখনো কোনো বিক্রয় চালান তৈরি করা হয়নি।', 'No invoices created yet.')}
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigate('order')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold cursor-pointer transition"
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
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden flex flex-col">
          <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
              <div>
                <h3 className="font-bold text-slate-800 text-sm">
                  {tr('সর্বোচ্চ বাকিদার গ্রাহক', 'Top Due Customers')}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {tr('বকেয়া আদায় তালিকা', 'Top Due Balances')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('due_list')}
              className="text-xs text-rose-700 hover:text-rose-800 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>{tr('সব দেখুন', 'View All')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-200 flex-1 overflow-y-auto max-h-[380px]">
            {customersWithDue.slice(0, 6).map((c) => (
              <div
                key={c.id}
                className="px-4 py-3 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-rose-100 border border-rose-200 text-rose-800 font-bold text-xs flex items-center justify-center shrink-0">
                    {(c.name || '?').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-xs text-slate-800 truncate">{c.name}</h4>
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
                    className="text-[11px] text-blue-700 hover:text-blue-800 font-bold cursor-pointer mt-0.5 inline-block"
                  >
                    {tr('জমা নিন →', 'Collect →')}
                  </button>
                </div>
              </div>
            ))}
            {customersWithDue.length === 0 && (
              <div className="p-8 text-center text-slate-500 text-xs">
                {tr('কোনো বাকি অবশিষ্ট নেই! সব হিসাব পরিশোধিত।', 'No outstanding due! All accounts cleared.')}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Info & Backup Bar */}
      <div className="bg-slate-100 border border-slate-200 rounded-md p-2.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
        <span>
          {shop.name} · {shop.address} · {shop.phones}
        </span>
        {currentUser?.role === 'admin' && (
          <button
            type="button"
            onClick={() => onNavigate('data_backup')}
            className="inline-flex items-center gap-1.5 text-xs text-indigo-700 hover:text-indigo-800 font-bold cursor-pointer transition"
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
                  <span>{tr('মোবাইল:', 'Mobile:')} {resolvedContacts.phones}</span>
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
