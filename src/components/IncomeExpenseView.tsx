import React, { useState, useEffect } from 'react';
import { Txn } from '../types';
import { StorageService } from '../services/storage';
import { formatMoney, parseNum, getTodayLocalDateStr } from '../utils/numberWords';
import { useLanguage } from '../contexts/LanguageContext';
import { TrendingUp, Trash2, Plus, Check } from 'lucide-react';

interface IncomeExpenseViewProps {
  txns: Txn[];
  onSaveTxn: (t: Txn) => void;
  onDeleteTxn: (id: number) => void;
  currentUser?: any;
  onRequireAdminAuth?: (actionTitle: string, onExecute: () => void, actionDetails?: string) => void;
}

export const IncomeExpenseView: React.FC<IncomeExpenseViewProps> = ({
  txns,
  onSaveTxn,
  onDeleteTxn,
  onRequireAdminAuth,
}) => {
  const { tr } = useLanguage();
  const [date, setDate] = useState<string>(() => getTodayLocalDateStr());
  const [isIncome, setIsIncome] = useState<boolean>(false);
  const [head, setHead] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [selectedTxn, setSelectedTxn] = useState<Txn | null>(null);

  useEffect(() => {
    if (selectedTxn) {
      const live = txns.find((t) => t.id === selectedTxn.id) || null;
      if (!live) setSelectedTxn(null);
      else if (live !== selectedTxn) setSelectedTxn(live);
    }
  }, [txns, selectedTxn]);

  const todayStr = getTodayLocalDateStr();
  const todayIncome = txns
    .filter((t) => t.isIncome && t.date === todayStr)
    .reduce((s, t) => s + (t.amount || 0), 0);
  const todayExpense = txns
    .filter((t) => !t.isIncome && t.date === todayStr)
    .reduce((s, t) => s + (t.amount || 0), 0);

  const handleSave = () => {
    const amtVal = parseNum(amount);
    if (amtVal <= 0) {
      alert(tr('সঠিক পরিমাণ দিন।', 'Please enter a valid amount.'));
      return;
    }

    const t: Txn = {
      id: StorageService.nextTxnId(),
      date,
      isIncome,
      head: head.trim() || (isIncome ? tr('বিবিধ আয়', 'Misc Income') : tr('দৈনিক খরচ', 'Daily Expense')),
      amount: amtVal,
    };

    onSaveTxn(t);
    setHead('');
    setAmount('');
  };

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-4 text-xs">
      {/* Entry Form */}
      <div className="bg-white border border-slate-300 rounded-lg p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
          <TrendingUp className="w-5 h-5 text-emerald-700" />
          <h3 className="font-bold text-sm text-slate-800">
            {tr('দোকানের আয়-ব্যয় (Income & Expense Entry)', 'Income & Expense Entry')}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-slate-700 font-semibold">{tr('তারিখ (Date) :', 'Date :')}</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-900"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-slate-700 font-semibold">{tr('ধরন (Type) :', 'Type :')}</label>
            <select
              value={isIncome ? 'income' : 'expense'}
              onChange={(e) => setIsIncome(e.target.value === 'income')}
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold text-slate-800"
            >
              <option value="expense">{tr('খরচ (Expense)', 'Expense')}</option>
              <option value="income">{tr('আয় (Income)', 'Income')}</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-slate-700 font-semibold">{tr('বিবরণ / খাত (Head) : *', 'Description / Head : *')}</label>
            <input
              type="text"
              value={head}
              onChange={(e) => setHead(e.target.value)}
              placeholder={tr('যেমন: লেবার খরচ, চা-নাস্তা, পরিবহন ভাড়া, ইত্যাদি', 'e.g. Labor cost, snacks, transport fare...')}
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-slate-700 font-semibold">{tr('পরিমাণ (Amount ৳) : *', 'Amount (৳) : *')}</label>
            <input
              type="text"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono font-bold text-slate-900"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
          <button
            onClick={handleSave}
            className="px-5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-bold cursor-pointer transition shadow-xs flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            {tr('সংরক্ষণ (Save)', 'Save')}
          </button>
        </div>
      </div>

      {/* History Table */}
      <div className="bg-white border border-slate-300 rounded-lg shadow-2xs overflow-hidden">
        <div className="p-3 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
          <h4 className="font-bold text-slate-800 text-xs">
            {tr('আয়-ব্যয়ের তালিকা (Recent Transactions)', 'Recent Transactions')}
          </h4>
          <span className="text-slate-500 font-medium">
            {tr(`মোট এন্ট্রি: ${txns.length} টি`, `Total Entries: ${txns.length}`)}
          </span>
        </div>

        <div className="overflow-x-auto max-h-[380px]">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 sticky top-0">
              <tr>
                <th className="p-2 text-center w-14">{tr('আইডি', 'ID')}</th>
                <th className="p-2 w-28">{tr('তারিখ', 'Date')}</th>
                <th className="p-2 w-28 text-center">{tr('ধরন (Type)', 'Type')}</th>
                <th className="p-2">{tr('বিবরণ (Head)', 'Description')}</th>
                <th className="p-2 text-right w-28">{tr('পরিমাণ (৳)', 'Amount (৳)')}</th>
                <th className="p-2 text-center w-16">{tr('মুছুন', 'Del')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {txns.map((t) => {
                const isSelected = selectedTxn?.id === t.id;
                return (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedTxn(t)}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="p-2 text-center font-mono font-bold text-slate-700">{t.id}</td>
                    <td className="p-2 font-mono text-slate-600">{t.date}</td>
                    <td className="p-2 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          t.isIncome
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-rose-100 text-rose-800 border border-rose-300'
                        }`}
                      >
                        {t.isIncome ? tr('আয় (Income)', 'Income') : tr('খরচ (Expense)', 'Expense')}
                      </span>
                    </td>
                    <td className="p-2 font-medium text-slate-900">{t.head}</td>
                    <td
                      className={`p-2 text-right font-mono font-bold ${
                        t.isIncome ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      ৳ {formatMoney(t.amount)}
                    </td>
                    <td className="p-2 text-center">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const executeDelete = () => onDeleteTxn(t.id);
                          if (onRequireAdminAuth) {
                            onRequireAdminAuth(
                              tr(`আয়-ব্যয় এন্ট্রি #${t.id} মুছে ফেলা`, `Delete Transaction #${t.id}`),
                              executeDelete,
                              tr(
                                `${t.isIncome ? 'আয়' : 'ব্যয়'}: ${t.head} | পরিমাণ: ৳ ${formatMoney(t.amount)} | তারিখ: ${t.date}`,
                                `${t.isIncome ? 'Income' : 'Expense'}: ${t.head} | Amount: ৳ ${formatMoney(t.amount)} | Date: ${t.date}`
                              )
                            );
                          } else {
                            executeDelete();
                          }
                        }}
                        className="p-1 text-slate-400 hover:text-rose-700 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {txns.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-400">
                    {tr('কোনো আয়-ব্যয়ের রেকর্ড নেই', 'No income/expense records found')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Totals */}
        <div className="p-3 bg-slate-100 border-t border-slate-300 flex flex-wrap justify-between items-center text-xs font-mono font-bold text-slate-800">
          <span className="text-emerald-800">{tr('আজকের আয়:', "Today's Income:")} ৳ {formatMoney(todayIncome)}</span>
          <span className="text-rose-800">{tr('আজকের খরচ:', "Today's Expense:")} ৳ {formatMoney(todayExpense)}</span>
          <span className="text-slate-900 text-sm">
            {tr('আজকের ব্যালেন্স:', "Today's Balance:")} ৳ {formatMoney(todayIncome - todayExpense)}
          </span>
        </div>
      </div>
    </div>
  );
};
