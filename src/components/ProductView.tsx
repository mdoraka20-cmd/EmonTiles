import React, { useState, useEffect } from 'react';
import { Invoice, Product } from '../types';
import { StorageService } from '../services/storage';
import { FirestoreSyncService } from '../services/firestoreSync';
import { formatMoney, formatQty, formatQty4, parseNum } from '../utils/numberWords';
import { useLanguage } from '../contexts/LanguageContext';
import {
  Package,
  Search,
  Plus,
  Save,
  Trash2,
  Check,
  Edit2,
  Tag,
  Tags,
  X,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Building2,
  Award,
  Filter,
} from 'lucide-react';

interface ProductViewProps {
  products: Product[];
  invoices?: Invoice[];
  onSaveProduct: (prod: Product) => void;
  onDeleteProduct: (id: number) => void;
  onProductsReload?: () => void;
  currentUser?: any;
  onRequireAdminAuth?: (actionTitle: string, onExecute: () => void, actionDetails?: string) => void;
}

export const ProductView: React.FC<ProductViewProps> = ({
  products,
  invoices = [],
  onSaveProduct,
  onDeleteProduct,
  onProductsReload,
  currentUser,
  onRequireAdminAuth,
}) => {
  const { tr } = useLanguage();
  const [selectedProd, setSelectedProd] = useState<Product | null>(null);

  const [code, setCode] = useState('');
  const [category, setCategory] = useState('');
  const [vendor, setVendor] = useState('');
  const [grade, setGrade] = useState<'A' | 'B' | 'C' | string>('A');
  const [name, setName] = useState('');
  const [isTile, setIsTile] = useState(true);
  const [w, setW] = useState('');
  const [h, setH] = useState('');
  const [scm, setScm] = useState('');
  const [sftPack, setSftPack] = useState('');
  const [qtyPack, setQtyPack] = useState('');
  const [rate, setRate] = useState('');
  const [price, setPrice] = useState('');

  const [searchQuery, setSearchQuery] = useState('');

  // Category Management State
  const [categories, setCategories] = useState<string[]>(() => StorageService.getCategories());
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [categorySearchQuery, setCategorySearchQuery] = useState('');
  const [editingCatOriginal, setEditingCatOriginal] = useState<string | null>(null);
  const [editingCatNewName, setEditingCatNewName] = useState('');
  const [catFeedbackMsg, setCatFeedbackMsg] = useState('');

  // Vendor Management State
  const [vendors, setVendors] = useState<string[]>(() => StorageService.getVendors());
  const [isVendorModalOpen, setIsVendorModalOpen] = useState(false);
  const [newVendorInput, setNewVendorInput] = useState('');
  const [vendorSearchQuery, setVendorSearchQuery] = useState('');
  const [editingVendorOriginal, setEditingVendorOriginal] = useState<string | null>(null);
  const [editingVendorNewName, setEditingVendorNewName] = useState('');
  const [vendorFeedbackMsg, setVendorFeedbackMsg] = useState('');

  // Table Filters
  const [filterVendor, setFilterVendor] = useState<string>('all');
  const [filterGrade, setFilterGrade] = useState<string>('all');

  // Product Delete Confirmation / Invoiced Block Modal State
  const [deleteDialog, setDeleteDialog] = useState<{
    mode: 'confirm' | 'blocked';
    product: Product;
    usedInvoiceNos: number[];
  } | null>(null);

  // Keep categories, vendors, and selected product in sync with Storage / Firebase live changes
  useEffect(() => {
    const handleStorage = () => {
      setCategories(StorageService.getCategories());
      setVendors(StorageService.getVendors());
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('app-storage-updated', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('app-storage-updated', handleStorage);
    };
  }, []);

  useEffect(() => {
    if (selectedProd) {
      const live = products.find((p) => p.id === selectedProd.id) || null;
      if (!live) {
        setSelectedProd(null);
      } else if (live !== selectedProd) {
        setSelectedProd(live);
      }
    }
  }, [products, selectedProd]);

  const showCatMsg = (msg: string) => {
    setCatFeedbackMsg(msg);
    setTimeout(() => setCatFeedbackMsg(''), 4000);
  };

  const showVendorMsg = (msg: string) => {
    setVendorFeedbackMsg(msg);
    setTimeout(() => setVendorFeedbackMsg(''), 4000);
  };

  const handleAddVendor = (nameToUse?: string) => {
    const target = (nameToUse !== undefined ? nameToUse : newVendorInput).trim();
    if (!target) {
      alert(tr('অনুগ্রহ করে ভেন্ডর / ব্র্যান্ডের নাম লিখুন।', 'Please enter a vendor / brand name.'));
      return;
    }
    const updated = StorageService.addVendor(target);
    setVendors(updated);
    FirestoreSyncService.syncMetadataLists(undefined, updated).catch(console.error);
    setVendor(target);
    setNewVendorInput('');
    showVendorMsg(tr(`ভেন্ডর "${target}" সফলভাবে যোগ করা হয়েছে!`, `Vendor "${target}" added successfully!`));
  };

  const handleSaveRenameVendor = (oldName: string) => {
    const trimmedNew = editingVendorNewName.trim();
    if (!trimmedNew) {
      alert(tr('ভেন্ডরের নতুন নাম দিন।', 'Enter a new vendor name.'));
      return;
    }
    if (trimmedNew.toLowerCase() === oldName.toLowerCase()) {
      setEditingVendorOriginal(null);
      return;
    }
    const { updatedVendors, affectedCount, affectedProducts } = StorageService.renameVendor(oldName, trimmedNew);
    setVendors(updatedVendors);
    FirestoreSyncService.syncMetadataLists(undefined, updatedVendors).catch(console.error);
    if (affectedProducts.length > 0) {
      FirestoreSyncService.syncSaveProducts(affectedProducts).catch(console.error);
    }
    if (vendor.toLowerCase() === oldName.toLowerCase()) {
      setVendor(trimmedNew);
    }
    setEditingVendorOriginal(null);
    onProductsReload?.();
    showVendorMsg(
      tr(
        `ভেন্ডর "${oldName}" পরিবর্তন করে "${trimmedNew}" করা হয়েছে! ${
          affectedCount > 0 ? `(${affectedCount} টি পণ্যে স্বয়ংক্রিয়ভাবে আপডেট হয়েছে)` : ''
        }`,
        `Vendor "${oldName}" renamed to "${trimmedNew}"! ${
          affectedCount > 0 ? `(Auto-updated across ${affectedCount} product(s))` : ''
        }`
      )
    );
  };

  const handleDeleteVendor = (vendorName: string, usageCount: number) => {
    const warningText =
      usageCount > 0
        ? tr(
            `"${vendorName}" ভেন্ডরটি ${usageCount} টি পণ্যে ব্যবহৃত হচ্ছে! আপনি কি এটি ভেন্ডর তালিকা থেকে কমাতে/মুছতে চান?`,
            `Vendor "${vendorName}" is used by ${usageCount} product(s)! Remove it from the vendor list?`
          )
        : tr(`"${vendorName}" ভেন্ডরটি তালিকা থেকে মুছে ফেলবেন?`, `Delete vendor "${vendorName}" from the list?`);

    const executeDelete = () => {
      const updated = StorageService.deleteVendor(vendorName);
      setVendors(updated);
      FirestoreSyncService.syncMetadataLists(undefined, updated).catch(console.error);
      if (vendor.toLowerCase() === vendorName.toLowerCase()) {
        setVendor('');
      }
      showVendorMsg(tr(`ভেন্ডর "${vendorName}" তালিকা থেকে মুছে ফেলা হয়েছে!`, `Vendor "${vendorName}" deleted!`));
    };

    if (onRequireAdminAuth) {
      onRequireAdminAuth(tr(`ভেন্ডর / ব্র্যান্ড '${vendorName}' মুছে ফেলা`, `Delete Vendor / Brand '${vendorName}'`), executeDelete, warningText);
    } else {
      executeDelete();
    }
  };

  const handleAddCategory = (nameToUse?: string) => {
    const target = (nameToUse !== undefined ? nameToUse : newCategoryInput).trim();
    if (!target) {
      alert(tr('অনুগ্রহ করে ক্যাটাগরির নাম লিখুন।', 'Please enter a category name.'));
      return;
    }
    const updated = StorageService.addCategory(target);
    setCategories(updated);
    FirestoreSyncService.syncMetadataLists(updated).catch(console.error);
    setCategory(target);
    setNewCategoryInput('');
    showCatMsg(tr(`ক্যাটাগরি "${target}" সফলভাবে যোগ করা হয়েছে!`, `Category "${target}" added successfully!`));
  };

  const handleSaveRename = (oldName: string) => {
    const trimmedNew = editingCatNewName.trim();
    if (!trimmedNew) {
      alert(tr('ক্যাটাগরির নতুন নাম দিন।', 'Enter a new category name.'));
      return;
    }
    if (trimmedNew.toLowerCase() === oldName.toLowerCase()) {
      setEditingCatOriginal(null);
      return;
    }
    const { updatedCategories, affectedCount, affectedProducts } = StorageService.renameCategory(oldName, trimmedNew);
    setCategories(updatedCategories);
    FirestoreSyncService.syncMetadataLists(updatedCategories).catch(console.error);
    if (affectedProducts.length > 0) {
      FirestoreSyncService.syncSaveProducts(affectedProducts).catch(console.error);
    }
    if (category.toLowerCase() === oldName.toLowerCase()) {
      setCategory(trimmedNew);
    }
    setEditingCatOriginal(null);
    onProductsReload?.();
    showCatMsg(
      tr(
        `ক্যাটাগরি "${oldName}" পরিবর্তন করে "${trimmedNew}" করা হয়েছে! ${
          affectedCount > 0 ? `(${affectedCount} টি পণ্যে স্বয়ংক্রিয়ভাবে আপডেট হয়েছে)` : ''
        }`,
        `Category "${oldName}" renamed to "${trimmedNew}"! ${
          affectedCount > 0 ? `(Auto-updated across ${affectedCount} product(s))` : ''
        }`
      )
    );
  };

  const handleDeleteCategory = (catName: string, usageCount: number) => {
    const warningText =
      usageCount > 0
        ? tr(
            `"${catName}" ক্যাটাগরিটি ${usageCount} টি পণ্যে ব্যবহৃত হচ্ছে! আপনি কি এটি ক্যাটাগরি তালিকা থেকে কমাতে/মুছতে চান?`,
            `Category "${catName}" is used by ${usageCount} product(s)! Remove it from the category list?`
          )
        : tr(`"${catName}" ক্যাটাগরিটি তালিকা থেকে মুছে ফেলবেন?`, `Delete category "${catName}" from the list?`);

    const executeDelete = () => {
      const updated = StorageService.deleteCategory(catName);
      setCategories(updated);
      FirestoreSyncService.syncMetadataLists(updated).catch(console.error);
      if (category.toLowerCase() === catName.toLowerCase()) {
        setCategory('');
      }
      showCatMsg(tr(`ক্যাটাগরি "${catName}" তালিকা থেকে মুছে ফেলা হয়েছে!`, `Category "${catName}" deleted!`));
    };

    if (onRequireAdminAuth) {
      onRequireAdminAuth(tr(`ক্যাটাগরি '${catName}' মুছে ফেলা`, `Delete Category '${catName}'`), executeDelete, warningText);
    } else {
      executeDelete();
    }
  };

  // Auto name generation: Code + "-" + Category
  useEffect(() => {
    const c = code.trim();
    const cat = category.trim();
    if (c) {
      setName(cat ? `${c}-${cat}` : c);
    } else {
      setName('');
    }
  }, [code, category]);

  // Auto Sft Pack calculation for tiles: (W * H / 144) * QtyPack
  useEffect(() => {
    if (isTile) {
      const wVal = parseNum(w);
      const hVal = parseNum(h);
      const qVal = parseNum(qtyPack);
      if (wVal > 0 && hVal > 0 && qVal > 0) {
        const computed = (wVal * hVal * qVal) / 144;
        setSftPack(formatQty4(computed));
      }
    }
  }, [w, h, qtyPack, isTile]);

  const handleSelectRow = (p: Product) => {
    setSelectedProd(p);
    setCode(p.code);
    setCategory(p.category);
    setVendor(p.vendor || '');
    setGrade(p.grade || 'A');
    setName(p.name);
    setIsTile(p.isTile);
    setW(p.isTile ? formatQty(p.w) : '');
    setH(p.isTile ? formatQty(p.h) : '');
    setScm(formatQty(p.scm));
    setSftPack(formatQty4(p.sftPack));
    setQtyPack(formatQty(p.qtyPack));
    setRate(formatQty(p.rate));
    setPrice(formatQty(p.price));
  };

  const handleNew = () => {
    setSelectedProd(null);
    setCode('');
    setCategory('');
    setVendor('');
    setGrade('A');
    setName('');
    setIsTile(true);
    setW('');
    setH('');
    setScm('');
    setSftPack('');
    setQtyPack('');
    setRate('');
    setPrice('');
  };

  const handleSave = () => {
    if (!code.trim()) {
      alert(tr('Product Code দিন।', 'Please enter a Product Code.'));
      return;
    }
    const nm = name.trim();
    const duplicate = products.find(
      (p) => p.name.toLowerCase() === nm.toLowerCase() && (!selectedProd || p.id !== selectedProd.id)
    );
    if (duplicate) {
      alert(tr('এই নামে পণ্য আগেই আছে। অন্য নাম বা কোড দিন।', 'A product with this name already exists. Use another name or code.'));
      return;
    }

    if (isTile && parseNum(sftPack) <= 0) {
      alert(tr('টাইলসের জন্য SFT Per Pack দিন (মাপ ও Qty দিলে নিজে হিসাব হবে)।', 'Enter SFT Per Pack for tiles (auto-calculates from dimensions & Qty).'));
      return;
    }

    const prod: Product = {
      id: selectedProd ? selectedProd.id : StorageService.nextProductId(),
      code: code.trim(),
      category: category.trim(),
      vendor: vendor.trim(),
      grade: grade || 'A',
      name: nm,
      isTile,
      w: isTile ? parseNum(w) : 0,
      h: isTile ? parseNum(h) : 0,
      scm: parseNum(scm),
      sftPack: parseNum(sftPack),
      qtyPack: parseNum(qtyPack),
      rate: parseNum(rate),
      price: parseNum(price),
      stockBox: selectedProd?.stockBox ?? 0,
      stockPiece: selectedProd?.stockPiece ?? 0,
      stockSft: selectedProd?.stockSft ?? 0,
    };

    if (category.trim()) {
      const updatedCats = StorageService.addCategory(category.trim());
      setCategories(updatedCats);
      FirestoreSyncService.syncMetadataLists(updatedCats).catch(console.error);
    }
    if (vendor.trim()) {
      const updatedVends = StorageService.addVendor(vendor.trim());
      setVendors(updatedVends);
      FirestoreSyncService.syncMetadataLists(undefined, updatedVends).catch(console.error);
    }

    onSaveProduct(prod);
    setSelectedProd(prod);
    alert(
      tr(
        `পণ্য সংরক্ষিত হয়েছে! PID: ${prod.id} (${prod.grade ? `Grade ${prod.grade}` : ''})`,
        `Product saved! PID: ${prod.id} (${prod.grade ? `Grade ${prod.grade}` : ''})`
      )
    );
  };

  const getUsedInvoiceNos = (prod: Product) => {
    const prodNameLower = (prod.name || '').trim().toLowerCase();
    return invoices
      .filter((inv) =>
        (inv.items || []).some(
          (it) =>
            Number(it.productId) === prod.id ||
            (it.productId == null && prodNameLower && (it.name || '').trim().toLowerCase() === prodNameLower)
        )
      )
      .map((inv) => inv.no);
  };

  const requestDeleteProduct = (prod: Product) => {
    const usedInvoiceNos = getUsedInvoiceNos(prod);
    if (usedInvoiceNos.length > 0 && currentUser?.role !== 'admin') {
      setDeleteDialog({
        mode: 'blocked',
        product: prod,
        usedInvoiceNos,
      });
      return;
    }
    setDeleteDialog({
      mode: 'confirm',
      product: prod,
      usedInvoiceNos,
    });
  };

  const confirmDeleteProduct = () => {
    if (!deleteDialog || deleteDialog.mode !== 'confirm') return;
    const prod = deleteDialog.product;
    const latestUsedInvoiceNos = getUsedInvoiceNos(prod);
    if (latestUsedInvoiceNos.length > 0 && currentUser?.role !== 'admin') {
      setDeleteDialog({
        mode: 'blocked',
        product: prod,
        usedInvoiceNos: latestUsedInvoiceNos,
      });
      return;
    }
    onDeleteProduct(prod.id);
    if (selectedProd?.id === prod.id) {
      handleNew();
    }
    setDeleteDialog(null);
  };

  const handleDelete = () => {
    if (!selectedProd) return;
    requestDeleteProduct(selectedProd);
  };

  const filteredCategories = categories.filter((c) =>
    c.toLowerCase().includes(categorySearchQuery.toLowerCase().trim())
  );

  const filteredVendors = vendors.filter((v) =>
    v.toLowerCase().includes(vendorSearchQuery.toLowerCase().trim())
  );

  const filteredProducts = products.filter((p) => {
    const q = searchQuery.toLowerCase().trim();
    const matchSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.code.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      (p.vendor && p.vendor.toLowerCase().includes(q)) ||
      String(p.id).includes(q);

    const matchVendor =
      filterVendor === 'all' ||
      (p.vendor && p.vendor.toLowerCase() === filterVendor.toLowerCase());

    const matchGrade =
      filterGrade === 'all' ||
      (p.grade || 'A').toUpperCase() === filterGrade.toUpperCase();

    return matchSearch && matchVendor && matchGrade;
  });

  // Grade Counts & Stock Summary
  const gradeACount = products.filter((p) => (p.grade || 'A').toUpperCase() === 'A').length;
  const gradeBCount = products.filter((p) => (p.grade || '').toUpperCase() === 'B').length;
  const gradeCCount = products.filter((p) => (p.grade || '').toUpperCase() === 'C').length;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
      {/* Product Entry Form Card */}
      <div className="bg-white border border-slate-300 rounded-lg p-4 shadow-2xs space-y-3 text-xs">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
          <Package className="w-4 h-4 text-emerald-700" />
          <h3 className="font-bold text-sm text-slate-800">
            {selectedProd
              ? tr(`পণ্য সম্পাদন (PID: ${selectedProd.id})`, `Edit Product (PID: ${selectedProd.id})`)
              : tr('নতুন পণ্য এন্ট্রি (Product Information)', 'New Product Entry')}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Row 1 */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">{tr('প্রোডাক্ট আইডি :', 'Product ID :')}</label>
            <div className="bg-slate-100 border border-slate-300 rounded px-2.5 py-1.5 font-mono font-bold text-slate-700">
              {selectedProd ? selectedProd.id : tr('(নতুন স্বয়ংক্রিয় আইডি)', '(Auto-generated ID)')}
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">{tr('প্রোডাক্ট কোড : *', 'Product Code : *')}</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={tr('যেমন: PC-51_A_STC', 'e.g. PC-51_A_STC')}
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono font-bold text-slate-900 focus:border-emerald-600 focus:outline-hidden"
            />
          </div>

          <div className="sm:col-span-1">
            <div className="flex items-center justify-between mb-1">
              <label className="text-slate-700 font-semibold flex items-center gap-1">
                <Tags className="w-3.5 h-3.5 text-emerald-700" />
                <span>{tr('ক্যাটাগরি :', 'Category :')}</span>
              </label>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(true)}
                className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 hover:underline flex items-center gap-1 cursor-pointer"
                title={tr('ক্যাটাগরি কমানো, বাড়ানো ও এডিট করুন', 'Add, edit or remove categories')}
              >
                <Tag className="w-3 h-3" />
                <span>{tr(`ম্যানেজ (${categories.length})`, `Manage (${categories.length})`)}</span>
              </button>
            </div>
            <div className="flex gap-1">
              <input
                type="text"
                list="category-suggestions"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={tr('ক্যাটাগরি বা টাইপ', 'Category or type')}
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 focus:border-emerald-600 focus:outline-hidden font-medium"
              />
              <datalist id="category-suggestions">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(true)}
                title={tr('ক্যাটাগরি যোগ / এডিট / মুছুন', 'Add / Edit / Delete categories')}
                className="px-2 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded font-bold text-[11px] flex items-center gap-1 cursor-pointer shrink-0 transition"
              >
                <Plus className="w-3 h-3" />
                <span>{tr('এডিট', 'Edit')}</span>
              </button>
            </div>

            {/* Quick Category Selection Badges */}
            <div className="mt-1 flex flex-wrap gap-1 items-center">
              {categories.slice(0, 4).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`px-1.5 py-0.5 rounded text-[10px] transition cursor-pointer border ${
                    category === c
                      ? 'bg-emerald-600 text-white border-emerald-700 font-bold shadow-2xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                  }`}
                >
                  {c}
                </button>
              ))}
              {categories.length > 4 && (
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(true)}
                  className="px-1.5 py-0.5 rounded text-[10px] text-emerald-700 hover:bg-emerald-50 font-bold border border-emerald-200 cursor-pointer"
                >
                  +{categories.length - 4}{tr('টি', '')}
                </button>
              )}
            </div>
          </div>

          {/* Vendor / Brand Input */}
          <div className="sm:col-span-1">
            <div className="flex items-center justify-between mb-1">
              <label className="text-slate-700 font-semibold flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-blue-700" />
                <span>{tr('ভেন্ডর / ব্র্যান্ড :', 'Vendor / Brand :')}</span>
              </label>
              <button
                type="button"
                onClick={() => setIsVendorModalOpen(true)}
                className="text-[11px] font-bold text-blue-700 hover:text-blue-800 hover:underline flex items-center gap-1 cursor-pointer"
                title={tr('ভেন্ডর কমানো, বাড়ানো ও এডিট করুন', 'Add, edit or remove vendors')}
              >
                <Building2 className="w-3 h-3" />
                <span>{tr(`ম্যানেজ (${vendors.length})`, `Manage (${vendors.length})`)}</span>
              </button>
            </div>
            <div className="flex gap-1">
              <input
                type="text"
                list="vendor-suggestions"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder={tr('ভেন্ডর বা ব্র্যান্ড নাম', 'Vendor or brand name')}
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 focus:border-blue-600 focus:outline-hidden font-medium"
              />
              <datalist id="vendor-suggestions">
                {vendors.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
              <button
                type="button"
                onClick={() => setIsVendorModalOpen(true)}
                title={tr('ভেন্ডর যোগ / এডিট / মুছুন', 'Add / Edit / Delete vendors')}
                className="px-2 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 rounded font-bold text-[11px] flex items-center gap-1 cursor-pointer shrink-0 transition"
              >
                <Plus className="w-3 h-3" />
                <span>{tr('এডিট', 'Edit')}</span>
              </button>
            </div>

            {/* Quick Vendor Selection Badges */}
            <div className="mt-1 flex flex-wrap gap-1 items-center">
              {vendors.slice(0, 3).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVendor(v)}
                  className={`px-1.5 py-0.5 rounded text-[10px] transition cursor-pointer border truncate max-w-[120px] ${
                    vendor === v
                      ? 'bg-blue-600 text-white border-blue-700 font-bold shadow-2xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                  }`}
                  title={v}
                >
                  {v.split(' ')[0]}
                </button>
              ))}
              {vendors.length > 3 && (
                <button
                  type="button"
                  onClick={() => setIsVendorModalOpen(true)}
                  className="px-1.5 py-0.5 rounded text-[10px] text-blue-700 hover:bg-blue-50 font-bold border border-blue-200 cursor-pointer"
                >
                  +{vendors.length - 3}{tr('টি', '')}
                </button>
              )}
            </div>
          </div>

          {/* Grade Selection */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-amber-600" />
                <span>{tr('পণ্যের গ্রেড (Grade) : *', 'Product Grade : *')}</span>
              </span>
              <span className="text-[10px] text-slate-500 font-normal">{tr('A, B বা C', 'A, B or C')}</span>
            </label>
            <div className="grid grid-cols-3 gap-1 py-0.5">
              <button
                type="button"
                onClick={() => setGrade('A')}
                className={`py-1.5 px-2 rounded font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1 border ${
                  grade === 'A'
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                <span>{tr('গ্রেড A', 'Grade A')}</span>
              </button>
              <button
                type="button"
                onClick={() => setGrade('B')}
                className={`py-1.5 px-2 rounded font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1 border ${
                  grade === 'B'
                    ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                <span>{tr('গ্রেড B', 'Grade B')}</span>
              </button>
              <button
                type="button"
                onClick={() => setGrade('C')}
                className={`py-1.5 px-2 rounded font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1 border ${
                  grade === 'C'
                    ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                <span>{tr('গ্রেড C', 'Grade C')}</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              {tr('পণ্যের নাম : (স্বয়ংক্রিয়)', 'Product Name : (Auto)')}
            </label>
            <input
              type="text"
              readOnly
              value={name}
              placeholder={tr('স্বয়ংক্রিয় নাম', 'Auto-generated name')}
              className="w-full bg-slate-100 border border-slate-300 rounded px-2.5 py-1.5 font-semibold text-slate-800"
            />
          </div>

          {/* Row 2: Type toggle and dimensions */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">{tr('পণ্যের ধরন (Type) :', 'Product Type :')}</label>
            <div className="flex items-center gap-4 py-1">
              <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-800">
                <input
                  type="radio"
                  name="prodType"
                  checked={isTile}
                  onChange={() => setIsTile(true)}
                  className="text-emerald-600"
                />
                {tr('টাইলস (Tiles)', 'Tiles')}
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-800">
                <input
                  type="radio"
                  name="prodType"
                  checked={!isTile}
                  onChange={() => setIsTile(false)}
                  className="text-emerald-600"
                />
                {tr('অন্যান্য (ফিটিংস/স্যানিটারি)', 'Other (Sanitary/Fittings)')}
              </label>
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              {tr('সাইজ (ইঞ্চি) W x H :', 'Dimension (Inches) W x H :')}
            </label>
            <div className="flex items-center gap-1">
              <input
                type="text"
                disabled={!isTile}
                value={w}
                onChange={(e) => setW(e.target.value)}
                placeholder={tr('W (ইঞ্চি)', 'Width (in)')}
                className="w-1/2 bg-white disabled:bg-slate-100 border border-slate-300 rounded px-2 py-1.5 text-center font-mono"
              />
              <span className="text-slate-500 font-bold">x</span>
              <input
                type="text"
                disabled={!isTile}
                value={h}
                onChange={(e) => setH(e.target.value)}
                placeholder={tr('H (ইঞ্চি)', 'Height (in)')}
                className="w-1/2 bg-white disabled:bg-slate-100 border border-slate-300 rounded px-2 py-1.5 text-center font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              {tr('প্যাক প্রতি পিস (Qty/Pack) :', 'Qty Per Pack (Pcs) :')}
            </label>
            <input
              type="text"
              value={qtyPack}
              onChange={(e) => setQtyPack(e.target.value)}
              placeholder={tr('যেমন: 25', 'e.g. 25')}
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-900"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">{tr('প্যাক প্রতি SFT (SFT/Pack) :', 'SFT Per Pack :')}</label>
            <input
              type="text"
              value={sftPack}
              onChange={(e) => setSftPack(e.target.value)}
              placeholder={tr('স্বয়ংক্রিয় হিসাব বা হাতে লিখুন', 'Auto-calculated or enter manually')}
              className="w-full bg-amber-50 border border-amber-300 rounded px-2.5 py-1.5 font-mono font-bold text-amber-950"
            />
          </div>

          {/* Row 3: Pricing */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">{tr('প্যাক প্রতি SCM :', 'SCM Per Pack :')}</label>
            <input
              type="text"
              value={scm}
              onChange={(e) => setScm(e.target.value)}
              placeholder="0.00"
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-900"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              {tr('ক্রয় মূল্য (Cost Rate / Sft) :', 'Cost Rate / Sft :')}
            </label>
            <input
              type="text"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              placeholder="0.00"
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-900"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              {tr('বিক্রয় মূল্য', 'Sales Price')} ({isTile ? tr('প্রতি SFT', 'Per SFT') : tr('প্রতি পিসের দাম', 'Per Piece')}) : *
            </label>
            <input
              type="text"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0.00"
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono font-bold text-emerald-800 text-sm"
            />
          </div>

          <div className="flex items-end text-[11px] text-slate-500 italic pb-2">
            {!isTile && tr('* অন্যান্য পণ্যের জন্য বিক্রয় মূল্য = প্রতি পিসের দাম', '* For Other items, Sales Price = price per piece')}
            {isTile && tr('* টাইলসের জন্য মাপ ও পিস দিলে SFT নিজে হিসাব হয়', '* For Tiles, SFT auto-calculates from dimensions & pieces')}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
          <button
            onClick={handleNew}
            className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded font-semibold transition cursor-pointer flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            {tr('নতুন (New)', 'New')}
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-bold transition cursor-pointer flex items-center gap-1 shadow-xs"
          >
            <Save className="w-3.5 h-3.5" />
            {tr('সংরক্ষণ (Save)', 'Save')}
          </button>
          <button
            onClick={handleDelete}
            disabled={!selectedProd}
            className="px-3 py-1.5 bg-rose-700 hover:bg-rose-600 disabled:opacity-40 text-white rounded font-semibold transition cursor-pointer flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {tr('মুছুন (Delete)', 'Delete')}
          </button>
        </div>
      </div>

      {/* Grid Card with Vendor & Grade Filters */}
      <div className="bg-white border border-slate-300 rounded-lg shadow-2xs overflow-hidden">
        {/* Table Filter Toolbar */}
        <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            {/* Search */}
            <div className="relative min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr('কোড, নাম বা ভেন্ডর...', 'Code, name or vendor...')}
                className="w-full bg-white border border-slate-300 rounded pl-8 pr-2 py-1.5 text-xs text-slate-800 focus:border-emerald-600 focus:outline-hidden"
              />
            </div>

            {/* Vendor Filter */}
            <div className="flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={filterVendor}
                onChange={(e) => setFilterVendor(e.target.value)}
                className="bg-white border border-slate-300 rounded px-2 py-1.5 text-xs text-slate-800 font-medium focus:border-blue-600 focus:outline-hidden"
              >
                <option value="all">{tr(`সকল ভেন্ডর / ব্র্যান্ড (${vendors.length})`, `All Vendors / Brands (${vendors.length})`)}</option>
                {vendors.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            {/* Grade Filter */}
            <div className="flex items-center gap-1 bg-white border border-slate-300 rounded p-0.5">
              <span className="text-[10px] text-slate-400 px-1 font-bold">{tr('গ্রেড:', 'Grade:')}</span>
              <button
                type="button"
                onClick={() => setFilterGrade('all')}
                className={`px-2 py-0.5 rounded text-[11px] font-bold transition cursor-pointer ${
                  filterGrade === 'all'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tr('সকল', 'All')}
              </button>
              <button
                type="button"
                onClick={() => setFilterGrade('A')}
                className={`px-2 py-0.5 rounded text-[11px] font-bold transition cursor-pointer ${
                  filterGrade === 'A'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                {tr(`গ্রেড A (${gradeACount})`, `Grade A (${gradeACount})`)}
              </button>
              <button
                type="button"
                onClick={() => setFilterGrade('B')}
                className={`px-2 py-0.5 rounded text-[11px] font-bold transition cursor-pointer ${
                  filterGrade === 'B'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-amber-700 hover:bg-amber-50'
                }`}
              >
                {tr(`গ্রেড B (${gradeBCount})`, `Grade B (${gradeBCount})`)}
              </button>
              <button
                type="button"
                onClick={() => setFilterGrade('C')}
                className={`px-2 py-0.5 rounded text-[11px] font-bold transition cursor-pointer ${
                  filterGrade === 'C'
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'text-rose-700 hover:bg-rose-50'
                }`}
              >
                {tr(`গ্রেড C (${gradeCCount})`, `Grade C (${gradeCCount})`)}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600 font-bold bg-white px-2.5 py-1 rounded border border-slate-200 shadow-2xs">
              {tr('মোট:', 'Total:')} <span className="text-emerald-700 font-bold">{filteredProducts.length}</span> {tr('টি পণ্য', 'product(s)')}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[440px]">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 sticky top-0">
              <tr>
                <th className="p-2 text-center w-16">{tr('আইডি', 'PID')}</th>
                <th className="p-2">{tr('পণ্যের নাম', 'Product Name')}</th>
                <th className="p-2">{tr('ক্যাটাগরি', 'Category')}</th>
                <th className="p-2">{tr('ভেন্ডর / ব্র্যান্ড', 'Vendor / Brand')}</th>
                <th className="p-2 text-center w-20">{tr('গ্রেড', 'Grade')}</th>
                <th className="p-2 text-center w-20">{tr('সাইজ', 'Dimension')}</th>
                <th className="p-2 text-right w-16">{tr('Sft/প্যাক', 'Sft/Pack')}</th>
                <th className="p-2 text-right w-16">{tr('পিস/প্যাক', 'Qty/Pack')}</th>
                <th className="p-2 text-right w-20">{tr('বিক্রয় দর', 'Sales Price')}</th>
                <th className="p-2 text-right w-28">{tr('বর্তমান স্টক (বক্স/পিস)', 'Stock (Box/Pcs)')}</th>
                <th className="p-2 text-center w-12">{tr('মুছুন', 'Del')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.map((p) => {
                const isSelected = selectedProd?.id === p.id;
                const pGrade = (p.grade || 'A').toUpperCase();
                return (
                  <tr
                    key={p.id}
                    onClick={() => handleSelectRow(p)}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-emerald-100 font-semibold' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="p-2 text-center font-mono font-bold text-slate-700">{p.id}</td>
                    <td className="p-2 font-medium text-slate-900">
                      <div>{p.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{p.code}</div>
                    </td>
                    <td className="p-2 text-slate-600">
                      <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[11px] border border-slate-200">
                        {p.category || '—'}
                      </span>
                    </td>
                    <td className="p-2 text-slate-700 font-medium">
                      {p.vendor ? (
                        <span className="text-blue-800 font-semibold flex items-center gap-1">
                          <Building2 className="w-3 h-3 text-blue-600" />
                          {p.vendor}
                        </span>
                      ) : (
                        <span className="text-slate-400">{tr('অনির্দিষ্ট', 'Unspecified')}</span>
                      )}
                    </td>
                    <td className="p-2 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase font-mono ${
                          pGrade === 'A'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : pGrade === 'B'
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-rose-100 text-rose-800 border border-rose-300'
                        }`}
                      >
                        {tr(`গ্রেড ${pGrade}`, `Grade ${pGrade}`)}
                      </span>
                    </td>
                    <td className="p-2 text-center font-mono text-[11px] text-slate-600">
                      {p.isTile ? `${formatQty(p.w)} X ${formatQty(p.h)}` : '—'}
                    </td>
                    <td className="p-2 text-right font-mono">{formatQty4(p.sftPack)}</td>
                    <td className="p-2 text-right font-mono">{formatQty(p.qtyPack)}</td>
                    <td className="p-2 text-right font-mono font-bold text-slate-900">
                      ৳ {formatMoney(p.price)}
                    </td>
                    <td className="p-2 text-right font-mono">
                      <div className="font-bold text-slate-800">
                        {p.stockBox || 0}/{String(p.stockPiece || 0).padStart(2, '0')}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {p.isTile ? `${(p.stockSft || 0).toFixed(1)} sft` : `${p.stockPiece || 0} pcs`}
                      </div>
                    </td>
                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          requestDeleteProduct(p);
                        }}
                        title={tr('পণ্য ডিলিট করুন', 'Delete product')}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={11} className="p-8 text-center text-slate-400">
                    {tr('কোনো পণ্য খুঁজে পাওয়া যায়নি', 'No products found')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Category Master Management Modal (কমানো, বাড়ানো ও এডিট) */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full max-h-[85vh] flex flex-col border border-slate-300 overflow-hidden text-xs">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-emerald-600 rounded-md">
                  <Tags className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-100">
                    {tr('ক্যাটাগরি ব্যবস্থাপনা (Category Master Management)', 'Category Master Management')}
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    {tr(
                      'পণ্য এন্ট্রির জন্য নতুন ক্যাটাগরি বাড়ানো, নাম এডিট বা অপ্রয়োজনীয় ক্যাটাগরি কমানো/মুছে ফেলা',
                      'Add new categories, rename existing ones, or remove unused categories'
                    )}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCategoryModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Feedback Alert if any */}
            {catFeedbackMsg && (
              <div className="mx-4 mt-3 p-2.5 bg-emerald-50 border border-emerald-300 rounded-lg text-emerald-800 flex items-center gap-2 font-medium">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{catFeedbackMsg}</span>
              </div>
            )}

            {/* Section 1: Add New Category (বাড়ানো) */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-2">
              <label className="block text-slate-800 font-bold">
                {tr('+ নতুন ক্যাটাগরি যোগ করুন (বাড়ানো):', '+ Add New Category:')}
              </label>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddCategory();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={newCategoryInput}
                  onChange={(e) => setNewCategoryInput(e.target.value)}
                  placeholder={tr(
                    'নতুন ক্যাটাগরির নাম লিখুন (যেমন: Floor 32x32, Kitchen Dark, ইত্যাদি)',
                    'Enter category name (e.g. Floor 32x32, Kitchen Dark...)'
                  )}
                  className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-medium focus:border-emerald-600 focus:outline-hidden"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg shadow-xs transition flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{tr('যোগ করুন', 'Add')}</span>
                </button>
              </form>
            </div>

            {/* Section 2: Search & Category List (এডিট ও কমানো) */}
            <div className="p-4 flex-1 overflow-y-auto space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-700">
                  {tr(`বিদ্যমান ক্যাটাগরি তালিকা (${categories.length} টি):`, `Existing Categories (${categories.length}):`)}
                </span>
                <div className="relative w-48">
                  <input
                    type="text"
                    value={categorySearchQuery}
                    onChange={(e) => setCategorySearchQuery(e.target.value)}
                    placeholder={tr('ক্যাটাগরি খুঁজুন...', 'Search categories...')}
                    className="w-full pl-7 pr-2 py-1 bg-slate-50 border border-slate-300 rounded text-slate-900"
                  />
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" />
                </div>
              </div>

              {/* List items */}
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {filteredCategories.map((catName) => {
                  const usageCount = products.filter(
                    (p) => p.category && p.category.toLowerCase() === catName.toLowerCase()
                  ).length;
                  const isEditing = editingCatOriginal === catName;

                  return (
                    <div
                      key={catName}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50/80 transition gap-2"
                    >
                      {isEditing ? (
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="text"
                            value={editingCatNewName}
                            onChange={(e) => setEditingCatNewName(e.target.value)}
                            className="flex-1 bg-white border border-emerald-500 rounded px-2.5 py-1 text-slate-900 font-semibold focus:outline-hidden"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveRename(catName)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <Save className="w-3 h-3" />
                            {tr('সেভ', 'Save')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCatOriginal(null)}
                            className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded transition cursor-pointer"
                          >
                            {tr('বাতিল', 'Cancel')}
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2">
                            <div className="p-1 bg-emerald-100 text-emerald-800 rounded">
                              <Tag className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <span className="font-bold text-slate-900 text-xs">{catName}</span>
                              <div className="text-[10px] text-slate-500">
                                {usageCount > 0 ? (
                                  <span className="text-emerald-700 font-medium">
                                    {tr(`${usageCount} টি পণ্যে ব্যবহৃত হচ্ছে`, `Used in ${usageCount} product(s)`)}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">{tr('কোনো পণ্যে ব্যবহৃত হয়নি', 'Not used in any product')}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            {/* Select into current form */}
                            <button
                              type="button"
                              onClick={() => {
                                setCategory(catName);
                                setIsCategoryModalOpen(false);
                              }}
                              className="px-2 py-1 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 rounded border border-slate-300 font-semibold transition flex items-center gap-1 cursor-pointer text-[11px]"
                              title={tr('ফর্মে এই ক্যাটাগরি নির্বাচন করুন', 'Select this category into the form')}
                            >
                              <Check className="w-3 h-3 text-emerald-600" />
                              {tr('নির্বাচন', 'Select')}
                            </button>

                            {/* Edit Button */}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCatOriginal(catName);
                                setEditingCatNewName(catName);
                              }}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded border border-blue-200 transition cursor-pointer"
                              title={tr('ক্যাটাগরির নাম পরিবর্তন / এডিট করুন', 'Rename / edit category')}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete Button (কমানো) */}
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(catName, usageCount)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded border border-rose-200 transition cursor-pointer"
                              title={tr('ক্যাটাগরি মুছে ফেলুন (কমানো)', 'Delete category')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}

                {filteredCategories.length === 0 && (
                  <div className="p-6 text-center text-slate-400">
                    {tr('কোনো ক্যাটাগরি পাওয়া যায়নি', 'No categories found')}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-100 px-4 py-2.5 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                {tr(
                  '* ক্যাটাগরির নাম পরিবর্তন করলে বিদ্যমান সকল পণ্যে স্বয়ংক্রিয়ভাবে আপডেট হবে।',
                  '* Renaming a category automatically updates all matching products.'
                )}
              </span>
              <button
                onClick={() => setIsCategoryModalOpen(false)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded cursor-pointer transition"
              >
                {tr('সম্পন্ন', 'Done')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Vendor Master Management Modal (ভেন্ডর কমানো, বাড়ানো ও এডিট) */}
      {isVendorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full max-h-[85vh] flex flex-col border border-slate-300 overflow-hidden text-xs">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-600 rounded-md">
                  <Building2 className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-100">
                    {tr('ভেন্ডর ও ব্র্যান্ড ব্যবস্থাপনা (Vendor / Brand Master)', 'Vendor & Brand Master')}
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    {tr(
                      'পণ্য এন্ট্রির জন্য ভেন্ডর/সরবরাহকারী বাড়ানো, নাম সংশোধন বা অপ্রয়োজনীয় ভেন্ডর মুছে ফেলা',
                      'Add vendors/suppliers, edit names, or delete unused vendors'
                    )}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsVendorModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Feedback Alert if any */}
            {vendorFeedbackMsg && (
              <div className="mx-4 mt-3 p-2.5 bg-blue-50 border border-blue-300 rounded-lg text-blue-800 flex items-center gap-2 font-medium">
                <Check className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{vendorFeedbackMsg}</span>
              </div>
            )}

            {/* Section 1: Add New Vendor (বাড়ানো) */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-2">
              <label className="block text-slate-800 font-bold">
                {tr('+ নতুন ভেন্ডর / ব্র্যান্ড যোগ করুন (বাড়ানো):', '+ Add New Vendor / Brand:')}
              </label>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddVendor();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={newVendorInput}
                  onChange={(e) => setNewVendorInput(e.target.value)}
                  placeholder={tr(
                    'নতুন ভেন্ডর/ব্র্যান্ডের নাম লিখুন (যেমন: মীর সিরামিকস, আকিজ ইত্যাদি)',
                    'Enter vendor/brand name (e.g. Mir Ceramics, Akij...)'
                  )}
                  className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-medium focus:border-blue-600 focus:outline-hidden"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-600 text-white font-bold rounded-lg shadow-xs transition flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{tr('যোগ করুন', 'Add')}</span>
                </button>
              </form>
            </div>

            {/* Section 2: Search & Vendor List (এডিট ও কমানো) */}
            <div className="p-4 flex-1 overflow-y-auto space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-700">
                  {tr(`বিদ্যমান ভেন্ডর তালিকা (${vendors.length} টি):`, `Existing Vendors (${vendors.length}):`)}
                </span>
                <div className="relative w-48">
                  <input
                    type="text"
                    value={vendorSearchQuery}
                    onChange={(e) => setVendorSearchQuery(e.target.value)}
                    placeholder={tr('ভেন্ডর খুঁজুন...', 'Search vendors...')}
                    className="w-full pl-7 pr-2 py-1 bg-slate-50 border border-slate-300 rounded text-slate-900"
                  />
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" />
                </div>
              </div>

              {/* List items */}
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {filteredVendors.map((vName) => {
                  const usageCount = products.filter(
                    (p) => p.vendor && p.vendor.toLowerCase() === vName.toLowerCase()
                  ).length;
                  const isEditing = editingVendorOriginal === vName;

                  return (
                    <div
                      key={vName}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50/80 transition gap-2"
                    >
                      {isEditing ? (
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="text"
                            value={editingVendorNewName}
                            onChange={(e) => setEditingVendorNewName(e.target.value)}
                            className="flex-1 bg-white border border-blue-500 rounded px-2.5 py-1 text-slate-900 font-semibold focus:outline-hidden"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveRenameVendor(vName)}
                            className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <Save className="w-3 h-3" />
                            {tr('সেভ', 'Save')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingVendorOriginal(null)}
                            className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded transition cursor-pointer"
                          >
                            {tr('বাতিল', 'Cancel')}
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2">
                            <div className="p-1 bg-blue-100 text-blue-800 rounded">
                              <Building2 className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <span className="font-bold text-slate-900 text-xs">{vName}</span>
                              <div className="text-[10px] text-slate-500">
                                {usageCount > 0 ? (
                                  <span className="text-blue-700 font-medium">
                                    {tr(`${usageCount} টি পণ্যে সেট করা রয়েছে`, `Assigned to ${usageCount} product(s)`)}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">{tr('কোনো পণ্যে সেট হয়নি', 'Not assigned to any product')}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            {/* Select into current form */}
                            <button
                              type="button"
                              onClick={() => {
                                setVendor(vName);
                                setIsVendorModalOpen(false);
                              }}
                              className="px-2 py-1 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 rounded border border-slate-300 font-semibold transition flex items-center gap-1 cursor-pointer text-[11px]"
                              title={tr('ফর্মে এই ভেন্ডর নির্বাচন করুন', 'Select this vendor into the form')}
                            >
                              <Check className="w-3 h-3 text-blue-600" />
                              {tr('নির্বাচন', 'Select')}
                            </button>

                            {/* Edit Button */}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVendorOriginal(vName);
                                setEditingVendorNewName(vName);
                              }}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded border border-blue-200 transition cursor-pointer"
                              title={tr('ভেন্ডরের নাম পরিবর্তন / এডিট করুন', 'Rename / edit vendor')}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete Button (কমানো) */}
                            <button
                              type="button"
                              onClick={() => handleDeleteVendor(vName, usageCount)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded border border-rose-200 transition cursor-pointer"
                              title={tr('ভেন্ডর মুছে ফেলুন (কমানো)', 'Delete vendor')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}

                {filteredVendors.length === 0 && (
                  <div className="p-6 text-center text-slate-400">
                    {tr('কোনো ভেন্ডর পাওয়া যায়নি', 'No vendors found')}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-100 px-4 py-2.5 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                {tr(
                  '* ভেন্ডরের নাম পরিবর্তন করলে বিদ্যমান সকল পণ্যে স্বয়ংক্রিয়ভাবে আপডেট হবে।',
                  '* Renaming a vendor automatically updates all matching products.'
                )}
              </span>
              <button
                onClick={() => setIsVendorModalOpen(false)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded cursor-pointer transition"
              >
                {tr('সম্পন্ন', 'Done')}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Product Delete Confirmation / Blocked Dialog (No window.confirm/alert) */}
      {deleteDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-300 overflow-hidden text-xs">
            <div
              className={`px-4 py-3 text-white flex items-center justify-between ${
                deleteDialog.mode === 'blocked' ? 'bg-amber-700' : 'bg-rose-700'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                {deleteDialog.mode === 'blocked' ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {deleteDialog.mode === 'blocked'
                    ? tr('ডিলিট করা সম্ভব নয়', 'Cannot Delete Product')
                    : tr('প্রোডাক্ট ডিলিট নিশ্চিতকরণ', 'Confirm Product Delete')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDeleteDialog(null)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {deleteDialog.mode === 'blocked' ? (
                <>
                  <p className="text-slate-800 text-sm font-semibold leading-relaxed">
                    {tr(
                      `ইনভয়েস নং ${deleteDialog.usedInvoiceNos.map((n) => `#${n}`).join(', ')} এ এই প্রোডাক্ট এন্ট্রি করা আছে, ডিলিট করা সম্ভব নয়।`,
                      `This product is entered in Invoice No(s) ${deleteDialog.usedInvoiceNos.map((n) => `#${n}`).join(', ')}, so it cannot be deleted.`
                    )}
                  </p>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1 text-amber-950">
                    <div className="font-bold">
                      {deleteDialog.product.name} ({deleteDialog.product.code})
                    </div>
                    <div className="font-mono text-[11px] text-amber-800">
                      PID: #{deleteDialog.product.id} · {tr('ইনভয়েস নং:', 'Invoice No(s):')}{' '}
                      {deleteDialog.usedInvoiceNos.map((n) => `#${n}`).join(', ')}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-slate-800 text-sm font-semibold leading-relaxed">
                    {tr(
                      'আপনি কি নিশ্চিত এটা ডিলিট করতে চান?',
                      'Are you sure you want to delete this product?'
                    )}
                  </p>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1 text-slate-700">
                    <div className="font-bold text-slate-900">{deleteDialog.product.name}</div>
                    <div className="font-mono text-[11px] text-slate-600">
                      PID: #{deleteDialog.product.id} · {tr('কোড:', 'Code:')} {deleteDialog.product.code}
                    </div>
                  </div>
                  {deleteDialog.usedInvoiceNos.length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-[11px] font-semibold text-amber-900">
                      {tr(
                        `সতর্কতা: এই প্রোডাক্টটি ইনভয়েস নং ${deleteDialog.usedInvoiceNos.map((n) => `#${n}`).join(', ')} এ ব্যবহৃত হয়েছে।`,
                        `Warning: This product is referenced in Invoice No(s) ${deleteDialog.usedInvoiceNos.map((n) => `#${n}`).join(', ')}.`
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              {deleteDialog.mode === 'blocked' ? (
                <button
                  type="button"
                  onClick={() => setDeleteDialog(null)}
                  className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded font-bold cursor-pointer transition"
                >
                  {tr('ঠিক আছে', 'OK')}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setDeleteDialog(null)}
                    className="px-4 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded font-bold cursor-pointer transition"
                  >
                    {tr('না', 'No')}
                  </button>
                  <button
                    type="button"
                    onClick={confirmDeleteProduct}
                    className="px-4 py-1.5 bg-rose-700 hover:bg-rose-600 text-white rounded font-bold cursor-pointer transition inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {tr('হ্যাঁ (Yes)', 'Yes, Delete')}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
