import React, { useState } from 'react';
import {
  DeliveryChallan,
  DeliveryItem,
  Invoice,
  Product,
  ShopConfig,
  StockInItem,
  StockInRecord,
  Customer,
  AppUser,
  StaffPermissions,
} from '../types';
import { StorageService } from '../services/storage';
import { FirestoreSyncService } from '../services/firestoreSync';
import { formatMoney, formatQty, parseNum, formatDateBangla, formatDateTimeBangla, getTodayLocalDateStr, getNowLocalTimeStr, getNowLocalDateTimeStr } from '../utils/numberWords';
import {
  Package,
  Truck,
  ArrowDownToLine,
  ArrowUpFromLine,
  Search,
  Plus,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Send,
  Check,
  X,
  FileText,
  Lock,
  Trash2,
  History,
  MinusCircle,
} from 'lucide-react';
import { ProductSearchSelect } from './ProductSearchSelect';
import { useLanguage } from '../contexts/LanguageContext';

interface StockInventoryViewProps {
  products: Product[];
  invoices: Invoice[];
  shop: ShopConfig;
  onStockUpdated: () => void;
  onOpenPrintModal: (payload: {
    isOpen: boolean;
    type: 'invoice' | 'challan' | 'receipt' | 'report' | 'delivery_challan' | 'stock_in';
    invoice?: Invoice;
    deliveryChallan?: DeliveryChallan;
    stockInRecord?: StockInRecord;
    reportData?: any;
  }) => void;
  currentUser?: AppUser;
  permissions?: StaffPermissions;
  onDeletePendingChallan?: (invoiceNo: number) => void;
  onDeleteDeliveryChallan?: (challanId: number) => void;
  onRequireAdminAuth?: (actionTitle: string, onExecute: () => void, actionDetails?: string) => void;
}

export const StockInventoryView: React.FC<StockInventoryViewProps> = ({
  products,
  invoices,
  shop,
  onStockUpdated,
  onOpenPrintModal,
  currentUser,
  permissions,
  onDeletePendingChallan,
  onDeleteDeliveryChallan,
  onRequireAdminAuth,
}) => {
  const { tr } = useLanguage();
  const [subTab, setSubTab] = useState<
    | 'overview'
    | 'stock_in'
    | 'stock_out'
    | 'pending_challan'
    | 'delivered_challans'
    | 'challan_history'
    | 'product_history'
  >('pending_challan');

  // Search queries
  const [searchQuery, setSearchQuery] = useState('');
  const [actionErrorMsg, setActionErrorMsg] = useState('');
  const [modalErrorMsg, setModalErrorMsg] = useState('');

  // ================= Stock In State =================
  const [vendorName, setVendorName] = useState('');
  const [vendorChallanNo, setVendorChallanNo] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [stockInDate, setStockInDate] = useState(getTodayLocalDateStr());
  const [stockInNote, setStockInNote] = useState('');
  const [stockInItems, setStockInItems] = useState<StockInItem[]>([]);

  // Registered vendors list for automatic selection
  const registeredVendors = React.useMemo(() => {
    const list = StorageService.getVendors();
    products.forEach((p) => {
      if (p.vendor && !list.includes(p.vendor)) list.push(p.vendor);
    });
    return Array.from(new Set(list)).sort();
  }, [products]);

  // Item row inputs for stock in
  const [inProdId, setInProdId] = useState('');
  const [inBox, setInBox] = useState('');
  const [inPiece, setInPiece] = useState('');
  const [inSft, setInSft] = useState('');
  const [inRate, setInRate] = useState('');
  const [inTotal, setInTotal] = useState('0.00');

  // ================= Split Delivery Modal State =================
  const [deliveryModalInvoice, setDeliveryModalInvoice] = useState<Invoice | null>(null);
  const [deliveryDispatchInputs, setDeliveryDispatchInputs] = useState<{
    [productId: number]: { box: string; piece: string; sft: string };
  }>({});
  const [vehicleNo, setVehicleNo] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [deliveryNote, setDeliveryNote] = useState('');

  // ================= Manual Stock Out State =================
  const [manualRefInput, setManualRefInput] = useState(() => `M-${StorageService.nextDeliveryChallanId()}`);
  const [manualReferenceNo, setManualReferenceNo] = useState('');
  const [manualOutDate, setManualOutDate] = useState(getTodayLocalDateStr());
  const [manualOutRecipient, setManualOutRecipient] = useState('');
  const [manualOutNote, setManualOutNote] = useState('');
  const [manualOutItems, setManualOutItems] = useState<DeliveryItem[]>([]);
  const [outProdId, setOutProdId] = useState('');
  const [outBox, setOutBox] = useState('');
  const [outPiece, setOutPiece] = useState('');
  const [outSft, setOutSft] = useState('');
  const [manualOutError, setManualOutError] = useState('');

  // ================= Full Product Picker Modal (Stock In / Manual Stock Out) =================
  const [stockPickerTarget, setStockPickerTarget] = useState<'stock_in' | 'stock_out' | null>(null);
  const [stockPickerSearch, setStockPickerSearch] = useState('');
  const [stockPickerCategory, setStockPickerCategory] = useState('all');
  const [stockPickerVendor, setStockPickerVendor] = useState('all');
  const [stockPickerInStockOnly, setStockPickerInStockOnly] = useState(false);

  // ================= Delivered Challans Filter State =================
  const [deliveredSearch, setDeliveredSearch] = useState('');
  const [deliveredDateFrom, setDeliveredDateFrom] = useState('');
  const [deliveredDateTo, setDeliveredDateTo] = useState('');

  // ================= Stock Product History Filter State =================
  const [historyProdId, setHistoryProdId] = useState('');
  const [historyTypeFilter, setHistoryTypeFilter] = useState<'all' | 'in' | 'challan_out' | 'manual_out'>('all');
  const [historyDateFrom, setHistoryDateFrom] = useState('');
  const [historyDateTo, setHistoryDateTo] = useState('');
  const [historySearch, setHistorySearch] = useState('');

  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [deleteChallanTarget, setDeleteChallanTarget] = useState<Invoice | null>(null);
  const [deleteDeliveryHistoryTarget, setDeleteDeliveryHistoryTarget] = useState<DeliveryChallan | null>(null);
  const [storageTick, setStorageTick] = useState(0);

  React.useEffect(() => {
    const onUpdate = () => setStorageTick((t) => t + 1);
    window.addEventListener('app-storage-updated', onUpdate);
    window.addEventListener('storage', onUpdate);
    return () => {
      window.removeEventListener('app-storage-updated', onUpdate);
      window.removeEventListener('storage', onUpdate);
    };
  }, []);

  const canDispatch = currentUser?.role === 'admin' || (permissions ? permissions.canDispatchDelivery : true);
  const canStockIn = currentUser?.role === 'admin' || (permissions ? permissions.canStockIn : true);
  const canDeletePending =
    currentUser?.role === 'admin' || Boolean(permissions?.canDeletePendingChallan);
  const canDeleteDeliveryHistory =
    currentUser?.role === 'admin' || Boolean(permissions?.canDeleteDeliveryChallan);

  const showMsg = (msg: string) => {
    setActionErrorMsg('');
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 5500);
  };

  const showErrorMsg = (msg: string) => {
    setFeedbackMsg('');
    setActionErrorMsg(msg);
    setTimeout(() => setActionErrorMsg(''), 7000);
  };

  const executeDeletePendingChallan = (inv: Invoice) => {
    if (onDeletePendingChallan) {
      onDeletePendingChallan(inv.no);
    } else {
      const updated = StorageService.getInvoices().filter((i) => i.no !== inv.no);
      StorageService.saveInvoices(updated);
      FirestoreSyncService.syncDeleteInvoice(inv.no).catch(console.error);
      FirestoreSyncService.syncDeleteDeliveryChallansByInvoice(inv.no).catch(console.error);
    }
    setDeleteChallanTarget(null);
    onStockUpdated();
    showMsg(tr(`পেন্ডিং চালান #${inv.no} সফলভাবে মুছে ফেলা হয়েছে!`, `Pending challan #${inv.no} deleted successfully!`));
  };

  const handleDeletePendingChallanClick = (inv: Invoice) => {
    if (canDeletePending) {
      setDeleteChallanTarget(inv);
    } else if (onRequireAdminAuth) {
      onRequireAdminAuth(
        tr(`পেন্ডিং চালান #${inv.no} মুছে ফেলা`, `Delete Pending Challan #${inv.no}`),
        () => executeDeletePendingChallan(inv),
        tr(`গ্রাহক: ${inv.custName} | তারিখ: ${inv.date?.slice(0, 10)}`, `Customer: ${inv.custName} | Date: ${inv.date?.slice(0, 10)}`)
      );
    }
  };

  const executeDeleteDeliveryHistory = (ch: DeliveryChallan) => {
    if (onDeleteDeliveryChallan) {
      onDeleteDeliveryChallan(ch.id);
    } else {
      FirestoreSyncService.syncDeleteDeliveryChallan(ch.id).catch(console.error);
      onStockUpdated();
    }
    setDeleteDeliveryHistoryTarget(null);
    showMsg(tr(`ডেলিভারি চালান ${ch.challanNo} মুছে ফেলা হয়েছে এবং স্টক সমন্বয় করা হয়েছে!`, `Delivery challan ${ch.challanNo} deleted and stock adjusted!`));
  };

  const handleDeleteDeliveryHistoryClick = (ch: DeliveryChallan) => {
    if (canDeleteDeliveryHistory) {
      setDeleteDeliveryHistoryTarget(ch);
    } else if (onRequireAdminAuth) {
      onRequireAdminAuth(
        tr(`ডেলিভারি চালান ${ch.challanNo} মুছে ফেলা`, `Delete Delivery Challan ${ch.challanNo}`),
        () => executeDeleteDeliveryHistory(ch),
        tr(`ইনভয়েস #${ch.invoiceNo} | গ্রাহক: ${ch.custName}`, `Invoice #${ch.invoiceNo} | Customer: ${ch.custName}`)
      );
    }
  };

  // ================= Stock In Helpers =================
  const handleSelectStockInProduct = (pId: string) => {
    setInProdId(pId);
    const p = products.find((pr) => pr.id === Number(pId));
    if (p) {
      setInRate(String(p.rate || 0));
      calcStockInTotal(p, parseNum(inBox), parseNum(inPiece), p.rate);
    }
  };

  const calcStockInTotal = (prod: Product, b: number, pc: number, r: number) => {
    let sft = 0;
    let tot = 0;
    if (prod.isTile) {
      sft = b * (prod.sftPack || 0) + (prod.qtyPack > 0 ? (pc * (prod.sftPack || 0)) / prod.qtyPack : 0);
      sft = Math.round(sft * 100) / 100;
      tot = Math.round(sft * r * 100) / 100;
      setInSft(sft.toFixed(2));
    } else {
      tot = Math.round(pc * r * 100) / 100;
      setInSft('0.00');
    }
    setInTotal(tot.toFixed(2));
  };

  const handleAddStockInItem = () => {
    const prod = products.find((pr) => pr.id === Number(inProdId));
    if (!prod) {
      showErrorMsg(tr('পণ্য নির্বাচন করুন।', 'Please select a product.'));
      return;
    }
    const b = parseNum(inBox);
    const pc = parseNum(inPiece);
    if (b <= 0 && pc <= 0) {
      showErrorMsg(tr('বক্স বা পিস সংখ্যা দিন।', 'Enter Box or Piece quantity.'));
      return;
    }

    const newItem: StockInItem = {
      productId: prod.id,
      name: prod.name,
      dim: prod.isTile ? `${prod.w.toFixed(2)} X ${prod.h.toFixed(2)}` : '0.00 X 0.00',
      box: b,
      piece: pc,
      sft: parseNum(inSft),
      rate: parseNum(inRate),
      total: parseNum(inTotal),
      isTile: prod.isTile,
    };

    setStockInItems([...stockInItems, newItem]);
    setInProdId('');
    setInBox('');
    setInPiece('');
    setInSft('');
    setInRate('');
    setInTotal('0.00');
    setActionErrorMsg('');
  };

  const handleSaveStockIn = () => {
    if (!canStockIn) {
      showErrorMsg(tr('এডমিন কর্তৃক স্টাফদের স্টক ইন এন্ট্রি করার পারমিশন বন্ধ রাখা হয়েছে।', 'Stock In permission for staff is disabled by Admin.'));
      return;
    }
    if (!vendorName.trim()) {
      showErrorMsg(tr('ভেন্ডর / সরবরাহকারীর নাম দিন।', 'Enter vendor / supplier name.'));
      return;
    }
    if (stockInItems.length === 0) {
      showErrorMsg(tr('কমপক্ষে একটি পণ্য স্টক ইন তালিকায় যোগ করুন।', 'Add at least one product to Stock In list.'));
      return;
    }

    const totalAmt = stockInItems.reduce((s, it) => s + (it.total || 0), 0);
    const record: StockInRecord = {
      id: StorageService.nextStockInId(),
      vendorName: vendorName.trim(),
      vendorChallanNo: vendorChallanNo.trim() || '—',
      referenceNo: referenceNo.trim() || '—',
      date: `${stockInDate} ${getNowLocalTimeStr()}`,
      note: stockInNote.trim(),
      items: stockInItems,
      totalAmount: totalAmt,
      receivedBy: StorageService.getCurrentUser().name,
    };

    FirestoreSyncService.syncAddStockInRecord(record).catch(console.error);
    onStockUpdated();
    showMsg(tr(`স্টক ইন রেকর্ড #${record.id} সফলভাবে সংরক্ষিত হয়েছে!`, `Stock In record #${record.id} saved successfully!`));

    // Reset stock in form
    setVendorName('');
    setVendorChallanNo('');
    setReferenceNo('');
    setStockInNote('');
    setStockInItems([]);

    // Open receipt
    onOpenPrintModal({
      isOpen: true,
      type: 'stock_in',
      stockInRecord: record,
    });
  };

  // ================= Manual Stock Out Helpers =================
  const selectedManualOutProd = products.find((pr) => pr.id === Number(outProdId));

  const handleSelectManualOutProduct = (pId: string) => {
    setManualOutError('');
    setOutProdId(pId);
    setOutBox('');
    setOutPiece('');
    setOutSft('');
  };

  const calcManualOutSft = (prod: Product, b: number, pc: number) => {
    if (prod.isTile) {
      const sft =
        b * (prod.sftPack || 0) + (prod.qtyPack > 0 ? (pc * (prod.sftPack || 0)) / prod.qtyPack : 0);
      setOutSft((Math.round(sft * 100) / 100).toFixed(2));
    } else {
      setOutSft('0.00');
    }
  };

  const handleAddManualOutItem = () => {
    setManualOutError('');
    const prod = products.find((pr) => pr.id === Number(outProdId));
    if (!prod) {
      setManualOutError(tr('তালিকা থেকে সঠিক পণ্য নির্বাচন করুন।', 'Select a valid product from the list.'));
      return;
    }
    if (manualOutItems.some((it) => it.productId === prod.id)) {
      setManualOutError(tr(`"${prod.name}" ইতিমধ্যে ম্যানুয়াল স্টক আউট তালিকায় যোগ করা আছে।`, `"${prod.name}" is already added to the manual stock out list.`));
      return;
    }
    const b = parseNum(outBox);
    const pc = parseNum(outPiece);
    if (b <= 0 && pc <= 0) {
      setManualOutError(tr('বক্স বা পিস সংখ্যা দিন।', 'Enter Box or Piece quantity.'));
      return;
    }

    const avail = StorageService.getAvailableProductStock(prod);
    if (!avail.hasStock) {
      setManualOutError(tr(`পণ্য "${prod.name}" বর্তমানে স্টকে নেই (০ স্টক) — স্টক আউট করা যাবে না।`, `Product "${prod.name}" is out of stock (0 stock) — cannot stock out.`));
      return;
    }

    if (prod.isTile && (prod.qtyPack || 0) > 0) {
      const reqPcs = b * prod.qtyPack + pc;
      if (reqPcs > avail.totalPieces) {
        setManualOutError(
          tr(
            `পণ্য "${prod.name}" এর বর্তমান স্টক আছে ${avail.stockBox} বক্স ${avail.stockPiece} পিস। এর চেয়ে বেশি স্টক আউট করা যাবে না।`,
            `Product "${prod.name}" currently has ${avail.stockBox} Box ${avail.stockPiece} Pcs in stock. Cannot exceed stock.`
          )
        );
        return;
      }
    } else if (b > avail.stockBox || pc > avail.stockPiece) {
      setManualOutError(
        tr(
          `পণ্য "${prod.name}" এর বর্তমান স্টক আছে ${avail.stockBox} বক্স ${avail.stockPiece} পিস। এর চেয়ে বেশি স্টক আউট করা যাবে না।`,
          `Product "${prod.name}" currently has ${avail.stockBox} Box ${avail.stockPiece} Pcs in stock. Cannot exceed stock.`
        )
      );
      return;
    }

    const finalSft = prod.isTile ? parseNum(outSft) : 0;
    const newItem: DeliveryItem = {
      productId: prod.id,
      name: prod.name,
      dim: prod.isTile ? `${prod.w.toFixed(2)} X ${prod.h.toFixed(2)}` : '0.00 X 0.00',
      box: b,
      piece: pc,
      sft: finalSft,
      isTile: prod.isTile,
    };

    setManualOutItems([...manualOutItems, newItem]);
    setOutProdId('');
    setOutBox('');
    setOutPiece('');
    setOutSft('');
  };

  const handleSaveManualStockOut = () => {
    setManualOutError('');
    if (!canDispatch) {
      setManualOutError(tr('এডমিন কর্তৃক স্টাফদের স্টক আউট / ডেলিভারি পারমিশন বন্ধ রাখা হয়েছে।', 'Stock out / delivery permission for staff is disabled by Admin.'));
      return;
    }
    const trimmedRef = manualRefInput.trim();
    if (!trimmedRef) {
      setManualOutError(tr('ম্যানুয়াল নম্বর / স্লিপ নম্বর দিন (যেমন: M-101 বা 501)।', 'Enter manual / slip number (e.g. M-101 or 501).'));
      return;
    }
    if (manualOutItems.length === 0) {
      setManualOutError(tr('কমপক্ষে একটি পণ্য ম্যানুয়াল স্টক আউট তালিকায় যোগ করুন।', 'Add at least one product to the manual stock out list.'));
      return;
    }

    // Double-check live stock before committing
    for (const it of manualOutItems) {
      const prod = products.find((p) => p.id === it.productId);
      const avail = StorageService.getAvailableProductStock(prod);
      if (!prod || !avail.hasStock) {
        setManualOutError(tr(`পণ্য "${it.name}" বর্তমানে স্টকে নেই।`, `Product "${it.name}" is currently out of stock.`));
        return;
      }
      if (prod.isTile && (prod.qtyPack || 0) > 0) {
        const reqPcs = it.box * prod.qtyPack + it.piece;
        if (reqPcs > avail.totalPieces) {
          setManualOutError(
            tr(
              `পণ্য "${it.name}" এর বর্তমান স্টক (${avail.stockBox}B / ${avail.stockPiece}P) পর্যাপ্ত নয়।`,
              `Current stock (${avail.stockBox}B / ${avail.stockPiece}P) of "${it.name}" is insufficient.`
            )
          );
          return;
        }
      } else if (it.box > avail.stockBox || it.piece > avail.stockPiece) {
        setManualOutError(
          tr(
            `পণ্য "${it.name}" এর বর্তমান স্টক (${avail.stockBox}B / ${avail.stockPiece}P) পর্যাপ্ত নয়।`,
            `Current stock (${avail.stockBox}B / ${avail.stockPiece}P) of "${it.name}" is insufficient.`
          )
        );
        return;
      }
    }

    const nextId = StorageService.nextDeliveryChallanId();
    const challanCode = trimmedRef.toUpperCase().startsWith('MAN') ? trimmedRef : `MAN-${trimmedRef}`;
    const manualChallan: DeliveryChallan = {
      id: nextId,
      challanNo: challanCode,
      outType: 'manual',
      manualRefNo: trimmedRef,
      referenceNo: manualReferenceNo.trim(),
      invoiceNo: 0,
      custId: 0,
      custName: manualOutRecipient.trim() || tr('ম্যানুয়াল স্টক আউট', 'Manual Stock Out'),
      address: '',
      phone: '',
      deal: '',
      date: `${manualOutDate} ${getNowLocalTimeStr()}`,
      vehicleNo: tr('ম্যানুয়াল স্টক আউট', 'Manual Stock Out'),
      note: manualOutNote.trim(),
      dispatchedBy: currentUser?.name || StorageService.getCurrentUser().name,
      items: manualOutItems,
    };

    FirestoreSyncService.syncAddDeliveryChallan(manualChallan).catch(console.error);
    onStockUpdated();
    showMsg(tr(`ম্যানুয়াল স্টক আউট #${trimmedRef} সফলভাবে সম্পন্ন ও স্টক মাইনাস হয়েছে!`, `Manual stock out #${trimmedRef} completed & stock deducted!`));

    // Reset manual form
    setManualRefInput(`M-${StorageService.nextDeliveryChallanId()}`);
    setManualReferenceNo('');
    setManualOutRecipient('');
    setManualOutNote('');
    setManualOutItems([]);

    onOpenPrintModal({
      isOpen: true,
      type: 'delivery_challan',
      deliveryChallan: manualChallan,
    });
  };

  // ================= Split & Full Delivery Handlers (Live Stock Validated) =================
  const openDeliveryModal = (inv: Invoice) => {
    if (!canDispatch) {
      showErrorMsg(tr('এডমিন কর্তৃক স্টাফদের চালান ডেলিভারি ডিসপ্যাচ করার পারমিশন বন্ধ রাখা হয়েছে।', 'Challan delivery dispatch permission for staff is disabled by Admin.'));
      return;
    }
    setModalErrorMsg('');
    const statusObj = StorageService.getInvoiceDeliveryStatus(inv.no);
    const inputs: { [productId: number]: { box: string; piece: string; sft: string } } = {};
    statusObj.itemStatuses.forEach((it) => {
      const prod = products.find((p) => p.id === it.productId);
      const disp = StorageService.computeDispatchableForRemaining(
        prod,
        it.remainingBox || 0,
        it.remainingPiece || 0,
        it.remainingSft || 0
      );
      inputs[it.productId] = {
        box: String(disp.dispatchBox || 0),
        piece: String(disp.dispatchPiece || 0),
        sft: String(disp.dispatchSft || 0),
      };
    });

    setDeliveryDispatchInputs(inputs);
    setDeliveryModalInvoice(inv);
    setVehicleNo('');
    setDriverName('');
    setDriverPhone('');
    setDeliveryNote('');
  };

  // 1-Click Full Delivery directly from table (only dispatches in-stock quantities; out-of-stock stay pending)
  const handleFullDeliveryInstant = (inv: Invoice) => {
    if (!canDispatch) {
      showErrorMsg(tr('এডমিন কর্তৃক স্টাফদের চালান ডেলিভারি ডিসপ্যাচ করার পারমিশন বন্ধ রাখা হয়েছে।', 'Challan delivery dispatch permission for staff is disabled by Admin.'));
      return;
    }
    const statusObj = StorageService.getInvoiceDeliveryStatus(inv.no);
    if (statusObj.isFullyDelivered) {
      return;
    }

    const dispatchItems: DeliveryItem[] = [];
    const pendingByNoStockNames: string[] = [];

    statusObj.itemStatuses
      .filter((it) => it.remainingBox > 0 || it.remainingPiece > 0)
      .forEach((it) => {
        const prod = products.find((p) => p.id === it.productId);
        const disp = StorageService.computeDispatchableForRemaining(
          prod,
          it.remainingBox,
          it.remainingPiece,
          it.remainingSft
        );
        if (disp.hasAnyStock && (disp.dispatchBox > 0 || disp.dispatchPiece > 0)) {
          dispatchItems.push({
            productId: it.productId,
            name: it.name,
            dim: it.dim,
            box: disp.dispatchBox,
            piece: disp.dispatchPiece,
            sft: disp.dispatchSft,
            isTile: it.isTile,
          });
          if (disp.isPartialByStock) {
            pendingByNoStockNames.push(tr(`${it.name} (আংশিক স্টক)`, `${it.name} (Partial stock)`));
          }
        } else {
          pendingByNoStockNames.push(it.name);
        }
      });

    if (dispatchItems.length === 0) {
      showErrorMsg(
        tr(
          `চালান #${inv.no} এর কোনো পণ্যই বর্তমানে স্টকে নেই (${pendingByNoStockNames.join(', ')})। স্টকে না থাকা পর্যন্ত চালানটি পেন্ডিং ঘরেই থাকবে।`,
          `None of the products in Challan #${inv.no} are currently in stock (${pendingByNoStockNames.join(', ')}). It will remain in Pending until stocked.`
        )
      );
      return;
    }

    const tripIndex = statusObj.dispatchesCount + 1;
    const challanNo = `CH-${inv.no}-${tripIndex}`;
    const deliveryChallan: DeliveryChallan = {
      id: StorageService.nextDeliveryChallanId(),
      challanNo,
      outType: 'challan',
      invoiceNo: inv.no,
      custId: inv.custId,
      custName: inv.custName,
      address: inv.address,
      phone: inv.phone,
      deal: inv.deal,
      date: getNowLocalDateTimeStr(),
      vehicleNo: pendingByNoStockNames.length > 0 ? tr('স্টক অনুযায়ী ডেলিভারি', 'Stock-Available Delivery') : tr('ফুল ডেলিভারি', 'Full Delivery'),
      note:
        pendingByNoStockNames.length > 0
          ? tr(
              `স্টকে থাকা পণ্য ডেলিভারি করা হয়েছে; স্টক না থাকায় পেন্ডিং: ${pendingByNoStockNames.join(', ')}`,
              `In-stock items delivered; out-of-stock pending: ${pendingByNoStockNames.join(', ')}`
            )
          : tr('১-ক্লিকে সম্পূর্ণ চালান ডেলিভারি সম্পন্ন', '1-Click Full Challan Delivery Completed'),
      dispatchedBy: currentUser?.name || StorageService.getCurrentUser().name,
      items: dispatchItems,
    };

    FirestoreSyncService.syncAddDeliveryChallan(deliveryChallan).catch(console.error);
    onStockUpdated();
    if (pendingByNoStockNames.length > 0) {
      showMsg(
        tr(
          `চালান ${challanNo} থেকে স্টকে থাকা পণ্যের স্টক মাইনাস ও ডেলিভারি হয়েছে। স্টকে না থাকায় পেন্ডিং এ আছে: ${pendingByNoStockNames.join(', ')}`,
          `In-stock items dispatched & deducted under ${challanNo}. Out-of-stock pending: ${pendingByNoStockNames.join(', ')}`
        )
      );
    } else {
      showMsg(tr(`চালান ${challanNo} সম্পূর্ণ ডেলিভারি সম্পন্ন ও স্টক আউট হয়েছে!`, `Challan ${challanNo} fully delivered & stocked out!`));
    }

    // Open delivery challan slip print
    onOpenPrintModal({
      isOpen: true,
      type: 'delivery_challan',
      deliveryChallan,
    });
  };

  // Confirm custom / split delivery from modal (enforces live stock!)
  const handleConfirmSplitDelivery = () => {
    if (!deliveryModalInvoice) return;
    setModalErrorMsg('');
    const statusObj = StorageService.getInvoiceDeliveryStatus(deliveryModalInvoice.no);

    const dispatchItems: DeliveryItem[] = [];
    let hasQty = false;

    for (const it of statusObj.itemStatuses) {
      const input = deliveryDispatchInputs[it.productId] || { box: '0', piece: '0', sft: '0' };
      const b = parseNum(input.box);
      const pc = parseNum(input.piece);

      if (b > it.remainingBox || (b === it.remainingBox && pc > it.remainingPiece)) {
        setModalErrorMsg(
          tr(
            `পণ্য '${it.name}' এর অবশিষ্ট বাকি আছে ${it.remainingBox} বক্স ${it.remainingPiece} পিস। এর চেয়ে বেশি ডেলিভারি দেওয়া সম্ভব নয়।`,
            `Product '${it.name}' has ${it.remainingBox} Box ${it.remainingPiece} Pcs remaining. Cannot deliver more than remaining.`
          )
        );
        return;
      }

      if (b > 0 || pc > 0) {
        const prod = products.find((pr) => pr.id === it.productId);
        const avail = StorageService.getAvailableProductStock(prod);
        if (!prod || !avail.hasStock) {
          setModalErrorMsg(
            tr(
              `পণ্য '${it.name}' বর্তমানে স্টকে নেই (০ স্টক)! এটি পেন্ডিং এ রেখে শুধুমাত্র স্টকে থাকা পণ্য ডেলিভারি দিন।`,
              `Product '${it.name}' is currently out of stock (0 stock)! Keep it pending and dispatch only in-stock items.`
            )
          );
          return;
        }
        if (prod.isTile && (prod.qtyPack || 0) > 0) {
          const reqPcs = b * prod.qtyPack + pc;
          if (reqPcs > avail.totalPieces) {
            setModalErrorMsg(
              tr(
                `পণ্য '${it.name}' এর বর্তমান স্টক আছে ${avail.stockBox} বক্স ${avail.stockPiece} পিস। স্টকের চেয়ে বেশি ডেলিভারি দেওয়া যাবে না (বাকিটা পেন্ডিং থাকবে)।`,
                `Product '${it.name}' has ${avail.stockBox} Box ${avail.stockPiece} Pcs in stock. Cannot exceed stock (remainder stays pending).`
              )
            );
            return;
          }
        } else if (b > avail.stockBox || pc > avail.stockPiece) {
          setModalErrorMsg(
            tr(
              `পণ্য '${it.name}' এর বর্তমান স্টক আছে ${avail.stockBox} বক্স ${avail.stockPiece} পিস। স্টকের চেয়ে বেশি ডেলিভারি দেওয়া যাবে না।`,
              `Product '${it.name}' has ${avail.stockBox} Box ${avail.stockPiece} Pcs in stock. Cannot exceed stock.`
            )
          );
          return;
        }

        hasQty = true;
        let sft = 0;
        if (prod.isTile) {
          sft = b * (prod.sftPack || 0) + (prod.qtyPack > 0 ? (pc * (prod.sftPack || 0)) / prod.qtyPack : 0);
          sft = Math.round(sft * 100) / 100;
        }
        dispatchItems.push({
          productId: it.productId,
          name: it.name,
          dim: it.dim,
          box: b,
          piece: pc,
          sft,
          isTile: it.isTile,
        });
      }
    }

    if (!hasQty) {
      setModalErrorMsg(
        tr(
          'স্টকে থাকা কমপক্ষে একটি পণ্যের ডেলিভারি বক্স বা পিস সংখ্যা দিন (স্টকশূন্য পণ্য ০ রেখে পেন্ডিং এ থাকবে)।',
          'Enter delivery Box or Piece quantity for at least one in-stock product (out-of-stock items remain 0 & pending).'
        )
      );
      return;
    }

    const tripIndex = statusObj.dispatchesCount + 1;
    const challanNo = `CH-${deliveryModalInvoice.no}-${tripIndex}`;
    const deliveryChallan: DeliveryChallan = {
      id: StorageService.nextDeliveryChallanId(),
      challanNo,
      outType: 'challan',
      invoiceNo: deliveryModalInvoice.no,
      custId: deliveryModalInvoice.custId,
      custName: deliveryModalInvoice.custName,
      address: deliveryModalInvoice.address,
      phone: deliveryModalInvoice.phone,
      deal: deliveryModalInvoice.deal,
      date: getNowLocalDateTimeStr(),
      vehicleNo: vehicleNo.trim() || '—',
      driverName: driverName.trim() || '—',
      driverPhone: driverPhone.trim() || '—',
      note: deliveryNote.trim(),
      dispatchedBy: currentUser?.name || StorageService.getCurrentUser().name,
      items: dispatchItems,
    };

    FirestoreSyncService.syncAddDeliveryChallan(deliveryChallan).catch(console.error);
    onStockUpdated();
    setDeliveryModalInvoice(null);
    showMsg(tr(`চালান ${challanNo} সফলভাবে ডেলিভারি ও স্টক মাইনাস হয়েছে! (অবশিষ্ট পণ্য পেন্ডিং এ থাকবে)`, `Challan ${challanNo} delivered & deducted from stock! (Remaining items stay pending)`));

    // Open delivery slip print
    onOpenPrintModal({
      isOpen: true,
      type: 'delivery_challan',
      deliveryChallan,
    });
  };

  const deliveryChallansHistory = React.useMemo(
    () => StorageService.getDeliveryChallans(),
    [invoices, products, storageTick]
  );
  const stockInHistory = React.useMemo(
    () => StorageService.getStockInRecords(),
    [products, storageTick]
  );

  // Unified Stock Product History Movements (Stock In + Challan Out + Manual Out)
  const productStockMovements = React.useMemo(() => {
    type Movement = {
      uid: string;
      date: string;
      kind: 'in' | 'challan_out' | 'manual_out';
      sourceLabel: string;
      refDisplay: string;
      productId: number;
      productName: string;
      productCode: string;
      partyName: string;
      note: string;
      box: number;
      piece: number;
      sft: number;
      userBy: string;
    };
    const list: Movement[] = [];

    stockInHistory.forEach((rec) => {
      (rec.items || []).forEach((it, idx) => {
        const prod = products.find((p) => p.id === it.productId);
        const refParts: string[] = [];
        if (rec.vendorChallanNo && rec.vendorChallanNo !== '—') refParts.push(tr(`ভেন্ডর চালান: ${rec.vendorChallanNo}`, `Vendor Challan: ${rec.vendorChallanNo}`));
        if (rec.referenceNo && rec.referenceNo !== '—') refParts.push(`PO: ${rec.referenceNo}`);
        list.push({
          uid: `in-${rec.id}-${idx}-${it.productId}`,
          date: rec.date || '',
          kind: 'in',
          sourceLabel: tr('স্টক ইন (+)', 'Stock In (+)'),
          refDisplay: refParts.length > 0 ? refParts.join(' | ') : tr(`স্টক ইন #SI-${rec.id}`, `Stock In #SI-${rec.id}`),
          productId: it.productId,
          productName: it.name || prod?.name || `#${it.productId}`,
          productCode: prod?.code || '',
          partyName: rec.vendorName || '—',
          note: rec.note || '',
          box: it.box || 0,
          piece: it.piece || 0,
          sft: it.sft || 0,
          userBy: rec.receivedBy || '—',
        });
      });
    });

    deliveryChallansHistory.forEach((ch) => {
      const isManual = ch.outType === 'manual' || ch.invoiceNo === 0;
      (ch.items || []).forEach((it, idx) => {
        const prod = products.find((p) => p.id === it.productId);
        list.push({
          uid: `out-${ch.id}-${idx}-${it.productId}`,
          date: ch.date || '',
          kind: isManual ? 'manual_out' : 'challan_out',
          sourceLabel: isManual ? tr('ম্যানুয়াল আউট (-)', 'Manual Out (-)') : tr('চালান আউট (-)', 'Challan Out (-)'),
          refDisplay: isManual
            ? tr(
                `ম্যানুয়াল নং: ${ch.manualRefNo || ch.challanNo}${ch.referenceNo ? ` | রেফারেন্স: ${ch.referenceNo}` : ''}`,
                `Manual No: ${ch.manualRefNo || ch.challanNo}${ch.referenceNo ? ` | Ref: ${ch.referenceNo}` : ''}`
              )
            : tr(`চালান: ${ch.challanNo} (ইনভয়েস #${ch.invoiceNo})`, `Challan: ${ch.challanNo} (Invoice #${ch.invoiceNo})`),
          productId: it.productId,
          productName: it.name || prod?.name || `#${it.productId}`,
          productCode: prod?.code || '',
          partyName: isManual ? ch.custName || tr('ম্যানুয়াল স্টক আউট', 'Manual Stock Out') : `${ch.custName}${ch.deal ? ` (${ch.deal})` : ''}`,
          note: ch.note || '',
          box: it.box || 0,
          piece: it.piece || 0,
          sft: it.sft || 0,
          userBy: ch.dispatchedBy || '—',
        });
      });
    });

    // Sort newest first by date string
    return list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [stockInHistory, deliveryChallansHistory, products, tr]);

  const filteredMovements = React.useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return productStockMovements.filter((m) => {
      if (historyProdId && m.productId !== Number(historyProdId)) return false;
      if (historyTypeFilter !== 'all' && m.kind !== historyTypeFilter) return false;
      const d = (m.date || '').slice(0, 10);
      if (historyDateFrom && d < historyDateFrom) return false;
      if (historyDateTo && d > historyDateTo) return false;
      if (q) {
        const match =
          m.productName.toLowerCase().includes(q) ||
          m.productCode.toLowerCase().includes(q) ||
          m.refDisplay.toLowerCase().includes(q) ||
          m.partyName.toLowerCase().includes(q) ||
          m.note.toLowerCase().includes(q) ||
          m.userBy.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [productStockMovements, historyProdId, historyTypeFilter, historyDateFrom, historyDateTo, historySearch]);

  // Pending / Partial challans ONLY (excludes fully delivered invoices)
  const pendingInvoices = invoices.filter((inv) => {
    const statusObj = StorageService.getInvoiceDeliveryStatus(inv.no);
    if (statusObj.isFullyDelivered) return false;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      String(inv.no).includes(q) ||
      inv.custName.toLowerCase().includes(q) ||
      inv.phone.includes(q) ||
      inv.deal.toLowerCase().includes(q);
    return matchesSearch;
  });

  // Fully Delivered Challans list (with linked dispatch trip details)
  const deliveredChallanRows = React.useMemo(() => {
    return invoices
      .map((inv) => {
        const statusObj = StorageService.getInvoiceDeliveryStatus(inv.no);
        if (!statusObj.isFullyDelivered) return null;
        const trips = deliveryChallansHistory.filter((ch) => ch.invoiceNo === inv.no);
        const latestTrip = [...trips].sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
        const completedDate = (latestTrip?.date || inv.date || '').slice(0, 10);
        const deliveredTotalSft = statusObj.itemStatuses.reduce(
          (s, it) => s + (it.isTile ? it.deliveredSft || 0 : 0),
          0
        );
        return {
          inv,
          statusObj,
          trips,
          latestTrip,
          completedDate,
          deliveredTotalSft,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);
  }, [invoices, deliveryChallansHistory]);

  const filteredDeliveredRows = React.useMemo(() => {
    const q = deliveredSearch.toLowerCase().trim();
    return deliveredChallanRows.filter(({ inv, trips, completedDate }) => {
      if (deliveredDateFrom && completedDate < deliveredDateFrom) return false;
      if (deliveredDateTo && completedDate > deliveredDateTo) return false;
      if (!q) return true;
      const tripMatch = trips.some(
        (t) =>
          t.challanNo.toLowerCase().includes(q) ||
          (t.driverName || '').toLowerCase().includes(q) ||
          (t.vehicleNo || '').toLowerCase().includes(q)
      );
      return (
        String(inv.no).includes(q) ||
        inv.custName.toLowerCase().includes(q) ||
        (inv.phone || '').includes(q) ||
        (inv.deal || '').toLowerCase().includes(q) ||
        tripMatch
      );
    });
  }, [deliveredChallanRows, deliveredSearch, deliveredDateFrom, deliveredDateTo]);

  // Stock Picker filtered products (shows ALL updated products + category/vendor/in-stock filters)
  const stockPickerCategories = React.useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category && p.category.trim()) set.add(p.category.trim());
    });
    return Array.from(set).sort();
  }, [products]);

  const stockPickerVendors = React.useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.vendor && p.vendor.trim()) set.add(p.vendor.trim());
    });
    return Array.from(set).sort();
  }, [products]);

  const filteredStockPickerProducts = React.useMemo(() => {
    const q = stockPickerSearch.trim().toLowerCase();
    const qNorm = q.replace(/[\s\-_*]+/g, '');
    return products
      .filter((p) => {
        if (stockPickerCategory !== 'all' && (p.category || '').trim() !== stockPickerCategory) return false;
        if (stockPickerVendor !== 'all' && (p.vendor || '').trim() !== stockPickerVendor) return false;
        if (stockPickerInStockOnly) {
          const av = StorageService.getAvailableProductStock(p);
          if (!av.hasStock) return false;
        }
        if (!q) return true;
        const code = (p.code || '').toLowerCase();
        const name = (p.name || '').toLowerCase();
        const cat = (p.category || '').toLowerCase();
        const vendor = (p.vendor || '').toLowerCase();
        const sizeStr = p.w && p.h ? `${p.w}x${p.h}` : '';
        return (
          code.includes(q) ||
          name.includes(q) ||
          cat.includes(q) ||
          vendor.includes(q) ||
          String(p.id).includes(q) ||
          (qNorm &&
            (code.replace(/[\s\-_*]+/g, '').includes(qNorm) ||
              name.replace(/[\s\-_*]+/g, '').includes(qNorm) ||
              sizeStr.includes(qNorm)))
        );
      })
      .sort((a, b) => b.id - a.id);
  }, [products, stockPickerSearch, stockPickerCategory, stockPickerVendor, stockPickerInStockOnly]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4 text-xs">
      {/* Top Header & Sub-Navigation */}
      <div className="bg-white border border-slate-300 rounded-lg p-3 sm:p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Truck className="w-5 h-5 text-emerald-700" />
          <div>
            <h2 className="font-bold text-sm text-slate-800">
              {tr('ইনভেন্টরি স্টক ও চালান ডেলিভারি সিস্টেম (Stock In / Stock Out & Challan Delivery)', 'Inventory Stock & Challan Delivery System')}
            </h2>
            <p className="text-[11px] text-slate-500 font-medium">
              {tr('ভেঙ্গে ভেঙ্গে ডেলিভারি, ১-ক্লিকে ফুল চালান ডেলিভারি ও ভেন্ডর স্টক ইন', 'Split delivery, 1-click full challan dispatch & vendor stock in')}
            </p>
          </div>
        </div>

        {feedbackMsg && (
          <span className="text-emerald-700 bg-emerald-50 px-3 py-1 rounded border border-emerald-300 font-semibold flex items-center gap-1.5 shadow-2xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> {feedbackMsg}
          </span>
        )}
        {actionErrorMsg && (
          <div className="w-full text-rose-800 bg-rose-50 px-3 py-2 rounded border border-rose-300 font-semibold flex items-center justify-between gap-2 shadow-2xs">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{actionErrorMsg}</span>
            </div>
            <button onClick={() => setActionErrorMsg('')} className="text-rose-600 hover:text-rose-900 cursor-pointer shrink-0">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Sub Navigation Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setSubTab('pending_challan')}
            className={`px-3 py-1.5 rounded font-bold cursor-pointer transition flex items-center gap-1.5 ${
              subTab === 'pending_challan'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {tr('পেন্ডিং চালান', 'Pending Challan')} ({invoices.filter((i) => !StorageService.getInvoiceDeliveryStatus(i.no).isFullyDelivered).length})
          </button>
          <button
            onClick={() => setSubTab('delivered_challans')}
            className={`px-3 py-1.5 rounded font-bold cursor-pointer transition flex items-center gap-1.5 ${
              subTab === 'delivered_challans'
                ? 'bg-teal-800 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {tr('ডেলিভারি সম্পন্ন চালান', 'Delivered Challans')} ({deliveredChallanRows.length})
          </button>
          <button
            onClick={() => setSubTab('stock_in')}
            className={`px-3 py-1.5 rounded font-bold cursor-pointer transition flex items-center gap-1.5 ${
              subTab === 'stock_in'
                ? 'bg-cyan-800 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            {tr('স্টক ইন (Purchase)', 'Stock In (Purchase)')}
          </button>
          <button
            onClick={() => setSubTab('stock_out')}
            className={`px-3 py-1.5 rounded font-bold cursor-pointer transition flex items-center gap-1.5 ${
              subTab === 'stock_out'
                ? 'bg-amber-700 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <ArrowUpFromLine className="w-3.5 h-3.5" />
            {tr('ম্যানুয়াল স্টক আউট', 'Manual Stock Out')}
          </button>
          <button
            onClick={() => setSubTab('overview')}
            className={`px-3 py-1.5 rounded font-bold cursor-pointer transition flex items-center gap-1.5 ${
              subTab === 'overview'
                ? 'bg-slate-800 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            {tr('স্টক খতিয়ান', 'Stock Overview')}
          </button>
          <button
            onClick={() => setSubTab('challan_history')}
            className={`px-3 py-1.5 rounded font-bold cursor-pointer transition flex items-center gap-1.5 ${
              subTab === 'challan_history'
                ? 'bg-indigo-800 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            {tr('ডেলিভারি / আউট ইতিহাস', 'Delivery / Out History')} ({deliveryChallansHistory.length})
          </button>
          <button
            onClick={() => setSubTab('product_history')}
            className={`px-3 py-1.5 rounded font-bold cursor-pointer transition flex items-center gap-1.5 ${
              subTab === 'product_history'
                ? 'bg-purple-800 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            {tr('স্টক প্রোডাক্ট হিস্টরি', 'Stock Product History')}
          </button>
        </div>
      </div>

      {/* ================= SUB-TAB 1: PENDING CHALLANS & DELIVERY QUEUE ================= */}
      {subTab === 'pending_challan' && (
        <div className="bg-white border border-slate-300 rounded-lg shadow-2xs overflow-hidden space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-200">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr('চালান নং, গ্রাহক, ফোন বা ডিলার দিয়ে খুঁজুন...', 'Search by challan no, customer, phone or dealer...')}
                className="w-full bg-white border border-slate-300 rounded pl-8 pr-2 py-1.5 text-slate-800"
              />
            </div>
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <span className="flex items-center gap-1 text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span> {tr('পেন্ডিং / আংশিক ডেলিভারি', 'Pending / Partial Delivery')}
              </span>
              <span className="flex items-center gap-1 text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span> {tr('সম্পূর্ণ ডেলিভারি সম্পন্ন', 'Fully Delivered')}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 sticky top-0">
                <tr>
                  <th className="p-2 text-center w-14">Invoice</th>
                  <th className="p-2 w-28">{tr('তারিখ', 'Date')}</th>
                  <th className="p-2">{tr('গ্রাহকের নাম ও মোবাইল', 'Customer Name & Mobile')}</th>
                  <th className="p-2">Cust. Deal</th>
                  <th className="p-2 text-center w-36">{tr('ডেলিভারি স্ট্যাটাস', 'Delivery Status')}</th>
                  <th className="p-2 text-right w-36">{tr('অর্ডার / ডেলিভারি / বাকি', 'Order / Delivered / Left')}</th>
                  <th className="p-2 text-center w-52">{tr('ডেলিভারি অ্যাকশন', 'Delivery Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingInvoices.map((inv) => {
                  const statusObj = StorageService.getInvoiceDeliveryStatus(inv.no);
                  const isDelivered = statusObj.isFullyDelivered;
                  const remItems = statusObj.itemStatuses.filter(
                    (it) => it.remainingBox > 0 || it.remainingPiece > 0
                  );
                  let inStockReadyCount = 0;
                  let noStockCount = 0;
                  let partialStockCount = 0;
                  remItems.forEach((it) => {
                    const prod = products.find((p) => p.id === it.productId);
                    const disp = StorageService.computeDispatchableForRemaining(
                      prod,
                      it.remainingBox,
                      it.remainingPiece,
                      it.remainingSft
                    );
                    if (!disp.hasAnyStock) noStockCount++;
                    else if (disp.isPartialByStock) partialStockCount++;
                    else inStockReadyCount++;
                  });

                  return (
                    <tr
                      key={inv.no}
                      className={`hover:bg-slate-50 transition ${
                        isDelivered ? 'bg-slate-50/60 opacity-80' : ''
                      }`}
                    >
                      <td className="p-2 text-center font-mono font-bold text-slate-900">
                        #{inv.no}
                      </td>
                      <td className="p-2 font-mono text-slate-600">{inv.date?.slice(0, 10)}</td>
                      <td className="p-2">
                        <div className="font-bold text-slate-900">{inv.custName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{inv.phone || inv.address || '—'}</div>
                      </td>
                      <td className="p-2">
                        {inv.deal ? (
                          <span className="font-semibold text-slate-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                            {inv.deal}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="p-2 text-center space-y-1">
                        {isDelivered ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                            <CheckCircle2 className="w-3 h-3" /> {tr(`ডেলিভারি সম্পন্ন (${statusObj.dispatchesCount} বার)`, `Delivered (${statusObj.dispatchesCount} trips)`)}
                          </span>
                        ) : statusObj.status === 'partial' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                            <Clock className="w-3 h-3" /> {tr(`আংশিক ডেলিভারি (${statusObj.dispatchesCount} ট্রিপ)`, `Partial (${statusObj.dispatchesCount} trips)`)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                            {tr('পেন্ডিং (অপেক্ষমাণ)', 'Pending')}
                          </span>
                        )}
                        {!isDelivered && remItems.length > 0 && (
                          <div>
                            {noStockCount === remItems.length ? (
                              <span className="inline-block text-[9px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                                {tr(`স্টকে নেই (${noStockCount} পণ্য পেন্ডিং থাকবে)`, `Out of Stock (${noStockCount} pending)`)}
                              </span>
                            ) : noStockCount > 0 || partialStockCount > 0 ? (
                              <span className="inline-block text-[9px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                {tr(`আংশিক স্টক (${noStockCount + partialStockCount} পণ্য অসম্পূর্ণ)`, `Partial Stock (${noStockCount + partialStockCount} short)`)}
                              </span>
                            ) : (
                              <span className="inline-block text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                {tr(`সব পণ্য স্টকে আছে (${inStockReadyCount})`, `All in Stock (${inStockReadyCount})`)}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-2 text-right font-mono text-[11px]">
                        <div>{tr('অর্ডার:', 'Order:')} <strong className="text-slate-900">{statusObj.orderedTotalBox}B / {statusObj.orderedTotalPiece}P</strong></div>
                        <div className="text-emerald-700">{tr('ডেলিভারি:', 'Deliv:')} <strong>{statusObj.deliveredTotalBox}B / {statusObj.deliveredTotalPiece}P</strong></div>
                        <div className="text-rose-700 font-bold">{tr('বাকি:', 'Left:')} <strong>{statusObj.remainingTotalBox}B / {statusObj.remainingTotalPiece}P</strong></div>
                      </td>
                      <td className="p-2 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {!isDelivered && (
                            <>
                              <button
                                onClick={() => openDeliveryModal(inv)}
                                disabled={!canDispatch}
                                title={!canDispatch ? tr('এডমিন কর্তৃক চালান ডেলিভারি ডিসপ্যাচ পারমিশন বন্ধ', 'Challan dispatch permission disabled by Admin') : tr('ভেঙ্গে আংশিক ডেলিভারি চালান', 'Split partial delivery challan')}
                                className={`px-2.5 py-1 rounded font-bold transition text-[11px] flex items-center gap-1 ${
                                  canDispatch
                                    ? 'bg-emerald-700 hover:bg-emerald-600 text-white cursor-pointer shadow-xs'
                                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                {canDispatch ? <Truck className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                                {tr('ভেঙ্গে ডেলিভারি', 'Split Delivery')}
                              </button>
                              <button
                                onClick={() => handleFullDeliveryInstant(inv)}
                                disabled={!canDispatch}
                                title={!canDispatch ? tr('এডমিন কর্তৃক চালান ডেলিভারি ডিসপ্যাচ পারমিশন বন্ধ', 'Challan dispatch permission disabled by Admin') : tr('১ ক্লিকে সম্পূর্ণ চালান ডেলিভারি', '1-click full challan delivery')}
                                className={`px-2.5 py-1 rounded font-bold transition text-[11px] ${
                                  canDispatch
                                    ? 'bg-cyan-800 hover:bg-cyan-700 text-white cursor-pointer shadow-xs'
                                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                {tr('ফুল ডেলিভারি', 'Full Delivery')}
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => {
                              onOpenPrintModal({
                                isOpen: true,
                                type: 'challan',
                                invoice: inv,
                              });
                            }}
                            title={tr('চালান প্রিন্ট', 'Print Challan')}
                            className="p-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded border border-slate-300 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          {!isDelivered && (
                            <button
                              onClick={() => handleDeletePendingChallanClick(inv)}
                              title={
                                canDeletePending
                                  ? tr('পেন্ডিং চালান ডিলিট করুন', 'Delete Pending Challan')
                                  : tr('ডিলিট করতে এডমিন অনুমতি বা পাসওয়ার্ড প্রয়োজন', 'Admin approval or password required to delete')
                              }
                              className={`p-1 rounded border cursor-pointer transition ${
                                canDeletePending
                                  ? 'bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border-rose-300'
                                  : 'bg-slate-100 hover:bg-amber-50 text-slate-500 hover:text-amber-700 border-slate-300'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {pendingInvoices.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      {tr(
                        'কোনো পেন্ডিং চালান পাওয়া যায়নি (ডেলিভারি সম্পন্ন চালানগুলো "ডেলিভারি সম্পন্ন চালান" ট্যাবে দেখুন)',
                        'No pending challans found (view completed ones under "Delivered Challans")'
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 1.5: DELIVERED / COMPLETED CHALLANS LIST ================= */}
      {subTab === 'delivered_challans' && (
        <div className="bg-white border border-teal-300 rounded-lg shadow-2xs overflow-hidden space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-teal-200">
            <div>
              <h3 className="font-bold text-sm text-teal-950 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700" />
                {tr(
                  'ডেলিভারি সম্পন্ন চালান তালিকা (Completed / Delivered Challans)',
                  'Completed / Delivered Challans List'
                )}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {tr(
                  'যে সকল চালান ও ইনভয়েসের সম্পূর্ণ মালামাল ডেলিভারি হয়ে গেছে তাদের পূর্ণাঙ্গ তালিকা।',
                  'Complete list of invoices and challans whose full delivery has been completed.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onOpenPrintModal({
                  isOpen: true,
                  type: 'report',
                  reportData: {
                    title: tr('ডেলিভারি সম্পন্ন চালানের তালিকা (Delivered Challans)', 'Completed / Delivered Challans Report'),
                    period:
                      deliveredDateFrom || deliveredDateTo
                        ? tr(
                            `তারিখ: ${deliveredDateFrom || 'শুরু'} থেকে ${deliveredDateTo || 'আজ'}`,
                            `Date: ${deliveredDateFrom || 'Start'} to ${deliveredDateTo || 'Today'}`
                          )
                        : tr('সকল তারিখের সম্পন্ন চালান', 'All Dates Completed Challans'),
                    blocks: [
                      {
                        caption: tr(
                          `মোট ডেলিভারি সম্পন্ন চালান: ${filteredDeliveredRows.length} টি`,
                          `Total Delivered Challans: ${filteredDeliveredRows.length}`
                        ),
                        heads: [
                          'SL',
                          tr('ইনভয়েস #', 'Invoice #'),
                          tr('ডেলিভারি তারিখ', 'Delivered Date'),
                          tr('চালান নম্বর', 'Challan No(s)'),
                          tr('গ্রাহকের নাম ও মোবাইল', 'Customer & Mobile'),
                          tr('ডিল', 'Deal'),
                          tr('ডেলিভারি পরিমাণ (Box / Pcs)', 'Delivered (Box / Pcs)'),
                          'SFT',
                        ],
                        rows: filteredDeliveredRows.map(({ inv, statusObj, trips, completedDate, deliveredTotalSft }, idx) => [
                          idx + 1,
                          `#${inv.no}`,
                          completedDate || '—',
                          trips.map((t) => t.challanNo).join(', ') || `CH-${inv.no}`,
                          `${inv.custName}${inv.phone ? ` (${inv.phone})` : ''}`,
                          inv.deal || '—',
                          `${statusObj.deliveredTotalBox}B / ${statusObj.deliveredTotalPiece}P`,
                          `${deliveredTotalSft.toFixed(2)}`,
                        ]),
                      },
                    ],
                  },
                });
              }}
              className="px-3 py-1.5 bg-teal-700 hover:bg-teal-600 text-white rounded font-bold cursor-pointer transition flex items-center gap-1.5 text-xs shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              {tr('সম্পন্ন চালান তালিকা প্রিন্ট', 'Print Completed List')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 bg-teal-50/50 p-3 rounded-lg border border-teal-200 items-end">
            <div className="lg:col-span-5">
              <label className="block text-slate-700 font-semibold mb-1">
                {tr('ইনভয়েস / চালান / গ্রাহক খুঁজুন:', 'Search Invoice / Challan / Customer:')}
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={deliveredSearch}
                  onChange={(e) => setDeliveredSearch(e.target.value)}
                  placeholder={tr('ইনভয়েস নং, CH-..., গ্রাহক, মোবাইল বা ডিল...', 'Invoice #, CH-..., customer, mobile or deal...')}
                  className="w-full bg-white border border-slate-300 rounded pl-8 pr-2 py-1.5 text-slate-800"
                />
              </div>
            </div>
            <div className="lg:col-span-3">
              <label className="block text-slate-700 font-semibold mb-1">{tr('From তারিখ:', 'From Date:')}</label>
              <input
                type="date"
                value={deliveredDateFrom}
                onChange={(e) => setDeliveredDateFrom(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono text-slate-800"
              />
            </div>
            <div className="lg:col-span-3">
              <label className="block text-slate-700 font-semibold mb-1">{tr('To তারিখ:', 'To Date:')}</label>
              <input
                type="date"
                value={deliveredDateTo}
                onChange={(e) => setDeliveredDateTo(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono text-slate-800"
              />
            </div>
            <div className="lg:col-span-1">
              <button
                type="button"
                onClick={() => {
                  setDeliveredSearch('');
                  setDeliveredDateFrom('');
                  setDeliveredDateTo('');
                }}
                className="w-full py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded text-slate-700 font-semibold cursor-pointer"
              >
                {tr('রিসেট', 'Reset')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="bg-teal-50 border border-teal-200 rounded p-2.5 flex items-center justify-between">
              <span className="font-semibold text-teal-900">{tr('মোট সম্পন্ন চালান:', 'Completed Invoices:')}</span>
              <span className="font-mono font-bold text-teal-950 text-sm">{filteredDeliveredRows.length} টি</span>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded p-2.5 flex items-center justify-between">
              <span className="font-semibold text-emerald-900">{tr('মোট ডেলিভারি পরিমাণ:', 'Total Delivered Qty:')}</span>
              <span className="font-mono font-bold text-emerald-950">
                {filteredDeliveredRows.reduce((s, r) => s + r.statusObj.deliveredTotalBox, 0)} Box /{' '}
                {filteredDeliveredRows.reduce((s, r) => s + r.statusObj.deliveredTotalPiece, 0)} Pcs
              </span>
            </div>
            <div className="bg-cyan-50 border border-cyan-200 rounded p-2.5 flex items-center justify-between">
              <span className="font-semibold text-cyan-900">{tr('মোট ডেলিভারি SFT:', 'Total Delivered SFT:')}</span>
              <span className="font-mono font-bold text-cyan-950">
                {filteredDeliveredRows.reduce((s, r) => s + r.deliveredTotalSft, 0).toFixed(2)} SFT
              </span>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full min-w-[820px] text-xs text-left border-collapse">
              <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 sticky top-0">
                <tr>
                  <th className="p-2 text-center w-10">SL</th>
                  <th className="p-2 text-center w-20">{tr('ইনভয়েস', 'Invoice')}</th>
                  <th className="p-2 w-28">{tr('সম্পন্ন তারিখ', 'Delivered Date')}</th>
                  <th className="p-2">{tr('ডেলিভারি চালান নং (Trips)', 'Delivery Challan No(s)')}</th>
                  <th className="p-2">{tr('গ্রাহকের নাম ও মোবাইল', 'Customer & Mobile')}</th>
                  <th className="p-2">{tr('ডিল', 'Cust. Deal')}</th>
                  <th className="p-2 text-right w-36">{tr('মোট ডেলিভারি', 'Delivered Qty')}</th>
                  <th className="p-2 text-center w-44">{tr('প্রিন্ট', 'Print')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDeliveredRows.map(({ inv, statusObj, trips, completedDate, deliveredTotalSft }, idx) => (
                  <tr key={inv.no} className="hover:bg-teal-50/40 transition">
                    <td className="p-2 text-center font-mono text-slate-500">{idx + 1}</td>
                    <td className="p-2 text-center font-mono">
                      <div className="font-bold text-slate-900">#{inv.no}</div>
                      <div className="text-[10px] text-slate-500">{inv.date?.slice(0, 10)}</div>
                    </td>
                    <td className="p-2 font-mono font-semibold text-teal-900">{completedDate || '—'}</td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-1">
                        {trips.length > 0 ? (
                          trips.map((trip) => (
                            <button
                              key={trip.id}
                              type="button"
                              onClick={() =>
                                onOpenPrintModal({
                                  isOpen: true,
                                  type: 'delivery_challan',
                                  deliveryChallan: trip,
                                })
                              }
                              title={tr(`${trip.challanNo} স্লিপ প্রিন্ট করুন`, `Print ${trip.challanNo} slip`)}
                              className="px-1.5 py-0.5 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 font-mono font-bold text-[10px] cursor-pointer"
                            >
                              {trip.challanNo}
                            </button>
                          ))
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" /> {tr('সম্পন্ন', 'Delivered')}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {tr(`${statusObj.dispatchesCount} ট্রিপে সম্পূর্ণ`, `Completed in ${statusObj.dispatchesCount} trip(s)`)}
                      </div>
                    </td>
                    <td className="p-2">
                      <div className="font-bold text-slate-900">{inv.custName}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{inv.phone || inv.address || '—'}</div>
                    </td>
                    <td className="p-2">
                      {inv.deal ? (
                        <span className="font-semibold text-slate-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                          {inv.deal}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="p-2 text-right font-mono">
                      <div className="font-bold text-emerald-800">
                        {statusObj.deliveredTotalBox}B / {statusObj.deliveredTotalPiece}P
                      </div>
                      <div className="text-[10px] text-slate-600">{deliveredTotalSft.toFixed(2)} SFT</div>
                    </td>
                    <td className="p-2 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenPrintModal({
                              isOpen: true,
                              type: 'challan',
                              invoice: inv,
                            })
                          }
                          className="px-2 py-1 bg-teal-700 hover:bg-teal-600 text-white rounded font-bold cursor-pointer inline-flex items-center gap-1 text-[10px]"
                        >
                          <Printer className="w-3 h-3" />
                          {tr('চালান', 'Challan')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenPrintModal({
                              isOpen: true,
                              type: 'invoice',
                              invoice: inv,
                            })
                          }
                          className="px-2 py-1 bg-slate-700 hover:bg-slate-600 text-white rounded font-bold cursor-pointer inline-flex items-center gap-1 text-[10px]"
                        >
                          <FileText className="w-3 h-3" />
                          {tr('ইনভয়েস', 'Invoice')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredDeliveredRows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      {tr('ডেলিভারি সম্পন্ন হওয়া কোনো চালান পাওয়া যায়নি', 'No completed delivery challans found')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2: STOCK IN (VENDOR PURCHASE) ================= */}
      {subTab === 'stock_in' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-300 rounded-lg p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <ArrowDownToLine className="w-4 h-4 text-cyan-800" />
                <h3 className="font-bold text-sm text-slate-800">
                  {tr('নতুন স্টক ইন এন্ট্রি (Stock In / Vendor Purchase Entry)', 'New Stock In Entry (Vendor Purchase)')}
                </h3>
              </div>
              <span className="text-slate-500 text-[11px]">
                {tr('ভেন্ডরের মালামাল গ্রহণ ও স্টক বৃদ্ধি', 'Receive vendor stock & increase inventory')}
              </span>
            </div>

            {/* Vendor & Challan info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-slate-700 font-semibold">{tr('ভেন্ডর / সরবরাহকারী : *', 'Vendor / Supplier : *')}</label>
                  <span className="text-[10px] text-cyan-800 font-bold">{tr('অটোমেটিক তালিকা', 'Auto List')}</span>
                </div>
                
                {/* Automatic Vendor Selector Dropdown */}
                <select
                  value={registeredVendors.includes(vendorName) ? vendorName : ''}
                  onChange={(e) => {
                    if (e.target.value) setVendorName(e.target.value);
                  }}
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold text-slate-900 focus:border-cyan-700 focus:outline-hidden text-xs"
                >
                  <option value="">{tr('-- ভেন্ডরের তালিকা থেকে বাছুন --', '-- Select from Vendor List --')}</option>
                  {registeredVendors.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>

                {/* Direct edit or custom vendor typing input */}
                <input
                  type="text"
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  placeholder={tr('বা সরাসরি ভেন্ডরের নাম লিখুন...', 'Or type vendor name directly...')}
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1 text-xs text-slate-800 font-medium placeholder:text-slate-400"
                />

                {/* Quick selection chips */}
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {registeredVendors.slice(0, 5).map((v) => {
                    const shortName = v.split(' ')[0] || v;
                    return (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setVendorName(v)}
                        className={`text-[10px] px-1.5 py-0.5 rounded border transition cursor-pointer ${
                          vendorName === v
                            ? 'bg-cyan-700 text-white border-cyan-800 font-bold'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {shortName}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('ভেন্ডর চালান নম্বর (Challan No) :', 'Vendor Challan No :')}</label>
                <input
                  type="text"
                  value={vendorChallanNo}
                  onChange={(e) => setVendorChallanNo(e.target.value)}
                  placeholder="e.g. CH-9901"
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('রেফারেন্স / PO নম্বর :', 'Reference / PO No :')}</label>
                <input
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="e.g. PO-2026-08"
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('স্টক ইন তারিখ :', 'Stock In Date :')}</label>
                <input
                  type="date"
                  value={stockInDate}
                  onChange={(e) => setStockInDate(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-900"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-4">
                <label className="block text-slate-700 font-semibold mb-1">{tr('মন্তব্য / গোডাউনের স্থান (Note) :', 'Note / Warehouse Location :')}</label>
                <input
                  type="text"
                  value={stockInNote}
                  onChange={(e) => setStockInNote(e.target.value)}
                  placeholder={tr('e.g. প্রধান গোডাউন তাক নং ৩', 'e.g. Main Warehouse Rack #3')}
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900"
                />
              </div>
            </div>

            {/* Item add row for stock in */}
            <div className="bg-slate-50 border border-slate-300 rounded-lg p-3">
              <span className="font-bold text-slate-800 block mb-2 text-xs">{tr('স্টক ইন পণ্য যোগ করুন:', 'Add Stock In Product:')}</span>
              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-12 sm:col-span-4">
                  <label className="block text-slate-600 mb-0.5 flex items-center justify-between">
                    <span>{tr('পণ্য নির্বাচন (Product) :', 'Select Product :')}</span>
                    <span className="text-[10px] text-cyan-800 font-bold">
                      {tr(`মোট ${products.length} টি`, `${products.length} items`)}
                    </span>
                  </label>
                  <div className="flex items-center gap-1">
                    <div className="flex-1 min-w-0">
                      <ProductSearchSelect
                        products={products}
                        selectedProductId={inProdId}
                        onSelectProduct={(p) => handleSelectStockInProduct(p ? String(p.id) : '')}
                        placeholder={tr('কিবোর্ডে পণ্য কোড/নাম লিখুন...', 'Type product code or name...')}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setStockPickerTarget('stock_in')}
                      title={tr(`সকল ${products.length} টি পণ্যের পূর্ণ তালিকা থেকে বাছুন`, `Pick from all ${products.length} products`)}
                      className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-white rounded font-bold cursor-pointer transition shrink-0 text-xs"
                    >
                      ...
                    </button>
                  </div>
                </div>

                <div className="col-span-3 sm:col-span-1">
                  <label className="block text-slate-600 mb-0.5 text-center">{tr('বক্স', 'Box')}</label>
                  <input
                    type="text"
                    value={inBox}
                    onChange={(e) => {
                      setInBox(e.target.value);
                      const p = products.find((pr) => pr.id === Number(inProdId));
                      if (p) calcStockInTotal(p, parseNum(e.target.value), parseNum(inPiece), parseNum(inRate));
                    }}
                    placeholder="0"
                    className="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-center font-mono"
                  />
                </div>

                <div className="col-span-3 sm:col-span-1">
                  <label className="block text-slate-600 mb-0.5 text-center">{tr('পিস', 'Piece')}</label>
                  <input
                    type="text"
                    value={inPiece}
                    onChange={(e) => {
                      setInPiece(e.target.value);
                      const p = products.find((pr) => pr.id === Number(inProdId));
                      if (p) calcStockInTotal(p, parseNum(inBox), parseNum(e.target.value), parseNum(inRate));
                    }}
                    placeholder="0"
                    className="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-center font-mono"
                  />
                </div>

                <div className="col-span-3 sm:col-span-2">
                  <label className="block text-slate-600 mb-0.5 text-center">SFT</label>
                  <input
                    type="text"
                    value={inSft}
                    onChange={(e) => setInSft(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-center font-mono font-semibold"
                  />
                </div>

                <div className="col-span-3 sm:col-span-2">
                  <label className="block text-slate-600 mb-0.5 text-center">{tr('ক্রয় দর (Rate)', 'Purchase Rate')}</label>
                  <input
                    type="text"
                    value={inRate}
                    onChange={(e) => {
                      setInRate(e.target.value);
                      const p = products.find((pr) => pr.id === Number(inProdId));
                      if (p) calcStockInTotal(p, parseNum(inBox), parseNum(inPiece), parseNum(e.target.value));
                    }}
                    placeholder="0.00"
                    className="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-right font-mono font-bold"
                  />
                </div>

                <div className="col-span-8 sm:col-span-1">
                  <label className="block text-slate-600 mb-0.5 text-center">{tr('মোট (৳)', 'Total (৳)')}</label>
                  <div className="w-full bg-slate-200 border border-slate-300 rounded px-1 py-1 text-right font-mono font-bold text-slate-900 truncate">
                    {inTotal}
                  </div>
                </div>

                <div className="col-span-4 sm:col-span-1">
                  <button
                    type="button"
                    onClick={handleAddStockInItem}
                    className="w-full bg-cyan-800 hover:bg-cyan-700 text-white rounded py-1 font-bold cursor-pointer transition shadow-xs flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>
            </div>

            {/* Added stock in items table */}
            <div className="border border-slate-300 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-xs text-left border-collapse">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
                  <tr>
                    <th className="p-2 text-center w-8">SL</th>
                    <th className="p-2">{tr('পণ্যের নাম', 'Product Name')}</th>
                    <th className="p-2 text-center w-20">{tr('মাপ', 'Dim')}</th>
                    <th className="p-2 text-center w-16">Box</th>
                    <th className="p-2 text-center w-16">Piece</th>
                    <th className="p-2 text-right w-20">SFT</th>
                    <th className="p-2 text-right w-24">{tr('ক্রয় দর', 'Rate')}</th>
                    <th className="p-2 text-right w-28">{tr('মোট টাকা', 'Total Amount')}</th>
                    <th className="p-2 text-center w-12">{tr('মুছুন', 'Del')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stockInItems.map((it, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="p-2 text-center font-mono text-slate-500">{idx + 1}</td>
                      <td className="p-2 font-medium text-slate-900">{it.name}</td>
                      <td className="p-2 text-center font-mono text-[11px]">{it.dim}</td>
                      <td className="p-2 text-center font-mono font-bold text-cyan-900">{formatQty(it.box)}</td>
                      <td className="p-2 text-center font-mono font-bold text-cyan-900">{formatQty(it.piece)}</td>
                      <td className="p-2 text-right font-mono font-semibold">{(it.isTile ? it.sft : it.piece).toFixed(2)}</td>
                      <td className="p-2 text-right font-mono">{formatMoney(it.rate)}</td>
                      <td className="p-2 text-right font-mono font-bold text-slate-900">{formatMoney(it.total)}</td>
                      <td className="p-2 text-center">
                        <button
                          onClick={() => setStockInItems(stockInItems.filter((_, i) => i !== idx))}
                          className="text-rose-600 hover:text-rose-800 font-bold cursor-pointer"
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}
                  {stockInItems.length === 0 && (
                    <tr>
                      <td colSpan={9} className="p-6 text-center text-slate-400">
                        {tr("উপরে পণ্য ও পরিমাণ নির্বাচন করে 'Add' বাটনে চাপুন", "Select product & quantity above and click 'Add'")}
                      </td>
                    </tr>
                  )}
                </tbody>
                </table>
              </div>

              {stockInItems.length > 0 && (
                <div className="p-3 bg-slate-100 border-t border-slate-300 flex justify-between items-center text-xs font-mono font-bold text-slate-900">
                  <span>{tr(`মোট আইটেম: ${stockInItems.length} টি`, `Total Items: ${stockInItems.length}`)}</span>
                  <span className="text-cyan-950 text-sm">
                    {tr('সর্বমোট স্টক ইন মূল্য:', 'Total Stock In Value:')} ৳ {formatMoney(stockInItems.reduce((s, it) => s + (it.total || 0), 0))}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={handleSaveStockIn}
                className="px-6 py-2.5 bg-cyan-800 hover:bg-cyan-700 text-white rounded font-bold cursor-pointer transition shadow-md flex items-center gap-2 text-xs"
              >
                <Check className="w-4 h-4" />
                {tr('স্টক ইন নিশ্চিত করুন (Save & Add to Stock)', 'Confirm Stock In (Save & Add to Stock)')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2.5: MANUAL STOCK OUT (WITHOUT INVOICE) ================= */}
      {subTab === 'stock_out' && (
        <div className="space-y-4">
          <div className="bg-white border border-amber-300 rounded-lg p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-200">
              <div className="flex items-center gap-2">
                <ArrowUpFromLine className="w-4 h-4 text-amber-700" />
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    {tr('ম্যানুয়াল স্টক আউট (চালান / ইনভয়েস ছাড়া সরাসরি স্টক আউট)', 'Manual Stock Out (Direct Out Without Invoice)')}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {tr(
                      'ইনভয়েস চালান ছাড়া ম্যানুয়াল নম্বর দিয়ে সরাসরি গোডাউন থেকে স্টক মাইনাস করুন (হিস্টরিতে ম্যানুয়াল নম্বর ও তারিখ সংরক্ষিত থাকবে)।',
                      'Deduct warehouse stock directly using a manual slip number without an invoice (history retains manual ref & date).'
                    )}
                  </p>
                </div>
              </div>
              {!canDispatch && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-100 text-rose-800 font-bold text-[11px]">
                  <Lock className="w-3.5 h-3.5" /> {tr('পারমিশন বন্ধ আছে', 'Permission Locked')}
                </span>
              )}
            </div>

            {manualOutError && (
              <div className="bg-rose-50 border border-rose-300 text-rose-800 px-3 py-2 rounded flex items-center justify-between gap-2 font-semibold">
                <div className="flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{manualOutError}</span>
                </div>
                <button onClick={() => setManualOutError('')} className="text-rose-600 hover:text-rose-900 cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-amber-50/40 p-3 rounded-lg border border-amber-200">
              <div>
                <label className="block text-slate-700 font-bold mb-1">{tr('ম্যানুয়াল নম্বর / স্লিপ নং : *', 'Manual No / Slip No : *')}</label>
                <input
                  type="text"
                  value={manualRefInput}
                  onChange={(e) => setManualRefInput(e.target.value)}
                  placeholder={tr('যেমন: M-101 বা 505', 'e.g. M-101 or 505')}
                  className="w-full bg-white border border-amber-400 rounded px-2.5 py-1.5 font-mono font-bold text-slate-900 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">{tr('রেফারেন্স নাম্বার (Reference No) :', 'Reference Number :')}</label>
                <input
                  type="text"
                  value={manualReferenceNo}
                  onChange={(e) => setManualReferenceNo(e.target.value)}
                  placeholder={tr('রেফারেন্স থাকলে লিখুন (ঐচ্ছিক)', 'Enter reference no if any (optional)')}
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">{tr('স্টক আউট তারিখ : *', 'Stock Out Date : *')}</label>
                <input
                  type="date"
                  value={manualOutDate}
                  onChange={(e) => setManualOutDate(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('গ্রহীতা / কারণ (Recipient) :', 'Recipient / Reason :')}</label>
                <input
                  type="text"
                  value={manualOutRecipient}
                  onChange={(e) => setManualOutRecipient(e.target.value)}
                  placeholder={tr('যেমন: স্যাম্পল / ড্যামেজ / গ্রাহকের নাম', 'e.g. Sample / Damage / Customer Name')}
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('মন্তব্য / নোট (Note) :', 'Comment / Note :')}</label>
                <input
                  type="text"
                  value={manualOutNote}
                  onChange={(e) => setManualOutNote(e.target.value)}
                  placeholder={tr('অতিরিক্ত বিবরণ বা নোট...', 'Extra details or note...')}
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900"
                />
              </div>
            </div>

            {/* Product Add Row for Manual Stock Out */}
            <div className="bg-slate-50 border border-slate-300 rounded-lg p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800 text-xs">{tr('স্টক আউট পণ্য নির্বাচন করুন:', 'Select Stock Out Product:')}</span>
                {selectedManualOutProd && (() => {
                  const av = StorageService.getAvailableProductStock(selectedManualOutProd);
                  return (
                    <span
                      className={`px-2.5 py-0.5 rounded font-mono font-bold text-[11px] border ${
                        av.hasStock
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-rose-50 text-rose-800 border-rose-300'
                      }`}
                    >
                      {tr('বর্তমান স্টক:', 'Current Stock:')} {av.stockBox} Box, {av.stockPiece} Pcs ({av.stockSft.toFixed(2)} SFT)
                    </span>
                  );
                })()}
              </div>

              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-12 sm:col-span-5">
                  <label className="block text-slate-600 mb-0.5 flex items-center justify-between">
                    <span>{tr('পণ্য (Product) :', 'Product :')}</span>
                    <span className="text-[10px] text-amber-800 font-bold">
                      {tr(`আপডেট তালিকা: ${products.length} টি পণ্য`, `Updated List: ${products.length} items`)}
                    </span>
                  </label>
                  <div className="flex items-center gap-1">
                    <div className="flex-1 min-w-0">
                      <ProductSearchSelect
                        products={products}
                        selectedProductId={outProdId}
                        onSelectProduct={(p) => handleSelectManualOutProduct(p ? String(p.id) : '')}
                        addedProductIds={manualOutItems.map((it) => it.productId)}
                        placeholder={tr('পণ্য কোড বা নাম লিখুন...', 'Type product code or name...')}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setStockPickerTarget('stock_out')}
                      title={tr(`সকল ${products.length} টি পণ্যের পূর্ণ তালিকা থেকে বাছুন`, `Pick from all ${products.length} products`)}
                      className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-white rounded font-bold cursor-pointer transition shrink-0 text-xs"
                    >
                      ...
                    </button>
                  </div>
                </div>

                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-slate-600 mb-0.5 text-center">{tr('বক্স (Box)', 'Box')}</label>
                  <input
                    type="number"
                    min="0"
                    value={outBox}
                    onChange={(e) => {
                      setOutBox(e.target.value);
                      if (selectedManualOutProd) {
                        calcManualOutSft(selectedManualOutProd, parseNum(e.target.value), parseNum(outPiece));
                      }
                    }}
                    placeholder="0"
                    className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-center font-mono font-bold"
                  />
                </div>

                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-slate-600 mb-0.5 text-center">{tr('পিস (Piece)', 'Piece')}</label>
                  <input
                    type="number"
                    min="0"
                    value={outPiece}
                    onChange={(e) => {
                      setOutPiece(e.target.value);
                      if (selectedManualOutProd) {
                        calcManualOutSft(selectedManualOutProd, parseNum(outBox), parseNum(e.target.value));
                      }
                    }}
                    placeholder="0"
                    className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-center font-mono font-bold"
                  />
                </div>

                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-slate-600 mb-0.5 text-center">SFT</label>
                  <input
                    type="text"
                    readOnly
                    value={outSft || '0.00'}
                    className="w-full bg-slate-200 border border-slate-300 rounded px-2 py-1 text-center font-mono font-semibold text-slate-800"
                  />
                </div>

                <div className="col-span-12 sm:col-span-1">
                  <button
                    type="button"
                    onClick={handleAddManualOutItem}
                    className="w-full bg-amber-700 hover:bg-amber-600 text-white rounded py-1 font-bold cursor-pointer transition shadow-xs flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>
            </div>

            {/* Added Manual Stock Out Items Table */}
            <div className="border border-slate-300 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-xs text-left border-collapse">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
                    <tr>
                      <th className="p-2 text-center w-10">SL</th>
                      <th className="p-2">{tr('পণ্যের নাম', 'Product Name')}</th>
                      <th className="p-2 text-center w-24">{tr('মাপ (Dim)', 'Dim')}</th>
                      <th className="p-2 text-center w-20">Box</th>
                      <th className="p-2 text-center w-20">Piece</th>
                      <th className="p-2 text-right w-24">SFT</th>
                      <th className="p-2 text-center w-14">{tr('মুছুন', 'Del')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {manualOutItems.map((it, idx) => (
                      <tr key={it.productId} className="hover:bg-slate-50">
                        <td className="p-2 text-center font-mono text-slate-500">{idx + 1}</td>
                        <td className="p-2 font-bold text-slate-900">{it.name}</td>
                        <td className="p-2 text-center font-mono text-[11px]">{it.dim}</td>
                        <td className="p-2 text-center font-mono font-bold text-rose-800">{formatQty(it.box)}</td>
                        <td className="p-2 text-center font-mono font-bold text-rose-800">{formatQty(it.piece)}</td>
                        <td className="p-2 text-right font-mono font-semibold">
                          {(it.isTile ? it.sft : it.piece).toFixed(2)}
                        </td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            onClick={() => setManualOutItems(manualOutItems.filter((_, i) => i !== idx))}
                            className="text-rose-600 hover:text-rose-800 font-bold cursor-pointer"
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                    {manualOutItems.length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-6 text-center text-slate-400">
                          {tr("উপরে পণ্য ও পরিমাণ নির্বাচন করে 'Add' বাটনে চাপুন", "Select product & quantity above and click 'Add'")}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleSaveManualStockOut}
                disabled={!canDispatch}
                className="px-6 py-2.5 bg-amber-700 hover:bg-amber-600 disabled:opacity-40 text-white rounded font-bold cursor-pointer transition shadow-md flex items-center gap-2 text-xs"
              >
                <MinusCircle className="w-4 h-4" />
                {tr('ম্যানুয়াল স্টক আউট নিশ্চিত করুন (Save & Stock Out)', 'Confirm Manual Stock Out (Save & Deduct)')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 3: STOCK OVERVIEW ================= */}
      {subTab === 'overview' && (
        <div className="bg-white border border-slate-300 rounded-lg shadow-2xs overflow-hidden p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-200">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-emerald-700" />
              {tr('রিয়েল-টাইম পণ্য স্টক খতিয়ান (Live Inventory Stock)', 'Real-Time Live Inventory Stock')}
            </h3>
            <span className="text-slate-500 font-semibold">
              {tr(`মোট পণ্য: ${products.length} টি`, `Total Products: ${products.length}`)}
            </span>
          </div>

          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full min-w-[760px] text-xs text-left border-collapse">
              <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 sticky top-0">
                <tr>
                  <th className="p-2 text-center w-16">PID</th>
                  <th className="p-2">{tr('Product Code ও নাম', 'Product Code & Name')}</th>
                  <th className="p-2">{tr('ক্যাটাগরি', 'Category')}</th>
                  <th className="p-2 text-center w-20">{tr('মাপ (Dim)', 'Dim')}</th>
                  <th className="p-2 text-center w-24">{tr('বর্তমান স্টক (Box)', 'Stock (Box)')}</th>
                  <th className="p-2 text-center w-24">{tr('বর্তমান স্টক (Pcs)', 'Stock (Pcs)')}</th>
                  <th className="p-2 text-right w-24">{tr('মোট স্টক SFT', 'Total SFT')}</th>
                  <th className="p-2 text-right w-24">{tr('বিক্রয় মূল্য', 'Sale Price')}</th>
                  <th className="p-2 text-center w-28">{tr('স্টক স্ট্যাটাস', 'Stock Status')}</th>
                  <th className="p-2 text-center w-20">{tr('হিস্টরি', 'History')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => {
                  const sBox = p.stockBox || 0;
                  const sPc = p.stockPiece || 0;
                  const sSft = p.stockSft || 0;
                  const isLow = p.isTile ? sBox < 10 : sPc < 5;

                  return (
                    <tr key={p.id} className="hover:bg-slate-50 transition">
                      <td className="p-2 text-center font-mono font-bold text-slate-700">{p.id}</td>
                      <td className="p-2 font-bold text-slate-900">{p.name}</td>
                      <td className="p-2 text-slate-600">{p.category || '—'}</td>
                      <td className="p-2 text-center font-mono text-[11px] text-slate-600">
                        {p.isTile ? `${formatQty(p.w)} X ${formatQty(p.h)}` : '—'}
                      </td>
                      <td className="p-2 text-center font-mono font-bold text-emerald-800 text-sm">
                        {sBox}
                      </td>
                      <td className="p-2 text-center font-mono font-bold text-emerald-800 text-sm">
                        {sPc}
                      </td>
                      <td className="p-2 text-right font-mono font-semibold text-slate-900">
                        {sSft.toFixed(2)}
                      </td>
                      <td className="p-2 text-right font-mono font-semibold text-slate-800">
                        ৳ {formatMoney(p.price)}
                      </td>
                      <td className="p-2 text-center">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                            <AlertTriangle className="w-3 h-3" /> {tr('কম স্টক (Low)', 'Low Stock')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                            {tr('পর্যাপ্ত (Available)', 'Available')}
                          </span>
                        )}
                      </td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setHistoryProdId(String(p.id));
                            setHistoryTypeFilter('all');
                            setSubTab('product_history');
                          }}
                          className="px-2 py-1 bg-purple-50 hover:bg-purple-700 text-purple-800 hover:text-white border border-purple-300 rounded font-bold text-[10px] cursor-pointer transition inline-flex items-center gap-1"
                        >
                          <History className="w-3 h-3" />
                          {tr('হিস্টরি', 'History')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 4: DELIVERY CHALLANS & MANUAL STOCK OUT HISTORY ================= */}
      {subTab === 'challan_history' && (
        <div className="bg-white border border-slate-300 rounded-lg shadow-2xs overflow-hidden p-4 space-y-3">
          <div className="flex justify-between items-center pb-2 border-b border-slate-200">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-indigo-700" />
              {tr('ডেলিভারি চালান ও ম্যানুয়াল স্টক আউট ইতিহাস (Dispatched & Stock Out Log)', 'Delivery Challan & Manual Stock Out History')}
            </h3>
            <span className="text-slate-500 font-semibold">
              {tr(`মোট এন্ট্রি: ${deliveryChallansHistory.length} টি`, `Total Entries: ${deliveryChallansHistory.length}`)}
            </span>
          </div>

          <div className="overflow-x-auto max-h-[500px]">
            <table className="w-full min-w-[720px] text-xs text-left border-collapse">
              <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 sticky top-0">
                <tr>
                  <th className="p-2 text-center w-28">Challan / Ref</th>
                  <th className="p-2 text-center w-24">{tr('ধরন / Invoice', 'Type / Invoice')}</th>
                  <th className="p-2 w-32">{tr('তারিখ', 'Date')}</th>
                  <th className="p-2">{tr('গ্রাহক / বিবরণ', 'Customer / Details')}</th>
                  <th className="p-2">{tr('Cust. Deal / নোট', 'Cust. Deal / Note')}</th>
                  <th className="p-2">{tr('মাধ্যম / ড্রাইভার', 'Vehicle / Driver')}</th>
                  <th className="p-2 text-right w-28">{tr('স্টক আউট পরিমাণ', 'Stock Out Qty')}</th>
                  <th className="p-2 text-center w-28">{tr('প্রিন্ট ও অ্যাকশন', 'Print & Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deliveryChallansHistory.map((ch) => {
                  const isManual = ch.outType === 'manual' || ch.invoiceNo === 0;
                  const totBox = ch.items.reduce((s, it) => s + (it.box || 0), 0);
                  const totPc = ch.items.reduce((s, it) => s + (it.piece || 0), 0);
                  const totSft = ch.items.reduce((s, it) => s + (it.sft || 0), 0);

                  return (
                    <tr key={ch.id} className="hover:bg-slate-50 transition">
                      <td className="p-2 text-center font-mono font-bold text-emerald-900">
                        <div>{isManual ? ch.manualRefNo || ch.challanNo : ch.challanNo}</div>
                        {isManual && ch.referenceNo && (
                          <div className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded px-1 mt-0.5 inline-block">
                            {tr('রেফ:', 'Ref:')} {ch.referenceNo}
                          </div>
                        )}
                      </td>
                      <td className="p-2 text-center font-mono font-bold text-slate-700">
                        {isManual ? (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px]">
                            {tr('ম্যানুয়াল আউট', 'Manual Out')}
                          </span>
                        ) : (
                          <span>#{ch.invoiceNo}</span>
                        )}
                      </td>
                      <td className="p-2 font-mono text-slate-600">{ch.date?.slice(0, 16)}</td>
                      <td className="p-2">
                        <div className="font-bold text-slate-900">{ch.custName}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-xs">{ch.address || ch.phone || '—'}</div>
                      </td>
                      <td className="p-2 font-medium text-slate-700">{ch.deal || ch.note || '—'}</td>
                      <td className="p-2 text-slate-700">
                        <div>{ch.vehicleNo || '—'}</div>
                        <div className="text-[11px] text-slate-500">{ch.driverName && ch.driverName !== '—' ? ch.driverName : ch.dispatchedBy}</div>
                      </td>
                      <td className="p-2 text-right font-mono font-bold text-emerald-800">
                        {totBox} Box, {totPc} Pcs <br />
                        <span className="text-[10px] text-slate-500 font-normal">({totSft.toFixed(2)} Sft)</span>
                      </td>
                      <td className="p-2 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => {
                              onOpenPrintModal({
                                isOpen: true,
                                type: 'delivery_challan',
                                deliveryChallan: ch,
                              });
                            }}
                            className="px-2.5 py-1 bg-indigo-700 hover:bg-indigo-600 text-white rounded font-bold cursor-pointer transition shadow-xs inline-flex items-center gap-1 text-[11px]"
                          >
                            <Printer className="w-3 h-3" />
                            {isManual ? tr('স্লিপ', 'Slip') : tr('চালান', 'Challan')}
                          </button>
                          <button
                            onClick={() => handleDeleteDeliveryHistoryClick(ch)}
                            title={
                              canDeleteDeliveryHistory
                                ? tr('ডেলিভারি / স্টক আউট ইতিহাস ডিলিট করুন', 'Delete delivery / stock out history')
                                : tr('ডিলিট করতে এডমিন অনুমতি বা পাসওয়ার্ড প্রয়োজন', 'Admin permission or password required to delete')
                            }
                            className={`p-1 rounded border cursor-pointer transition ${
                              canDeleteDeliveryHistory
                                ? 'bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border-rose-300'
                                : 'bg-slate-100 hover:bg-amber-50 text-slate-500 hover:text-amber-700 border-slate-300'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {deliveryChallansHistory.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      {tr('কোনো ডেলিভারি চালান বা স্টক আউট ইতিহাস নেই', 'No delivery challan or stock out history found')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 5: STOCK PRODUCT HISTORY (IN / CHALLAN OUT / MANUAL OUT) ================= */}
      {subTab === 'product_history' && (
        <div className="bg-white border border-slate-300 rounded-lg shadow-2xs overflow-hidden p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-200">
            <div>
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <History className="w-4 h-4 text-purple-700" />
                {tr('স্টক প্রোডাক্ট হিস্টরি (Product Stock In / Challan Out / Manual Out History)', 'Product Stock Movement History (In / Challan Out / Manual Out)')}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {tr(
                  'প্রতিটি পণ্যের স্টক ইন এবং কোন চালান বা ম্যানুয়াল নম্বর দিয়ে আউট করা হয়েছে তা তারিখসহ দেখুন।',
                  'View stock-in and challan/manual stock-out movements for each product with dates.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const selProd = products.find((p) => p.id === Number(historyProdId));
                onOpenPrintModal({
                  isOpen: true,
                  type: 'report',
                  reportData: {
                    title: selProd
                      ? tr(`স্টক প্রোডাক্ট হিস্টরি — ${selProd.name}`, `Product Stock History — ${selProd.name}`)
                      : tr('স্টক প্রোডাক্ট হিস্টরি (সকল পণ্য)', 'Product Stock History (All Products)'),
                    period:
                      historyDateFrom || historyDateTo
                        ? tr(
                            `তারিখ: ${historyDateFrom || 'শুরু'} থেকে ${historyDateTo || 'আজ'}`,
                            `Date: ${historyDateFrom || 'Start'} to ${historyDateTo || 'Today'}`
                          )
                        : tr('সকল তারিখের রেকর্ড', 'All Dates Records'),
                    blocks: [
                      {
                        caption: tr(`মোট মুভমেন্ট: ${filteredMovements.length} টি`, `Total Movements: ${filteredMovements.length}`),
                        heads: [
                          tr('তারিখ', 'Date'),
                          tr('ধরন', 'Type'),
                          tr('চালান / ম্যানুয়াল নম্বর', 'Challan / Manual Ref'),
                          tr('পণ্যের নাম', 'Product Name'),
                          tr('ভেন্ডর / গ্রাহক', 'Vendor / Customer'),
                          'Box / Pcs',
                          'SFT',
                        ],
                        rows: filteredMovements.map((m) => [
                          m.date?.slice(0, 16) || '—',
                          m.sourceLabel,
                          m.refDisplay,
                          m.productName,
                          m.partyName,
                          `${m.kind === 'in' ? '+' : '-'}${m.box}B / ${m.piece}P`,
                          `${m.kind === 'in' ? '+' : '-'}${m.sft.toFixed(2)}`,
                        ]),
                      },
                    ],
                  },
                });
              }}
              className="px-3 py-1.5 bg-purple-700 hover:bg-purple-600 text-white rounded font-bold cursor-pointer transition flex items-center gap-1.5 text-xs shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              {tr('হিস্টরি প্রিন্ট করুন', 'Print History')}
            </button>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 items-end">
            <div className="lg:col-span-4">
              <label className="block text-slate-700 font-semibold mb-1 flex items-center justify-between">
                <span>{tr('পণ্য অনুযায়ী ফিল্টার:', 'Filter by Product:')}</span>
                {historyProdId && (
                  <button
                    type="button"
                    onClick={() => setHistoryProdId('')}
                    className="text-[10px] text-purple-700 hover:underline font-bold cursor-pointer"
                  >
                    {tr('× সকল পণ্য দেখুন', '× View All Products')}
                  </button>
                )}
              </label>
              <ProductSearchSelect
                products={products}
                selectedProductId={historyProdId}
                onSelectProduct={(p) => setHistoryProdId(p ? String(p.id) : '')}
                placeholder={tr('নির্দিষ্ট পণ্য বাছুন বা খালি রাখুন...', 'Select a product or leave blank...')}
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-slate-700 font-semibold mb-1">{tr('ধরন (Type):', 'Type:')}</label>
              <select
                value={historyTypeFilter}
                onChange={(e) => setHistoryTypeFilter(e.target.value as any)}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-slate-900 font-semibold"
              >
                <option value="all">{tr('সকল (In & Out)', 'All (In & Out)')}</option>
                <option value="in">{tr('স্টক ইন (+)', 'Stock In (+)')}</option>
                <option value="challan_out">{tr('চালান আউট (-)', 'Challan Out (-)')}</option>
                <option value="manual_out">{tr('ম্যানুয়াল আউট (-)', 'Manual Out (-)')}</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-slate-700 font-semibold mb-1">{tr('From তারিখ:', 'From Date:')}</label>
              <input
                type="date"
                value={historyDateFrom}
                onChange={(e) => setHistoryDateFrom(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono text-slate-800"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-slate-700 font-semibold mb-1">{tr('To তারিখ:', 'To Date:')}</label>
              <input
                type="date"
                value={historyDateTo}
                onChange={(e) => setHistoryDateTo(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono text-slate-800"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-slate-700 font-semibold mb-1">{tr('নম্বর / নাম খুঁজুন:', 'Search Ref / Name:')}</label>
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder={tr('চালান / ম্যানুয়াল নং...', 'Challan / Manual Ref...')}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-slate-800"
              />
            </div>
          </div>

          {/* Selected Product Live Stock Summary Card */}
          {(() => {
            const selProd = products.find((p) => p.id === Number(historyProdId));
            const totalInBox = filteredMovements.filter((m) => m.kind === 'in').reduce((s, m) => s + m.box, 0);
            const totalInPcs = filteredMovements.filter((m) => m.kind === 'in').reduce((s, m) => s + m.piece, 0);
            const totalOutBox = filteredMovements.filter((m) => m.kind !== 'in').reduce((s, m) => s + m.box, 0);
            const totalOutPcs = filteredMovements.filter((m) => m.kind !== 'in').reduce((s, m) => s + m.piece, 0);
            return (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="bg-cyan-50 border border-cyan-200 rounded p-2.5 flex items-center justify-between">
                  <span className="font-semibold text-cyan-900">{tr('মোট স্টক ইন (+):', 'Total Stock In (+):')}</span>
                  <span className="font-mono font-bold text-cyan-900">
                    +{totalInBox} Box, +{totalInPcs} Pcs
                  </span>
                </div>
                <div className="bg-rose-50 border border-rose-200 rounded p-2.5 flex items-center justify-between">
                  <span className="font-semibold text-rose-900">
                    {tr('মোট স্টক আউট (চালান/ম্যানুয়াল -):', 'Total Stock Out (Challan/Manual -):')}
                  </span>
                  <span className="font-mono font-bold text-rose-900">
                    -{totalOutBox} Box, -{totalOutPcs} Pcs
                  </span>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded p-2.5 flex items-center justify-between">
                  <span className="font-semibold text-emerald-900">
                    {selProd ? tr('নির্বাচিত পণ্যের বর্তমান স্টক:', 'Current Stock of Selected:') : tr('মোট হিস্টরি রেকর্ড:', 'Total History Records:')}
                  </span>
                  <span className="font-mono font-bold text-emerald-900">
                    {selProd
                      ? `${selProd.stockBox || 0} Box, ${selProd.stockPiece || 0} Pcs (${(selProd.stockSft || 0).toFixed(2)} Sft)`
                      : tr(`${filteredMovements.length} টি`, `${filteredMovements.length}`)}
                  </span>
                </div>
              </div>
            );
          })()}

          {/* History Table */}
          <div className="overflow-x-auto max-h-[500px]">
            <table className="w-full min-w-[780px] text-xs text-left border-collapse">
              <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 sticky top-0">
                <tr>
                  <th className="p-2 w-32">{tr('তারিখ ও সময়', 'Date & Time')}</th>
                  <th className="p-2 text-center w-32">{tr('ধরন', 'Type')}</th>
                  <th className="p-2 w-52">{tr('চালান / ম্যানুয়াল নম্বর (Ref)', 'Challan / Manual Ref')}</th>
                  <th className="p-2">{tr('পণ্যের বিবরণ', 'Product Details')}</th>
                  <th className="p-2">{tr('ভেন্ডর / গ্রাহক / নোট', 'Vendor / Customer / Note')}</th>
                  <th className="p-2 text-right w-28">{tr('পরিমাণ (Box / Pcs)', 'Qty (Box / Pcs)')}</th>
                  <th className="p-2 text-right w-20">SFT</th>
                  <th className="p-2 w-24">{tr('ইউজার', 'User')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMovements.map((m) => (
                  <tr key={m.uid} className="hover:bg-slate-50 transition">
                    <td className="p-2 font-mono text-slate-600">{m.date?.slice(0, 16) || '—'}</td>
                    <td className="p-2 text-center">
                      {m.kind === 'in' ? (
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-100 text-cyan-900 border border-cyan-300">
                          {tr('স্টক ইন (+)', 'Stock In (+)')}
                        </span>
                      ) : m.kind === 'manual_out' ? (
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          {tr('ম্যানুয়াল আউট (-)', 'Manual Out (-)')}
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-900 border border-indigo-300">
                          {tr('চালান আউট (-)', 'Challan Out (-)')}
                        </span>
                      )}
                    </td>
                    <td className="p-2 font-mono font-bold text-slate-900">{m.refDisplay}</td>
                    <td className="p-2 font-bold text-slate-900">{m.productName}</td>
                    <td className="p-2">
                      <div className="font-semibold text-slate-800">{m.partyName}</div>
                      {m.note && <div className="text-[10px] text-slate-500">{m.note}</div>}
                    </td>
                    <td
                      className={`p-2 text-right font-mono font-bold ${
                        m.kind === 'in' ? 'text-cyan-800' : 'text-rose-700'
                      }`}
                    >
                      {m.kind === 'in' ? '+' : '-'}
                      {formatQty(m.box)}B / {formatQty(m.piece)}P
                    </td>
                    <td className="p-2 text-right font-mono font-semibold text-slate-700">
                      {m.sft > 0 ? `${m.kind === 'in' ? '+' : '-'}${m.sft.toFixed(2)}` : '—'}
                    </td>
                    <td className="p-2 text-slate-600">{m.userBy}</td>
                  </tr>
                ))}
                {filteredMovements.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      {tr('নির্বাচিত ফিল্টারে কোনো স্টক মুভমেন্ট হিস্টরি পাওয়া যায়নি', 'No stock movement history found for selected filters')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= SPLIT DELIVERY MODAL ================= */}
      {deliveryModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs">
          <div className="bg-white rounded-lg shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-300">
            <div className="px-4 py-3 bg-emerald-800 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-300" />
                <h3 className="font-bold text-sm">
                  {tr(
                    `ভেঙ্গে ডেলিভারি চালান তৈরি (Split Delivery - Invoice #${deliveryModalInvoice.no})`,
                    `Create Split Delivery Challan (Invoice #${deliveryModalInvoice.no})`
                  )}
                </h3>
              </div>
              <button
                onClick={() => setDeliveryModalInvoice(null)}
                className="p-1 hover:bg-emerald-700 rounded text-emerald-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              <div className="bg-slate-50 border border-slate-200 rounded p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div>
                  <span className="text-slate-500 block">{tr('গ্রাহকের নাম:', 'Customer Name:')}</span>
                  <strong className="text-slate-900">{deliveryModalInvoice.custName}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">{tr('মোবাইল:', 'Mobile:')}</span>
                  <span className="font-mono text-slate-800">{deliveryModalInvoice.phone || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">{tr('Cust. Deal:', 'Customer Deal:')}</span>
                  <span className="font-semibold text-slate-800">{deliveryModalInvoice.deal || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">{tr('মোট বিল:', 'Total Bill:')}</span>
                  <span className="font-mono font-bold text-slate-900">
                    ৳ {formatMoney(StorageService.getInvoiceTotals(deliveryModalInvoice).sub2)}
                  </span>
                </div>
              </div>

              {modalErrorMsg && (
                <div className="bg-rose-50 border border-rose-300 text-rose-800 px-3 py-2 rounded flex items-center justify-between gap-2 text-xs font-semibold">
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{modalErrorMsg}</span>
                  </div>
                  <button onClick={() => setModalErrorMsg('')} className="text-rose-600 hover:text-rose-900 cursor-pointer shrink-0">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Delivery Items Input Table */}
              <div className="border border-slate-300 rounded-lg overflow-hidden">
                <div className="p-2 bg-slate-100 border-b border-slate-300 font-bold text-slate-800 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {tr(
                      'পণ্যভিত্তিক ডেলিভারি পরিমাণ নির্ধারণ করুন (শুধুমাত্র স্টকে থাকা পণ্য স্টক-মাইনাস হবে, বাকি পেন্ডিং থাকবে):',
                      'Set delivery quantities per product (only in-stock items deduct stock; remaining stay pending):'
                    )}
                  </span>
                </div>
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-300">
                    <tr>
                      <th className="p-2">{tr('পণ্যের নাম', 'Product Name')}</th>
                      <th className="p-2 text-center w-24">{tr('অর্ডার / ডেলিভারি', 'Ordered / Sent')}</th>
                      <th className="p-2 text-center w-20 text-rose-700">{tr('বাকি আছে', 'Remaining')}</th>
                      <th className="p-2 text-center w-24 text-cyan-900 bg-cyan-50">{tr('বর্তমান স্টক', 'In Stock')}</th>
                      <th className="p-2 text-center w-24 bg-emerald-50 text-emerald-900">{tr('ট্রিপে (Box)', 'Trip (Box)')}</th>
                      <th className="p-2 text-center w-24 bg-emerald-50 text-emerald-900">{tr('ট্রিপে (Pcs)', 'Trip (Pcs)')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {StorageService.getInvoiceDeliveryStatus(deliveryModalInvoice.no).itemStatuses.map((it) => {
                      const inp = deliveryDispatchInputs[it.productId] || { box: '0', piece: '0', sft: '0' };
                      const prod = products.find((p) => p.id === it.productId);
                      const avail = StorageService.getAvailableProductStock(prod);
                      return (
                        <tr
                          key={it.productId}
                          className={`hover:bg-slate-50 ${!avail.hasStock && (it.remainingBox > 0 || it.remainingPiece > 0) ? 'bg-rose-50/40' : ''}`}
                        >
                          <td className="p-2 font-medium text-slate-900">
                            {it.name}
                            <span className="block text-[10px] text-slate-500 font-mono">{it.dim}</span>
                            {!avail.hasStock && (it.remainingBox > 0 || it.remainingPiece > 0) && (
                              <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[9px] font-bold">
                                {tr('স্টকে নেই — পেন্ডিং এ থাকবে', 'Out of stock — stays pending')}
                              </span>
                            )}
                          </td>
                          <td className="p-2 text-center font-mono text-[11px]">
                            <div>{tr('অর্ডার:', 'Ord:')} {it.orderedBox}B/{it.orderedPiece}P</div>
                            <div className="text-emerald-700">{tr('গিয়েছে:', 'Sent:')} {it.deliveredBox}B/{it.deliveredPiece}P</div>
                          </td>
                          <td className="p-2 text-center font-mono font-bold text-rose-700">{it.remainingBox}B / {it.remainingPiece}P</td>
                          <td className="p-2 text-center font-mono font-bold bg-cyan-50/40">
                            {avail.hasStock ? (
                              <span className="text-emerald-800">{avail.stockBox}B / {avail.stockPiece}P</span>
                            ) : (
                              <span className="text-rose-700">{tr('০ স্টক', '0 Stock')}</span>
                            )}
                          </td>
                          <td className="p-2 text-center bg-emerald-50/50">
                            <input
                              type="number"
                              min="0"
                              max={it.remainingBox}
                              disabled={!avail.hasStock}
                              value={inp.box}
                              onChange={(e) => {
                                setDeliveryDispatchInputs({
                                  ...deliveryDispatchInputs,
                                  [it.productId]: { ...inp, box: e.target.value },
                                });
                              }}
                              className="w-20 bg-white disabled:bg-slate-100 disabled:text-slate-400 border border-slate-300 rounded px-1.5 py-1 text-center font-mono font-bold text-emerald-900"
                            />
                          </td>
                          <td className="p-2 text-center bg-emerald-50/50">
                            <input
                              type="number"
                              min="0"
                              max={it.remainingPiece}
                              disabled={!avail.hasStock}
                              value={inp.piece}
                              onChange={(e) => {
                                setDeliveryDispatchInputs({
                                  ...deliveryDispatchInputs,
                                  [it.productId]: { ...inp, piece: e.target.value },
                                });
                              }}
                              className="w-20 bg-white disabled:bg-slate-100 disabled:text-slate-400 border border-slate-300 rounded px-1.5 py-1 text-center font-mono font-bold text-emerald-900"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Vehicle & Driver details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded border border-slate-200 text-xs">
                <div>
                  <label className="block text-slate-700 font-semibold mb-0.5">{tr('গাড়ি নম্বর (Vehicle No) :', 'Vehicle No:')}</label>
                  <input
                    type="text"
                    value={vehicleNo}
                    onChange={(e) => setVehicleNo(e.target.value)}
                    placeholder={tr('e.g. ঢাকা মেট্রো-ন ১২-৩৪৫৬', 'e.g. Dhaka Metro-Na 12-3456')}
                    className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-0.5">{tr('ড্রাইভার / ডেলিভারিম্যান :', 'Driver / Delivery Man:')}</label>
                  <input
                    type="text"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    placeholder={tr('ড্রাইভারের নাম', 'Driver name')}
                    className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-0.5">{tr('ড্রাইভারের মোবাইল :', 'Driver Mobile:')}</label>
                  <input
                    type="text"
                    value={driverPhone}
                    onChange={(e) => setDriverPhone(e.target.value)}
                    placeholder={tr('মোবাইল নম্বর', 'Mobile number')}
                    className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono text-slate-800"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-slate-700 font-semibold mb-0.5">{tr('ডেলিভারি নোট :', 'Delivery Note:')}</label>
                  <input
                    type="text"
                    value={deliveryNote}
                    onChange={(e) => setDeliveryNote(e.target.value)}
                    placeholder={tr('e.g. সাইটে মালামাল আনলোড করার নির্দেশনা', 'e.g. Site unloading instructions')}
                    className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-slate-800"
                  />
                </div>
              </div>
            </div>

            <div className="px-4 py-3 bg-slate-100 border-t border-slate-300 flex justify-end gap-2">
              <button
                onClick={() => setDeliveryModalInvoice(null)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-semibold cursor-pointer"
              >
                {tr('বাতিল', 'Cancel')}
              </button>
              <button
                onClick={handleConfirmSplitDelivery}
                className="px-5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-bold cursor-pointer shadow-sm transition flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                {tr('ডেলিভারি চালান তৈরি ও স্টক আউট করুন', 'Create Delivery Challan & Stock Out')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= DELETE PENDING CHALLAN CONFIRMATION MODAL ================= */}
      {deleteChallanTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-rose-300 overflow-hidden text-xs">
            <div className="bg-rose-900 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-300" />
                <h3 className="font-bold text-sm">{tr('পেন্ডিং চালান ডিলিট নিশ্চিতকরণ', 'Confirm Pending Challan Delete')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteChallanTarget(null)}
                className="text-rose-200 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-slate-700 leading-relaxed font-medium">
                {tr(
                  `আপনি কি নিশ্চিতভাবে পেন্ডিং চালান #${deleteChallanTarget.no} (গ্রাহক: ${deleteChallanTarget.custName}) স্থায়ীভাবে মুছে ফেলতে চান?`,
                  `Are you sure you want to permanently delete pending challan #${deleteChallanTarget.no} (Customer: ${deleteChallanTarget.custName})?`
                )}
              </p>
              <div className="bg-amber-50 border border-amber-200 rounded p-2.5 text-[11px] text-amber-900">
                {tr(
                  'সতর্কতা: এই চালানের সাথে যুক্ত বিল ও পেন্ডিং ডেলিভারি তালিকা থেকে রেকর্ডটি মুছে যাবে এবং ক্লাউডে সিঙ্ক হবে।',
                  'Warning: The invoice and pending delivery record will be permanently deleted and synced to the cloud.'
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setDeleteChallanTarget(null)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-semibold cursor-pointer transition"
                >
                  {tr('বাতিল', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => executeDeletePendingChallan(deleteChallanTarget)}
                  className="px-4 py-2 bg-rose-700 hover:bg-rose-600 text-white rounded font-bold cursor-pointer transition flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {tr('হ্যাঁ, ডিলিট করুন', 'Yes, Delete')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= DELETE DELIVERY HISTORY CHALLAN CONFIRMATION MODAL ================= */}
      {deleteDeliveryHistoryTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-rose-300 overflow-hidden text-xs">
            <div className="bg-rose-900 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-300" />
                <h3 className="font-bold text-sm">{tr('ডেলিভারি চালান ইতিহাস ডিলিট নিশ্চিতকরণ', 'Confirm Delivery History Delete')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteDeliveryHistoryTarget(null)}
                className="text-rose-200 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-slate-700 leading-relaxed font-medium">
                {tr(
                  `আপনি কি নিশ্চিতভাবে ডেলিভারি চালান ${deleteDeliveryHistoryTarget.challanNo} (ইনভয়েস #${deleteDeliveryHistoryTarget.invoiceNo}, গ্রাহক: ${deleteDeliveryHistoryTarget.custName}) ইতিহাস থেকে স্থায়ীভাবে মুছে ফেলতে চান?`,
                  `Are you sure you want to permanently delete delivery challan ${deleteDeliveryHistoryTarget.challanNo} (Invoice #${deleteDeliveryHistoryTarget.invoiceNo}, Customer: ${deleteDeliveryHistoryTarget.custName}) from history?`
                )}
              </p>
              <div className="bg-amber-50 border border-amber-200 rounded p-2.5 text-[11px] text-amber-900">
                {tr(
                  'সতর্কতা: এটি মুছে ফেললে এই চালানের ডেলিভারি করা পণ্যের স্টক পুনরায় গোডাউন স্টকে যোগ হবে এবং ইনভয়েসের ডেলিভারি স্ট্যাটাস আপডেট হবে।',
                  'Warning: Deleting this will restore the dispatched product stock back into warehouse inventory and update the invoice delivery status.'
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setDeleteDeliveryHistoryTarget(null)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-semibold cursor-pointer transition"
                >
                  {tr('বাতিল', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => executeDeleteDeliveryHistory(deleteDeliveryHistoryTarget)}
                  className="px-4 py-2 bg-rose-700 hover:bg-rose-600 text-white rounded font-bold cursor-pointer transition flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {tr('হ্যাঁ, ডিলিট করুন', 'Yes, Delete')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= FULL PRODUCT PICKER MODAL FOR STOCK IN / STOCK OUT ================= */}
      {stockPickerTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[88vh] flex flex-col border border-slate-300 overflow-hidden text-xs">
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-amber-400" />
                <div>
                  <h3 className="font-bold text-sm text-slate-100">
                    {stockPickerTarget === 'stock_out'
                      ? tr(
                          `ম্যানুয়াল স্টক আউট — আপডেটকৃত পূর্ণ পণ্য তালিকা (${products.length} টি)`,
                          `Manual Stock Out — Updated Product List (${products.length} items)`
                        )
                      : tr(
                          `স্টক ইন — আপডেটকৃত পূর্ণ পণ্য তালিকা (${products.length} টি)`,
                          `Stock In — Updated Product List (${products.length} items)`
                        )}
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    {tr(
                      'কোড, নাম, ক্যাটাগরি বা ভেন্ডর দিয়ে ফিল্টার করে পণ্যে ক্লিক করুন',
                      'Filter by code, name, category or vendor and click a product to select'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStockPickerTarget(null)}
                className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  autoFocus
                  value={stockPickerSearch}
                  onChange={(e) => setStockPickerSearch(e.target.value)}
                  placeholder={tr('কোড, নাম, সাইজ বা আইডি লিখুন...', 'Type code, name, size or ID...')}
                  className="w-full bg-white border border-slate-300 rounded pl-8 pr-2 py-1.5 text-slate-900"
                />
              </div>
              <select
                value={stockPickerCategory}
                onChange={(e) => setStockPickerCategory(e.target.value)}
                className="bg-white border border-slate-300 rounded px-2 py-1.5 text-slate-800 font-semibold max-w-[160px]"
              >
                <option value="all">{tr(`সব ক্যাটাগরি (${products.length})`, `All Categories (${products.length})`)}</option>
                {stockPickerCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <select
                value={stockPickerVendor}
                onChange={(e) => setStockPickerVendor(e.target.value)}
                className="bg-white border border-slate-300 rounded px-2 py-1.5 text-slate-800 font-semibold max-w-[150px]"
              >
                <option value="all">{tr('সব ভেন্ডর/কোম্পানি', 'All Vendors')}</option>
                {stockPickerVendors.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1 bg-white border border-slate-300 rounded px-2 py-1.5 font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={stockPickerInStockOnly}
                  onChange={(e) => setStockPickerInStockOnly(e.target.checked)}
                  className="accent-emerald-700"
                />
                {tr('শুধু স্টক আছে', 'In Stock Only')}
              </label>
              <span className="font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded">
                {tr(`পাওয়া গেছে: ${filteredStockPickerProducts.length} টি`, `Found: ${filteredStockPickerProducts.length}`)}
              </span>
            </div>

            <div className="flex-1 overflow-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-200 text-slate-800 font-bold border-b border-slate-300 sticky top-0">
                  <tr>
                    <th className="p-2 text-center w-20">{tr('আইডি', 'PID')}</th>
                    <th className="p-2">{tr('কোড', 'Code')}</th>
                    <th className="p-2">{tr('পণ্যের নাম', 'Product Name')}</th>
                    <th className="p-2">{tr('ক্যাটাগরি / ভেন্ডর', 'Category / Vendor')}</th>
                    <th className="p-2 text-center">{tr('সাইজ', 'Size')}</th>
                    <th className="p-2 text-right">{tr('বর্তমান স্টক', 'Current Stock')}</th>
                    <th className="p-2 text-center w-20">{tr('বাছুন', 'Pick')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStockPickerProducts.map((p) => {
                    const av = StorageService.getAvailableProductStock(p);
                    const isAlreadyAdded =
                      stockPickerTarget === 'stock_out' && manualOutItems.some((it) => it.productId === p.id);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => {
                          if (stockPickerTarget === 'stock_out') {
                            handleSelectManualOutProduct(String(p.id));
                          } else {
                            handleSelectStockInProduct(String(p.id));
                          }
                          setStockPickerTarget(null);
                        }}
                        className={`cursor-pointer transition ${
                          isAlreadyAdded ? 'bg-amber-50/70 text-slate-500' : 'hover:bg-emerald-50'
                        }`}
                      >
                        <td className="p-2 text-center font-mono text-[11px] text-slate-600">{p.id}</td>
                        <td className="p-2 font-mono font-bold text-emerald-900">{p.code}</td>
                        <td className="p-2 font-semibold text-slate-900">
                          {p.name}
                          {isAlreadyAdded && (
                            <span className="ml-1.5 px-1.5 py-0.2 bg-rose-100 text-rose-700 rounded text-[10px] font-bold">
                              {tr('যোগ করা আছে', 'Added')}
                            </span>
                          )}
                        </td>
                        <td className="p-2 text-slate-600">
                          <div>{p.category || '—'}</div>
                          {p.vendor && <div className="text-[10px] text-purple-700">{p.vendor}</div>}
                        </td>
                        <td className="p-2 text-center font-mono text-slate-600">
                          {p.isTile && p.w && p.h ? `${p.w}x${p.h}"` : tr('অন্যান্য', 'Non-Tile')}
                        </td>
                        <td className="p-2 text-right font-mono font-bold">
                          <span className={av.hasStock ? 'text-emerald-800' : 'text-rose-600'}>
                            {av.stockBox}B / {av.stockPiece}P
                          </span>
                          {p.isTile && <div className="text-[10px] text-slate-500">{av.stockSft.toFixed(1)} SFT</div>}
                        </td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-bold cursor-pointer"
                          >
                            {tr('নির্বাচন', 'Select')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredStockPickerProducts.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-400">
                        {tr('কোনো পণ্য পাওয়া যায়নি', 'No products found')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
