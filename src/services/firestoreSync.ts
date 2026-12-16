import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDoc,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  Customer,
  DealerDeal,
  DeliveryChallan,
  Invoice,
  Payment,
  Product,
  ShopConfig,
  StockInRecord,
  Txn,
  AppUser,
  StaffPermissions,
  NoticeBanner,
  ContactsInfo,
  SmsGatewaySettings,
  SmsLog,
} from '../types';
import {
  StorageService,
  defaultStaffPermissions,
  defaultContactsInfo,
  defaultSmsSettings,
} from './storage';
import { CATALOG_CATEGORIES, CATALOG_PRODUCTS } from '../data/catalogProducts';
import { DBL_CERAMICS_PRODUCTS, DBL_VENDOR_NAME } from '../data/dblCeramicsProducts';

// Recursively strip undefined properties so Firestore setDoc/batch.set never throws
function sanitizeForFirestore<T>(val: T): T {
  if (val === null || val === undefined) return val;
  if (Array.isArray(val)) {
    return val
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (typeof val === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = sanitizeForFirestore(v);
      }
    }
    return out as T;
  }
  return val;
}

export class FirestoreSyncService {
  private static isInitialized = false;

  static initRealtimeSync(callbacks: {
    onShopUpdate?: (shop: ShopConfig) => void;
    onProductsUpdate?: (products: Product[]) => void;
    onCustomersUpdate?: (customers: Customer[]) => void;
    onInvoicesUpdate?: (invoices: Invoice[]) => void;
    onPaymentsUpdate?: (payments: Payment[]) => void;
    onTxnsUpdate?: (txns: Txn[]) => void;
    onDealersUpdate?: (dealers: DealerDeal[]) => void;
    onUsersUpdate?: (users: AppUser[]) => void;
    onStockInUpdate?: (records: StockInRecord[]) => void;
    onDeliveriesUpdate?: (challans: DeliveryChallan[]) => void;
    onCategoriesUpdate?: (categories: string[]) => void;
    onVendorsUpdate?: (vendors: string[]) => void;
    onPaymentMethodsUpdate?: (methods: string[]) => void;
    onStaffPermsUpdate?: (perms: StaffPermissions) => void;
    onNoticeUpdate?: (notice: NoticeBanner) => void;
    onContactsUpdate?: (contacts: ContactsInfo) => void;
    onSmsLogsUpdate?: (logs: SmsLog[]) => void;
    onSmsSettingsUpdate?: (settings: SmsGatewaySettings) => void;
  }) {
    if (this.isInitialized) return;
    this.isInitialized = true;

    const attachListeners = () => {
      const shopPath = 'shop';
      onSnapshot(
        doc(db, shopPath, 'config'),
        (snap) => {
          if (snap.exists()) {
            const shopData = snap.data() as ShopConfig;
            StorageService.saveShop(shopData);
            if (callbacks.onShopUpdate) callbacks.onShopUpdate(shopData);
            StorageService.notifyUpdate();
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `${shopPath}/config`)
      );

      const prodPath = 'products';
      onSnapshot(
        collection(db, prodPath),
        (snap) => {
          const prods: Product[] = [];
          snap.forEach((d) => prods.push(d.data() as Product));
          prods.sort((a, b) => a.id - b.id);
          StorageService.saveProducts(prods);
          if (callbacks.onProductsUpdate) callbacks.onProductsUpdate(prods);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, prodPath)
      );

      const custPath = 'customers';
      onSnapshot(
        collection(db, custPath),
        (snap) => {
          const custs: Customer[] = [];
          snap.forEach((d) => custs.push(d.data() as Customer));
          custs.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
          StorageService.saveCustomers(custs);
          if (callbacks.onCustomersUpdate) callbacks.onCustomersUpdate(custs);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, custPath)
      );

      const invPath = 'invoices';
      onSnapshot(
        collection(db, invPath),
        (snap) => {
          const invs: Invoice[] = [];
          snap.forEach((d) => invs.push(d.data() as Invoice));
          invs.sort((a, b) => b.no - a.no);
          StorageService.saveInvoices(invs);
          if (callbacks.onInvoicesUpdate) callbacks.onInvoicesUpdate(invs);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, invPath)
      );

      const payPath = 'payments';
      onSnapshot(
        collection(db, payPath),
        (snap) => {
          const pays: Payment[] = [];
          snap.forEach((d) => pays.push(d.data() as Payment));
          pays.sort((a, b) => b.id - a.id);
          StorageService.savePayments(pays);
          if (callbacks.onPaymentsUpdate) callbacks.onPaymentsUpdate(pays);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, payPath)
      );

      const txnPath = 'txns';
      onSnapshot(
        collection(db, txnPath),
        (snap) => {
          const txnsList: Txn[] = [];
          snap.forEach((d) => txnsList.push(d.data() as Txn));
          txnsList.sort((a, b) => b.id - a.id);
          StorageService.saveTxns(txnsList);
          if (callbacks.onTxnsUpdate) callbacks.onTxnsUpdate(txnsList);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, txnPath)
      );

      const dealPath = 'dealers';
      onSnapshot(
        collection(db, dealPath),
        (snap) => {
          const dealersList: DealerDeal[] = [];
          snap.forEach((d) => dealersList.push(d.data() as DealerDeal));
          dealersList.sort((a, b) => a.id - b.id);
          StorageService.saveDealers(dealersList);
          if (callbacks.onDealersUpdate) callbacks.onDealersUpdate(dealersList);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, dealPath)
      );

      const userPath = 'users';
      onSnapshot(
        collection(db, userPath),
        (snap) => {
          if (!snap.empty) {
            const usersList: AppUser[] = [];
            snap.forEach((d) => usersList.push(d.data() as AppUser));
            StorageService.saveUsers(usersList);
            if (callbacks.onUsersUpdate) callbacks.onUsersUpdate(usersList);
            StorageService.notifyUpdate();
          }
        },
        (error) => handleFirestoreError(error, OperationType.LIST, userPath)
      );

      const stockInPath = 'stockInRecords';
      onSnapshot(
        collection(db, stockInPath),
        (snap) => {
          const records: StockInRecord[] = [];
          snap.forEach((d) => records.push(d.data() as StockInRecord));
          records.sort((a, b) => b.id - a.id);
          StorageService.saveStockInRecords(records);
          if (callbacks.onStockInUpdate) callbacks.onStockInUpdate(records);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, stockInPath)
      );

      const delivPath = 'deliveryChallans';
      onSnapshot(
        collection(db, delivPath),
        (snap) => {
          const challans: DeliveryChallan[] = [];
          snap.forEach((d) => challans.push(d.data() as DeliveryChallan));
          challans.sort((a, b) => b.id - a.id);
          StorageService.saveDeliveryChallans(challans);
          if (callbacks.onDeliveriesUpdate) callbacks.onDeliveriesUpdate(challans);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, delivPath)
      );

      const metaPath = 'metadata';
      onSnapshot(
        doc(db, metaPath, 'lists'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            if (Array.isArray(data.categories)) {
              StorageService.saveCategories(data.categories);
              if (callbacks.onCategoriesUpdate) callbacks.onCategoriesUpdate(data.categories);
            }
            if (Array.isArray(data.vendors)) {
              StorageService.saveVendors(data.vendors);
              if (callbacks.onVendorsUpdate) callbacks.onVendorsUpdate(data.vendors);
            }
            if (Array.isArray(data.paymentMethods)) {
              StorageService.savePaymentMethods(data.paymentMethods);
              if (callbacks.onPaymentMethodsUpdate) {
                callbacks.onPaymentMethodsUpdate(StorageService.getPaymentMethods());
              }
            }
            if (data.staffPerms) {
              const mergedPerms: StaffPermissions = { ...defaultStaffPermissions, ...data.staffPerms };
              StorageService.saveStaffPermissions(mergedPerms);
              if (callbacks.onStaffPermsUpdate) callbacks.onStaffPermsUpdate(mergedPerms);
            }
            StorageService.notifyUpdate();
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `${metaPath}/lists`)
      );

      onSnapshot(
        doc(db, metaPath, 'notice'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as NoticeBanner;
            const normalized: NoticeBanner = {
              enabled: Boolean(data.enabled),
              message: String(data.message || ''),
              updatedAt: data.updatedAt || '',
              updatedBy: data.updatedBy || '',
            };
            StorageService.saveNotice(normalized);
            if (callbacks.onNoticeUpdate) callbacks.onNoticeUpdate(normalized);
            StorageService.notifyUpdate();
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `${metaPath}/notice`)
      );

      onSnapshot(
        doc(db, metaPath, 'contacts'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as ContactsInfo;
            const normalized: ContactsInfo = {
              companyName: data.companyName || defaultContactsInfo.companyName,
              phones: data.phones || defaultContactsInfo.phones,
              serviceMessage:
                data.serviceMessage !== undefined
                  ? String(data.serviceMessage)
                  : defaultContactsInfo.serviceMessage,
              updatedAt: data.updatedAt || '',
              updatedBy: data.updatedBy || '',
            };
            StorageService.saveContactsInfo(normalized);
            if (callbacks.onContactsUpdate) callbacks.onContactsUpdate(normalized);
            StorageService.notifyUpdate();
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `${metaPath}/contacts`)
      );

      const smsLogsPath = 'smsLogs';
      onSnapshot(
        collection(db, smsLogsPath),
        (snap) => {
          const logsList: SmsLog[] = [];
          snap.forEach((d) => logsList.push(d.data() as SmsLog));
          logsList.sort((a, b) => b.id - a.id);
          StorageService.saveSmsLogs(logsList);
          if (callbacks.onSmsLogsUpdate) callbacks.onSmsLogsUpdate(logsList);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, smsLogsPath)
      );

      onSnapshot(
        doc(db, metaPath, 'sms_settings'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as SmsGatewaySettings;
            const normalized: SmsGatewaySettings = {
              ...defaultSmsSettings,
              ...data,
              templates:
                Array.isArray(data.templates) && data.templates.length > 0
                  ? data.templates
                  : defaultSmsSettings.templates,
            };
            StorageService.saveSmsSettings(normalized);
            if (callbacks.onSmsSettingsUpdate) callbacks.onSmsSettingsUpdate(normalized);
            StorageService.notifyUpdate();
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `${metaPath}/sms_settings`)
      );
    };

    this.bootstrapDataIfEmpty()
      .catch((err) => {
        console.warn('Initial Firestore bootstrap notice:', err);
      })
      .finally(() => {
        attachListeners();
      });
  }

  static async syncShop(shop: ShopConfig) {
    StorageService.saveShop(shop);
    const path = 'shop/config';
    try {
      await setDoc(doc(db, 'shop', 'config'), sanitizeForFirestore(shop));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncSaveProduct(prod: Product) {
    const products = StorageService.getProducts();
    const idx = products.findIndex((p) => p.id === prod.id);
    if (idx >= 0) {
      products[idx] = prod;
    } else {
      products.push(prod);
    }
    StorageService.saveProducts(products);

    const path = `products/${prod.id}`;
    try {
      await setDoc(doc(db, 'products', String(prod.id)), sanitizeForFirestore(prod));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncSaveProducts(prods: Product[]) {
    if (prods.length === 0) return;
    const allProducts = StorageService.getProducts();
    for (const prod of prods) {
      const idx = allProducts.findIndex((p) => p.id === prod.id);
      if (idx >= 0) allProducts[idx] = prod;
      else allProducts.push(prod);
    }
    StorageService.saveProducts(allProducts);

    try {
      for (let i = 0; i < prods.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = prods.slice(i, i + 400);
        chunk.forEach((p) => {
          batch.set(doc(db, 'products', String(p.id)), sanitizeForFirestore(p));
        });
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    }
  }

  static async syncDeleteProduct(id: number) {
    const products = StorageService.getProducts().filter((p) => p.id !== id);
    StorageService.saveProducts(products);

    const path = `products/${id}`;
    try {
      await deleteDoc(doc(db, 'products', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  static async syncSaveCustomer(cust: Customer) {
    const customers = StorageService.getCustomers();
    const idx = customers.findIndex((c) => c.id === cust.id);
    if (idx >= 0) {
      customers[idx] = cust;
    } else {
      customers.push(cust);
    }
    StorageService.saveCustomers(customers);

    const path = `customers/${cust.id}`;
    try {
      await setDoc(doc(db, 'customers', String(cust.id)), sanitizeForFirestore(cust));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncDeleteCustomer(id: number) {
    const customers = StorageService.getCustomers().filter((c) => c.id !== id);
    StorageService.saveCustomers(customers);

    const path = `customers/${id}`;
    try {
      await deleteDoc(doc(db, 'customers', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  static async syncSaveInvoice(inv: Invoice) {
    const invoices = StorageService.getInvoices();
    const idx = invoices.findIndex((i) => i.no === inv.no);
    if (idx >= 0) {
      invoices[idx] = inv;
    } else {
      invoices.unshift(inv);
    }
    StorageService.saveInvoices(invoices);

    const path = `invoices/${inv.no}`;
    try {
      await setDoc(doc(db, 'invoices', String(inv.no)), sanitizeForFirestore(inv));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncSaveInvoices(invs: Invoice[]) {
    if (invs.length === 0) return;
    try {
      for (let i = 0; i < invs.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = invs.slice(i, i + 400);
        chunk.forEach((inv) => {
          batch.set(doc(db, 'invoices', String(inv.no)), sanitizeForFirestore(inv));
        });
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'invoices');
    }
  }

  static async syncDeleteInvoice(no: number) {
    const invoices = StorageService.getInvoices().filter((i) => i.no !== no);
    StorageService.saveInvoices(invoices);

    const path = `invoices/${no}`;
    try {
      await deleteDoc(doc(db, 'invoices', String(no)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  static async syncDeleteDeliveryChallan(challanId: number) {
    const { deletedChallan, updatedInvoice, updatedProducts } = StorageService.deleteDeliveryChallan(challanId);
    if (!deletedChallan) return;
    StorageService.notifyUpdate();

    const path = `deliveryChallans/${challanId}`;
    try {
      await deleteDoc(doc(db, 'deliveryChallans', String(challanId)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }

    if (updatedInvoice) {
      const invPath = `invoices/${updatedInvoice.no}`;
      try {
        await setDoc(doc(db, 'invoices', String(updatedInvoice.no)), sanitizeForFirestore(updatedInvoice));
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, invPath);
      }
    }

    for (const prod of updatedProducts) {
      const prodPath = `products/${prod.id}`;
      try {
        await setDoc(doc(db, 'products', String(prod.id)), sanitizeForFirestore(prod));
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, prodPath);
      }
    }
  }

  static async syncDeleteDeliveryChallansByInvoice(invoiceNo: number) {
    const allChallans = StorageService.getDeliveryChallans();
    const toDelete = allChallans.filter((ch) => ch.invoiceNo === invoiceNo);
    if (toDelete.length === 0) return;

    const remaining = allChallans.filter((ch) => ch.invoiceNo !== invoiceNo);
    StorageService.saveDeliveryChallans(remaining);
    StorageService.notifyUpdate();

    for (const ch of toDelete) {
      const path = `deliveryChallans/${ch.id}`;
      try {
        await deleteDoc(doc(db, 'deliveryChallans', String(ch.id)));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
  }

  static async syncSavePayment(payment: Payment) {
    const payments = StorageService.getPayments();
    const idx = payments.findIndex((p) => p.id === payment.id);
    if (idx >= 0) {
      payments[idx] = payment;
    } else {
      payments.unshift(payment);
    }
    payments.sort((a, b) => b.id - a.id);
    StorageService.savePayments(payments);

    const path = `payments/${payment.id}`;
    try {
      await setDoc(doc(db, 'payments', String(payment.id)), sanitizeForFirestore(payment));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncDeletePayment(id: number) {
    const payments = StorageService.getPayments().filter((p) => p.id !== id);
    StorageService.savePayments(payments);

    const path = `payments/${id}`;
    try {
      await deleteDoc(doc(db, 'payments', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  static async syncSaveTxn(t: Txn) {
    const txns = StorageService.getTxns();
    const idx = txns.findIndex((x) => x.id === t.id);
    if (idx >= 0) {
      txns[idx] = t;
    } else {
      txns.unshift(t);
    }
    txns.sort((a, b) => b.id - a.id);
    StorageService.saveTxns(txns);

    const path = `txns/${t.id}`;
    try {
      await setDoc(doc(db, 'txns', String(t.id)), sanitizeForFirestore(t));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncDeleteTxn(id: number) {
    const txns = StorageService.getTxns().filter((t) => t.id !== id);
    StorageService.saveTxns(txns);

    const path = `txns/${id}`;
    try {
      await deleteDoc(doc(db, 'txns', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  static async syncSaveDealers(dealers: DealerDeal[]) {
    StorageService.saveDealers(dealers);
    StorageService.notifyUpdate();
    for (const d of dealers) {
      try {
        await setDoc(doc(db, 'dealers', String(d.id)), sanitizeForFirestore(d));
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `dealers/${d.id}`);
      }
    }
  }

  static async syncDeleteDealer(id: number) {
    const dealers = StorageService.getDealers().filter((d) => d.id !== id);
    StorageService.saveDealers(dealers);
    StorageService.notifyUpdate();

    const path = `dealers/${id}`;
    try {
      await deleteDoc(doc(db, 'dealers', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  static async syncSaveUsers(users: AppUser[]) {
    StorageService.saveUsers(users);
    StorageService.notifyUpdate();
    for (const u of users) {
      try {
        await setDoc(doc(db, 'users', u.id), sanitizeForFirestore(u));
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${u.id}`);
      }
    }
  }

  static async syncDeleteUser(id: string) {
    const users = StorageService.getUsers().filter((u) => u.id !== id);
    StorageService.saveUsers(users);
    StorageService.notifyUpdate();

    const path = `users/${id}`;
    try {
      await deleteDoc(doc(db, 'users', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  static async syncAddStockInRecord(record: StockInRecord) {
    StorageService.addStockInRecord(record);
    StorageService.notifyUpdate();
    const path = `stockInRecords/${record.id}`;
    try {
      await setDoc(doc(db, 'stockInRecords', String(record.id)), sanitizeForFirestore(record));
      const products = StorageService.getProducts();
      for (const it of record.items) {
        const prod = products.find((p) => p.id === it.productId);
        if (prod) {
          await setDoc(doc(db, 'products', String(prod.id)), sanitizeForFirestore(prod));
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncAddDeliveryChallan(challan: DeliveryChallan) {
    StorageService.addDeliveryChallan(challan);
    StorageService.notifyUpdate();
    const path = `deliveryChallans/${challan.id}`;
    try {
      await setDoc(doc(db, 'deliveryChallans', String(challan.id)), sanitizeForFirestore(challan));
      if (challan.invoiceNo > 0) {
        const invoices = StorageService.getInvoices();
        const inv = invoices.find((i) => i.no === challan.invoiceNo);
        if (inv) {
          await setDoc(doc(db, 'invoices', String(inv.no)), sanitizeForFirestore(inv));
        }
      }
      const products = StorageService.getProducts();
      for (const it of challan.items) {
        const prod = products.find((p) => p.id === it.productId);
        if (prod) {
          await setDoc(doc(db, 'products', String(prod.id)), sanitizeForFirestore(prod));
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncMetadataLists(
    categories?: string[],
    vendors?: string[],
    staffPerms?: StaffPermissions,
    paymentMethods?: string[]
  ) {
    const currentCats = categories || StorageService.getCategories();
    const currentVendors = vendors || StorageService.getVendors();
    const currentPerms = staffPerms || StorageService.getStaffPermissions();
    const currentPaymentMethods = paymentMethods || StorageService.getPaymentMethods();

    if (categories) StorageService.saveCategories(currentCats);
    if (vendors) StorageService.saveVendors(currentVendors);
    if (staffPerms) StorageService.saveStaffPermissions(currentPerms);
    if (paymentMethods) StorageService.savePaymentMethods(currentPaymentMethods);
    StorageService.notifyUpdate();

    const path = 'metadata/lists';
    try {
      await setDoc(
        doc(db, 'metadata', 'lists'),
        sanitizeForFirestore({
          categories: currentCats,
          vendors: currentVendors,
          paymentMethods: currentPaymentMethods,
          staffPerms: currentPerms,
          bootstrapped: true,
        })
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncNotice(notice: NoticeBanner) {
    StorageService.saveNotice(notice);
    StorageService.notifyUpdate();
    const path = 'metadata/notice';
    try {
      await setDoc(doc(db, 'metadata', 'notice'), sanitizeForFirestore(notice));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncContactsInfo(contacts: ContactsInfo) {
    StorageService.saveContactsInfo(contacts);
    StorageService.notifyUpdate();
    const path = 'metadata/contacts';
    try {
      await setDoc(doc(db, 'metadata', 'contacts'), sanitizeForFirestore(contacts));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncSaveSmsLog(log: SmsLog) {
    const logs = StorageService.getSmsLogs();
    const idx = logs.findIndex((l) => l.id === log.id);
    if (idx >= 0) logs[idx] = log;
    else logs.unshift(log);
    logs.sort((a, b) => b.id - a.id);
    StorageService.saveSmsLogs(logs);
    StorageService.notifyUpdate();

    const path = `smsLogs/${log.id}`;
    try {
      await setDoc(doc(db, 'smsLogs', String(log.id)), sanitizeForFirestore(log));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncSaveSmsLogs(newLogs: SmsLog[]) {
    if (newLogs.length === 0) return;
    const logs = StorageService.getSmsLogs();
    for (const log of newLogs) {
      const idx = logs.findIndex((l) => l.id === log.id);
      if (idx >= 0) logs[idx] = log;
      else logs.unshift(log);
    }
    logs.sort((a, b) => b.id - a.id);
    StorageService.saveSmsLogs(logs);
    StorageService.notifyUpdate();

    try {
      for (let i = 0; i < newLogs.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = newLogs.slice(i, i + 400);
        chunk.forEach((l) => {
          batch.set(doc(db, 'smsLogs', String(l.id)), sanitizeForFirestore(l));
        });
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'smsLogs');
    }
  }

  static async syncDeleteSmsLog(id: number) {
    const logs = StorageService.getSmsLogs().filter((l) => l.id !== id);
    StorageService.saveSmsLogs(logs);
    StorageService.notifyUpdate();

    const path = `smsLogs/${id}`;
    try {
      await deleteDoc(doc(db, 'smsLogs', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  static async syncSmsSettings(settings: SmsGatewaySettings) {
    StorageService.saveSmsSettings(settings);
    StorageService.notifyUpdate();
    const path = 'metadata/sms_settings';
    try {
      await setDoc(doc(db, 'metadata', 'sms_settings'), sanitizeForFirestore(settings));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  private static async deleteCollectionDocs(colName: string) {
    const snap = await getDocs(collection(db, colName));
    if (snap.empty) return;
    const docsList = snap.docs;
    for (let i = 0; i < docsList.length; i += 400) {
      const batch = writeBatch(db);
      const chunk = docsList.slice(i, i + 400);
      chunk.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }

  private static async deleteDocsByIds(colName: string, docIds: Array<string | number>) {
    if (docIds.length === 0) return;
    for (let i = 0; i < docIds.length; i += 400) {
      const batch = writeBatch(db);
      const chunk = docIds.slice(i, i + 400);
      chunk.forEach((id) => batch.delete(doc(db, colName, String(id))));
      await batch.commit();
    }
  }

  static async syncClearCollections(targets: string[]) {
    StorageService.clearSelectiveData(targets);
    StorageService.notifyUpdate();
    const wipeAll = targets.includes('all');
    const allTargets = [
      'invoices',
      'payments',
      'txns',
      'stockInRecords',
      'deliveryChallans',
      'customers',
      'products',
      'dealers',
      'smsLogs',
    ];
    const toWipe = wipeAll ? allTargets : targets.filter((t) => allTargets.includes(t));

    for (const colName of toWipe) {
      try {
        await this.deleteCollectionDocs(colName);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, colName);
      }
    }
  }

  static async syncClearDailyTransactionsByRange(fromDate: string, toDate: string) {
    const { removedInvoiceNos, removedChallanIds } = StorageService.clearInvoicesByDateRange(fromDate, toDate);
    const removedPaymentIds = StorageService.clearPaymentsByDateRange(fromDate, toDate);
    const removedTxnIds = StorageService.clearTxnsByDateRange(fromDate, toDate);
    StorageService.notifyUpdate();

    try {
      await this.deleteDocsByIds('invoices', removedInvoiceNos);
      await this.deleteDocsByIds('deliveryChallans', removedChallanIds);
      await this.deleteDocsByIds('payments', removedPaymentIds);
      await this.deleteDocsByIds('txns', removedTxnIds);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'daily_transactions');
    }
  }

  static async syncClearCollectionByDateRange(
    target: 'invoices' | 'payments' | 'txns' | 'stockInRecords' | 'deliveryChallans' | 'smsLogs',
    fromDate: string,
    toDate: string
  ) {
    if (target === 'invoices') {
      const { removedInvoiceNos, removedChallanIds } = StorageService.clearInvoicesByDateRange(fromDate, toDate);
      StorageService.notifyUpdate();
      try {
        await this.deleteDocsByIds('invoices', removedInvoiceNos);
        await this.deleteDocsByIds('deliveryChallans', removedChallanIds);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'invoices');
      }
      return;
    }

    if (target === 'payments') {
      const ids = StorageService.clearPaymentsByDateRange(fromDate, toDate);
      StorageService.notifyUpdate();
      try {
        await this.deleteDocsByIds('payments', ids);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'payments');
      }
      return;
    }

    if (target === 'txns') {
      const ids = StorageService.clearTxnsByDateRange(fromDate, toDate);
      StorageService.notifyUpdate();
      try {
        await this.deleteDocsByIds('txns', ids);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'txns');
      }
      return;
    }

    if (target === 'stockInRecords') {
      const ids = StorageService.clearStockInRecordsByDateRange(fromDate, toDate);
      StorageService.notifyUpdate();
      try {
        await this.deleteDocsByIds('stockInRecords', ids);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'stockInRecords');
      }
      return;
    }

    if (target === 'deliveryChallans') {
      const ids = StorageService.clearDeliveryChallansByDateRange(fromDate, toDate);
      StorageService.notifyUpdate();
      try {
        await this.deleteDocsByIds('deliveryChallans', ids);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'deliveryChallans');
      }
      return;
    }

    if (target === 'smsLogs') {
      const ids = StorageService.clearSmsLogsByDateRange(fromDate, toDate);
      StorageService.notifyUpdate();
      try {
        await this.deleteDocsByIds('smsLogs', ids);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'smsLogs');
      }
    }
  }

  static async syncResetAllProductStockToZero() {
    const updatedProducts = StorageService.resetAllProductStockToZero();
    StorageService.notifyUpdate();
    try {
      for (let i = 0; i < updatedProducts.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = updatedProducts.slice(i, i + 400);
        chunk.forEach((p) => {
          batch.set(doc(db, 'products', String(p.id)), sanitizeForFirestore(p));
        });
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    }
  }

  static async syncResetAllCustomerOpenDueToZero() {
    const updatedCustomers = StorageService.resetAllCustomerOpenDueToZero();
    StorageService.notifyUpdate();
    try {
      for (let i = 0; i < updatedCustomers.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = updatedCustomers.slice(i, i + 400);
        chunk.forEach((c) => {
          batch.set(doc(db, 'customers', String(c.id)), sanitizeForFirestore(c));
        });
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'customers');
    }
  }

  static async syncFullRestoreFromJSON(jsonStr: string): Promise<boolean> {
    const ok = StorageService.importFromJSON(jsonStr);
    if (!ok) return false;
    StorageService.notifyUpdate();

    const data = JSON.parse(jsonStr);
    const writeChunked = async (colName: string, items: any[], getId: (item: any) => string) => {
      await this.deleteCollectionDocs(colName);
      for (let i = 0; i < items.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = items.slice(i, i + 400);
        chunk.forEach((item) => {
          batch.set(doc(db, colName, getId(item)), sanitizeForFirestore(item));
        });
        await batch.commit();
      }
    };

    try {
      if (data.shop) await setDoc(doc(db, 'shop', 'config'), sanitizeForFirestore(data.shop));
      if (Array.isArray(data.products)) await writeChunked('products', data.products, (p) => String(p.id));
      if (Array.isArray(data.customers)) await writeChunked('customers', data.customers, (c) => String(c.id));
      if (Array.isArray(data.invoices)) await writeChunked('invoices', data.invoices, (inv) => String(inv.no));
      if (Array.isArray(data.payments)) await writeChunked('payments', data.payments, (p) => String(p.id));
      if (Array.isArray(data.txns)) await writeChunked('txns', data.txns, (t) => String(t.id));
      if (Array.isArray(data.dealers)) await writeChunked('dealers', data.dealers, (d) => String(d.id));
      if (Array.isArray(data.users) && data.users.length > 0) await writeChunked('users', data.users, (u) => String(u.id));
      if (Array.isArray(data.stockInRecords)) await writeChunked('stockInRecords', data.stockInRecords, (r) => String(r.id));
      if (Array.isArray(data.deliveryChallans)) await writeChunked('deliveryChallans', data.deliveryChallans, (ch) => String(ch.id));

      await setDoc(
        doc(db, 'metadata', 'lists'),
        sanitizeForFirestore({
          categories: StorageService.getCategories(),
          vendors: StorageService.getVendors(),
          paymentMethods: StorageService.getPaymentMethods(),
          staffPerms: StorageService.getStaffPermissions(),
          bootstrapped: true,
        })
      );
      if (data.notice) {
        await setDoc(doc(db, 'metadata', 'notice'), sanitizeForFirestore(StorageService.getNotice()));
      }
      if (data.contactsInfo) {
        await setDoc(doc(db, 'metadata', 'contacts'), sanitizeForFirestore(StorageService.getContactsInfo()));
      }
      if (Array.isArray(data.smsLogs)) await writeChunked('smsLogs', data.smsLogs, (l) => String(l.id));
      if (data.smsSettings) {
        await setDoc(doc(db, 'metadata', 'sms_settings'), sanitizeForFirestore(StorageService.getSmsSettings()));
      }
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'restore');
      return false;
    }
  }

  private static async bootstrapDataIfEmpty() {
    try {
      const metaSnap = await getDoc(doc(db, 'metadata', 'lists'));
      const usersSnap = await getDocs(collection(db, 'users'));
      if (!metaSnap.exists() && usersSnap.empty) {
        console.log('Fresh Firestore detected. Bootstrapping data to Cloud Firestore...');
        const ops: Array<{ ref: ReturnType<typeof doc>; data: any }> = [];

        const shop = StorageService.getShop();
        ops.push({ ref: doc(db, 'shop', 'config'), data: sanitizeForFirestore(shop) });

        const products = StorageService.getProducts();
        for (const p of products) {
          ops.push({ ref: doc(db, 'products', String(p.id)), data: sanitizeForFirestore(p) });
        }

        const customers = StorageService.getCustomers();
        for (const c of customers) {
          ops.push({ ref: doc(db, 'customers', String(c.id)), data: sanitizeForFirestore(c) });
        }

        const invoices = StorageService.getInvoices();
        for (const inv of invoices) {
          ops.push({ ref: doc(db, 'invoices', String(inv.no)), data: sanitizeForFirestore(inv) });
        }

        const payments = StorageService.getPayments();
        for (const pay of payments) {
          ops.push({ ref: doc(db, 'payments', String(pay.id)), data: sanitizeForFirestore(pay) });
        }

        const txns = StorageService.getTxns();
        for (const t of txns) {
          ops.push({ ref: doc(db, 'txns', String(t.id)), data: sanitizeForFirestore(t) });
        }

        const dealers = StorageService.getDealers();
        for (const d of dealers) {
          ops.push({ ref: doc(db, 'dealers', String(d.id)), data: sanitizeForFirestore(d) });
        }

        const users = StorageService.getUsers();
        for (const u of users) {
          ops.push({ ref: doc(db, 'users', u.id), data: sanitizeForFirestore(u) });
        }

        const stockIns = StorageService.getStockInRecords();
        for (const s of stockIns) {
          ops.push({ ref: doc(db, 'stockInRecords', String(s.id)), data: sanitizeForFirestore(s) });
        }

        const deliveries = StorageService.getDeliveryChallans();
        for (const ch of deliveries) {
          ops.push({ ref: doc(db, 'deliveryChallans', String(ch.id)), data: sanitizeForFirestore(ch) });
        }

        ops.push({
          ref: doc(db, 'metadata', 'lists'),
          data: sanitizeForFirestore({
            categories: StorageService.getCategories(),
            vendors: StorageService.getVendors(),
            paymentMethods: StorageService.getPaymentMethods(),
            staffPerms: StorageService.getStaffPermissions(),
            bootstrapped: true,
          }),
        });

        ops.push({
          ref: doc(db, 'metadata', 'sms_settings'),
          data: sanitizeForFirestore(StorageService.getSmsSettings()),
        });
        ops.push({
          ref: doc(db, 'metadata', 'contacts'),
          data: sanitizeForFirestore(StorageService.getContactsInfo()),
        });
        ops.push({
          ref: doc(db, 'metadata', 'catalog_seed'),
          data: sanitizeForFirestore({
            bootstrapped: true,
            updatedAt: 'catalog-dbl-v2',
          }),
        });

        for (let i = 0; i < ops.length; i += 400) {
          const batch = writeBatch(db);
          const chunk = ops.slice(i, i + 400);
          for (const item of chunk) {
            batch.set(item.ref, item.data);
          }
          await batch.commit();
        }
        console.log('Bootstrap to Cloud Firestore completed successfully!');
      } else {
        const seedSnap = await getDoc(doc(db, 'metadata', 'catalog_seed'));
        const seedVersion = seedSnap.exists() ? seedSnap.data()?.updatedAt : '';
        if (!seedSnap.exists()) {
          for (let i = 0; i < CATALOG_PRODUCTS.length; i += 400) {
            const batch = writeBatch(db);
            const chunk = CATALOG_PRODUCTS.slice(i, i + 400);
            for (const p of chunk) {
              batch.set(doc(db, 'products', String(p.id)), sanitizeForFirestore(p));
            }
            await batch.commit();
          }

          const existingCats = metaSnap.exists() && Array.isArray(metaSnap.data()?.categories)
            ? metaSnap.data()!.categories as string[]
            : StorageService.getCategories();
          const existingVendors = metaSnap.exists() && Array.isArray(metaSnap.data()?.vendors)
            ? metaSnap.data()!.vendors as string[]
            : StorageService.getVendors();
          const mergedCats = Array.from(new Set([...existingCats, ...CATALOG_CATEGORIES])).sort();
          const mergedVendors = Array.from(new Set([...existingVendors, DBL_VENDOR_NAME]));
          StorageService.saveCategories(mergedCats);
          StorageService.saveVendors(mergedVendors);

          await setDoc(
            doc(db, 'metadata', 'lists'),
            sanitizeForFirestore({
              ...(metaSnap.exists() ? metaSnap.data() : {}),
              categories: mergedCats,
              vendors: mergedVendors,
              bootstrapped: true,
            })
          );
          await setDoc(
            doc(db, 'metadata', 'catalog_seed'),
            sanitizeForFirestore({
              bootstrapped: true,
              updatedAt: 'catalog-dbl-v2',
            })
          );
        } else if (seedVersion !== 'catalog-dbl-v2') {
          const existingSnap = await getDocs(collection(db, 'products'));
          const existingIds = new Set<number>();
          const existingKeys = new Set<string>();
          existingSnap.forEach((d) => {
            const p = d.data() as Product;
            existingIds.add(Number(p.id));
            const key = `${(p.code || '').trim().toLowerCase()}__${(p.grade || 'A').trim().toUpperCase()}`;
            existingKeys.add(key);
          });

          const missingDbl = DBL_CERAMICS_PRODUCTS.filter((p) => {
            const key = `${p.code.trim().toLowerCase()}__${(p.grade || 'A').trim().toUpperCase()}`;
            return !existingIds.has(p.id) && !existingKeys.has(key);
          });

          for (let i = 0; i < missingDbl.length; i += 400) {
            const batch = writeBatch(db);
            const chunk = missingDbl.slice(i, i + 400);
            for (const p of chunk) {
              batch.set(doc(db, 'products', String(p.id)), sanitizeForFirestore(p));
            }
            await batch.commit();
          }

          const existingCats = metaSnap.exists() && Array.isArray(metaSnap.data()?.categories)
            ? metaSnap.data()!.categories as string[]
            : StorageService.getCategories();
          const existingVendors = metaSnap.exists() && Array.isArray(metaSnap.data()?.vendors)
            ? metaSnap.data()!.vendors as string[]
            : StorageService.getVendors();
          const mergedCats = Array.from(new Set([...existingCats, ...CATALOG_CATEGORIES])).sort();
          const mergedVendors = Array.from(new Set([...existingVendors, DBL_VENDOR_NAME]));
          StorageService.saveCategories(mergedCats);
          StorageService.saveVendors(mergedVendors);

          await setDoc(
            doc(db, 'metadata', 'lists'),
            sanitizeForFirestore({
              ...(metaSnap.exists() ? metaSnap.data() : {}),
              categories: mergedCats,
              vendors: mergedVendors,
              bootstrapped: true,
            })
          );
          await setDoc(
            doc(db, 'metadata', 'catalog_seed'),
            sanitizeForFirestore({
              bootstrapped: true,
              updatedAt: 'catalog-dbl-v2',
            })
          );
        }
      }
    } catch (err) {
      console.warn('Bootstrap skipped or failed:', err);
    }
  }
}
