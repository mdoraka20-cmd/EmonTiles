import React, { useState } from 'react';
import { AppUser, Customer, Invoice, Payment, Product, ShopConfig, Txn } from '../types';
import { StorageService } from '../services/storage';
import { FirestoreSyncService } from '../services/firestoreSync';
import { Database, Download, Upload, RefreshCw, AlertTriangle, Check, X } from 'lucide-react';
import { getTodayLocalDateStr } from '../utils/numberWords';
import { useLanguage } from '../contexts/LanguageContext';

interface DataBackupViewProps {
  products: Product[];
  customers: Customer[];
  invoices: Invoice[];
  payments: Payment[];
  txns: Txn[];
  shop: ShopConfig;
  currentUser: AppUser;
  onRequireAdminAuth: (actionTitle: string, onExecute: () => void, actionDetails?: string) => void;
  onDataReload: () => void;
}

export const DataBackupView: React.FC<DataBackupViewProps> = ({
  products,
  customers,
  invoices,
  payments,
  txns,
  shop,
  currentUser,
  onRequireAdminAuth,
  onDataReload,
}) => {
  const { tr } = useLanguage();
  const [msg, setMsg] = useState('');
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  // JSON export
  const handleExportJSON = () => {
    const jsonStr = StorageService.exportAllAsJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `InventoryBilling_Backup_${getTodayLocalDateStr()}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setMsg(tr('JSON ব্যাকআপ ডাউনলোড সম্পন্ন হয়েছে!', 'JSON backup downloaded successfully!'));
    setTimeout(() => setMsg(''), 4000);
  };

  // TSV Exports matching original Billing.cs
  const handleExportTSV = (fileKey: string) => {
    let content = '';
    let fileName = '';

    if (fileKey === 'products') {
      fileName = 'products.tsv';
      content = products
        .map((p) =>
          [
            p.id,
            p.code,
            p.category,
            p.name,
            p.isTile ? '1' : '0',
            p.w,
            p.h,
            p.scm,
            p.sftPack,
            p.qtyPack,
            p.rate,
            p.price,
          ].join('\t')
        )
        .join('\n');
    } else if (fileKey === 'customers') {
      fileName = 'customers.tsv';
      content = customers
        .map((c) => [c.id, c.name, c.address, c.phone, c.deal, c.openDue].join('\t'))
        .join('\n');
    } else if (fileKey === 'invoices') {
      fileName = 'invoices.tsv';
      content = invoices
        .map((v) => {
          const itemsStr = v.items
            .map(
              (m) =>
                `${m.productId}~${m.name}~${m.dim}~${m.box}~${m.piece}~${m.sft}~${m.unit}~${m.total}~${
                  m.isTile ? '1' : '0'
                }`
            )
            .join('|');
          return [
            v.no,
            v.date,
            v.custId,
            v.custName,
            v.address,
            v.phone,
            v.deal,
            v.labor,
            v.discount,
            v.prevDue,
            v.cash,
            v.comment,
            itemsStr,
            v.bank,
            v.bkash,
          ].join('\t');
        })
        .join('\n');
    } else if (fileKey === 'payments') {
      fileName = 'payments.tsv';
      content = payments
        .map((p) => [p.id, p.date, p.custId, p.custName, p.amount, p.remark, p.method].join('\t'))
        .join('\n');
    } else if (fileKey === 'txns') {
      fileName = 'txns.tsv';
      content = txns
        .map((t) => [t.id, t.date, t.isIncome ? '1' : '0', t.head, t.amount].join('\t'))
        .join('\n');
    } else if (fileKey === 'shop') {
      fileName = 'shop.txt';
      content = [
        shop.name,
        shop.address,
        shop.phones,
        shop.web,
        (shop.note || '').replace(/\n/g, '\\n'),
        shop.preparedBy,
        shop.startInvoiceNo,
        shop.footerText,
      ].join('\n');
    }

    const blob = new Blob([content], { type: 'text/tab-separated-values;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // JSON import (requires Admin authorization before overwriting Cloud Firestore)
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const jsonContent = reader.result as string;
      onRequireAdminAuth(
        tr('ব্যাকআপ JSON থেকে ডাটা রিস্টোর', 'Restore Data from JSON Backup'),
        async () => {
          setIsBusy(true);
          try {
            const success = await FirestoreSyncService.syncFullRestoreFromJSON(jsonContent);
            if (success) {
              onDataReload();
              setMsg(tr('ডাটা রিস্টোর ও ক্লাউড সিঙ্ক সম্পন্ন হয়েছে!', 'Data restored and cloud synced!'));
            } else {
              setMsg(tr('❌ ভুল ফাইল ফরম্যাট। সঠিক JSON ফাইল প্রদান করুন।', '❌ Invalid file format. Please select a valid JSON file.'));
            }
          } catch {
            setMsg(tr('❌ ফাইল পড়তে সমস্যা হয়েছে।', '❌ Failed to read the file.'));
          } finally {
            setIsBusy(false);
            setTimeout(() => setMsg(''), 4000);
          }
        },
        tr(
          `ফাইল "${file.name}" থেকে ক্লাউড ডাটাবেস রিস্টোর করা হবে। বর্তমান ডাটা প্রতিস্থাপিত হবে।`,
          `Cloud database will be restored from "${file.name}". Current data will be replaced.`
        )
      );
    };
    reader.readAsText(file);
  };

  const executeResetToSample = async () => {
    setIsBusy(true);
    try {
      StorageService.resetToDefaults();
      const jsonStr = StorageService.exportAllAsJSON();
      await FirestoreSyncService.syncFullRestoreFromJSON(jsonStr);
      onDataReload();
      setIsResetModalOpen(false);
      setMsg(
        tr(
          'ডিফল্ট নমুনা ডাটা সফলভাবে সেট এবং ক্লাউড সিঙ্ক করা হয়েছে (ইউজার একাউন্ট অক্ষুণ্ণ রয়েছে)।',
          'Default sample data restored and cloud synced (user accounts preserved).'
        )
      );
    } catch {
      setMsg(tr('❌ ডাটা রিসেট করতে সমস্যা হয়েছে।', '❌ Failed to reset data.'));
    } finally {
      setIsBusy(false);
      setTimeout(() => setMsg(''), 5000);
    }
  };

  const handleRequestResetToSample = () => {
    onRequireAdminAuth(
      tr('নমুনা ডেমো ডাটা রিসেট (Demo Data Reset)', 'Sample Demo Data Reset'),
      () => setIsResetModalOpen(true),
      tr(
        'সতর্কতা: এটি পুরো ব্যবসার চালান, ক্রেতা ও পণ্য ডেমো ডাটায় রিসেট করবে।',
        'Warning: This will reset all invoices, customers, and products to sample demo data.'
      )
    );
  };

  return (
    <div className="p-3 sm:p-6 max-w-4xl mx-auto space-y-4 text-xs">
      <div className="bg-white border border-slate-300 rounded-lg p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-emerald-700" />
            <h3 className="font-bold text-sm text-slate-800">
              {tr('ডাটা ব্যাকআপ, রিস্টোর ও TSV এক্সপোর্ট (Data Management)', 'Data Backup, Restore & TSV Export')}
            </h3>
          </div>
          {msg && (
            <span className="text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded border border-emerald-300 font-semibold flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> {msg}
            </span>
          )}
        </div>

        {/* Info card */}
        <div className="bg-slate-50 border border-slate-200 rounded p-3 text-slate-600 leading-relaxed">
          <p className="font-semibold text-slate-800 mb-1">
            {tr('ক্লাউড ও লোকাল ডাটা স্টোরেজ সংক্রান্ত তথ্য:', 'Cloud & Local Data Storage Info:')}
          </p>
          <p>
            {tr(
              'আপনার সকল বিল, গ্রাহক, পণ্য ও হিসাব রিয়েল-টাইম ক্লাউড ডাটাবেস (Firestore) এবং ব্রাউজারের লোকাল স্টোরেজে সংরক্ষিত থাকে।',
              'All your invoices, customers, products and accounts are stored in real-time Cloud Database (Firestore) and browser local storage.'
            )}
          </p>
          <p className="mt-1">
            {tr(
              'নিয়মিত সম্পূর্ণ JSON ব্যাকআপ ডাউনলোড করে রাখুন — যেকোনো সময় ১টি JSON ফাইল থেকেই পুরো ব্যবসার ডাটা ফিরিয়ে আনা যাবে।',
              'Download a full JSON backup regularly — the entire business database can be restored anytime from a single JSON file.'
            )}
          </p>
        </div>

        {/* Section 1: Full JSON Backup & Restore */}
        <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50 space-y-3">
          <h4 className="font-bold text-slate-800 text-sm">
            {tr('১. সম্পূর্ণ ডাটা ব্যাকআপ ও রিস্টোর (Full Backup)', '1. Full Data Backup & Restore (JSON)')}
          </h4>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleExportJSON}
              disabled={isBusy}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white rounded font-bold cursor-pointer transition shadow-xs flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              {tr('ব্যাকআপ ডাউনলোড (Download Backup JSON)', 'Download Backup JSON')}
            </button>

            <label className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded font-bold cursor-pointer transition shadow-xs flex items-center gap-1.5">
              <Upload className="w-4 h-4" />
              {isBusy
                ? tr('প্রসেস হচ্ছে...', 'Processing...')
                : tr('ব্যাকআপ ফাইল থেকে রিস্টোর (Restore from JSON)', 'Restore from Backup JSON')}
              <input type="file" accept=".json" disabled={isBusy} onChange={handleImportJSON} className="hidden" />
            </label>
          </div>
        </div>

        {/* Section 2: Original TSV Files Export */}
        <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50 space-y-3">
          <h4 className="font-bold text-slate-800 text-sm">
            {tr(
              '২. অরিজিনাল সফটওয়্যার ফরম্যাটে TSV ফাইল এক্সপোর্ট (Original Format TSV)',
              '2. Export Original Format TSV Files'
            )}
          </h4>
          <p className="text-[11px] text-slate-500">
            {tr(
              'এই ফাইলগুলো Windows Desktop সফটওয়্যারের Data ফোল্ডারে কপি করে সরাসরি ব্যবহার করা যায়।',
              'These TSV files can be directly copied into the Windows Desktop software Data folder.'
            )}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              onClick={() => handleExportTSV('products')}
              className="p-2 bg-white border border-slate-300 hover:border-emerald-600 rounded font-semibold text-slate-800 transition cursor-pointer flex items-center justify-between"
            >
              <span>products.tsv</span>
              <Download className="w-3.5 h-3.5 text-slate-500" />
            </button>
            <button
              onClick={() => handleExportTSV('customers')}
              className="p-2 bg-white border border-slate-300 hover:border-emerald-600 rounded font-semibold text-slate-800 transition cursor-pointer flex items-center justify-between"
            >
              <span>customers.tsv</span>
              <Download className="w-3.5 h-3.5 text-slate-500" />
            </button>
            <button
              onClick={() => handleExportTSV('invoices')}
              className="p-2 bg-white border border-slate-300 hover:border-emerald-600 rounded font-semibold text-slate-800 transition cursor-pointer flex items-center justify-between"
            >
              <span>invoices.tsv</span>
              <Download className="w-3.5 h-3.5 text-slate-500" />
            </button>
            <button
              onClick={() => handleExportTSV('payments')}
              className="p-2 bg-white border border-slate-300 hover:border-emerald-600 rounded font-semibold text-slate-800 transition cursor-pointer flex items-center justify-between"
            >
              <span>payments.tsv</span>
              <Download className="w-3.5 h-3.5 text-slate-500" />
            </button>
            <button
              onClick={() => handleExportTSV('txns')}
              className="p-2 bg-white border border-slate-300 hover:border-emerald-600 rounded font-semibold text-slate-800 transition cursor-pointer flex items-center justify-between"
            >
              <span>txns.tsv</span>
              <Download className="w-3.5 h-3.5 text-slate-500" />
            </button>
            <button
              onClick={() => handleExportTSV('shop')}
              className="p-2 bg-white border border-slate-300 hover:border-emerald-600 rounded font-semibold text-slate-800 transition cursor-pointer flex items-center justify-between"
            >
              <span>shop.txt</span>
              <Download className="w-3.5 h-3.5 text-slate-500" />
            </button>
          </div>
        </div>

        {/* Section 3: Reset / Seed demo (Admin Only + Protected Confirmation) */}
        {currentUser.role === 'admin' && (
          <div className="border border-rose-200 rounded-lg p-4 bg-rose-50/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-rose-950 text-xs flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                {tr('নমুনা ডেমো ডাটা রিসেট (Admin Only - Sample Demo Data)', 'Sample Demo Data Reset (Admin Only)')}
              </h4>
              <p className="text-[11px] text-rose-800 mt-0.5">
                {tr(
                  'সতর্কতা: রিসেট করলে ক্লাউডের সকল বর্তমান ইনভয়েস, ক্রেতা ও পণ্যের ডাটা মুছে শুরুর ডেমো ডাটা বসবে (শুধু ইউজার লগিন থাকবে)।',
                  'Warning: Resetting will erase current cloud invoices, customers and products and restore initial demo data (user accounts stay intact).'
                )}
              </p>
            </div>
            <button
              onClick={handleRequestResetToSample}
              disabled={isBusy}
              className="px-3 py-1.5 bg-rose-700 hover:bg-rose-600 disabled:opacity-50 text-white rounded font-semibold transition cursor-pointer flex items-center gap-1 text-xs shadow-xs shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {tr('ডেমো ডাটা রিসেট', 'Reset Demo Data')}
            </button>
          </div>
        )}
      </div>

      {/* Explicit Confirmation Modal for Sample Demo Reset */}
      {isResetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border-2 border-rose-500 overflow-hidden text-xs">
            <div className="bg-rose-700 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 text-amber-200" />
                <span>{tr('সতর্কতা: ডেমো ডাটা রিসেট নিশ্চিত করুন', 'Warning: Confirm Demo Data Reset')}</span>
              </div>
              <button
                onClick={() => setIsResetModalOpen(false)}
                className="p-1 hover:bg-rose-600 rounded text-rose-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-slate-800 leading-relaxed font-medium">
                {tr(
                  'আপনি কি নিশ্চিতভাবে সকল বর্তমান ইনভয়েস, ক্রেতা, পেমেন্ট, পণ্য ও দোকানের তথ্য মুছে শুরুর নমুনা ডেমো ডাটায় ফিরে যেতে চান?',
                  'Are you sure you want to delete all current invoices, customers, payments, products and shop details and restore initial sample demo data?'
                )}
              </p>
              <div className="p-2.5 bg-amber-50 border border-amber-300 rounded text-amber-900 text-[11px]">
                {tr(
                  'এটি ক্লাউড ডাটাবেস থেকেও সকল বর্তমান রেকর্ড মুছে ফেলবে। তবে আপনার এডমিন ও স্টাফ ইউজার একাউন্ট অক্ষুণ্ণ থাকবে। আগে JSON ব্যাকআপ ডাউনলোড করে নেওয়ার পরামর্শ দেওয়া হলো।',
                  'This will erase all current records from Cloud Database as well, while keeping your Admin and Staff accounts. Downloading a JSON backup first is recommended.'
                )}
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsResetModalOpen(false)}
                  disabled={isBusy}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded cursor-pointer"
                >
                  {tr('বাতিল করুন', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={executeResetToSample}
                  disabled={isBusy}
                  className="px-4 py-2 bg-rose-700 hover:bg-rose-600 disabled:opacity-50 text-white font-bold rounded cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                  {isBusy ? tr('রিসেট হচ্ছে...', 'Resetting...') : tr('হ্যাঁ, রিসেট করুন', 'Yes, Reset Data')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
