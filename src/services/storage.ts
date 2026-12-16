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
import { getTodayLocalDateStr } from '../utils/numberWords';
import { DEFAULT_SMS_TEMPLATES } from '../utils/smsUtils';
import { CATALOG_CATEGORIES, CATALOG_PRODUCTS } from '../data/catalogProducts';
import { DBL_CERAMICS_PRODUCTS } from '../data/dblCeramicsProducts';

// Isolated storage keys for ইমন টাইলস এন্ড স্যানিটারি so existing online/local data is never touched or collided with
const STORAGE_KEYS = {
  PRODUCTS: 'tiles_billing_products_emon_tiles_v1',
  CUSTOMERS: 'tiles_billing_customers_emon_tiles_v1',
  INVOICES: 'tiles_billing_invoices_emon_tiles_v1',
  PAYMENTS: 'tiles_billing_payments_emon_tiles_v1',
  TXNS: 'tiles_billing_txns_emon_tiles_v1',
  SHOP: 'tiles_billing_shop_emon_tiles_v1',
  DEALERS: 'tiles_billing_dealers_emon_tiles_v1',
  USERS: 'tiles_billing_users_emon_tiles_v1',
  CURRENT_USER: 'tiles_billing_current_user_emon_tiles_v1',
  STOCK_INS: 'tiles_billing_stock_ins_emon_tiles_v1',
  DELIVERIES: 'tiles_billing_deliveries_emon_tiles_v1',
  AUTH_SESSION: 'tiles_billing_auth_session_emon_tiles_v1',
  STAFF_PERMS: 'tiles_billing_staff_perms_emon_tiles_v1',
  CATEGORIES: 'tiles_billing_categories_emon_tiles_v1',
  VENDORS: 'tiles_billing_vendors_emon_tiles_v1',
  PAYMENT_METHODS: 'tiles_billing_payment_methods_emon_tiles_v1',
  NOTICE: 'tiles_billing_notice_emon_tiles_v1',
  CONTACTS: 'tiles_billing_contacts_emon_tiles_v1',
  SMS_LOGS: 'tiles_billing_sms_logs_emon_tiles_v1',
  SMS_SETTINGS: 'tiles_billing_sms_settings_emon_tiles_v1',
  DBL_SEED_DONE: 'tiles_billing_dbl_seed_emon_tiles_v1',
};

export const defaultPaymentMethods: string[] = ['Cash', 'Bank', 'Bkash'];

export const defaultSmsSettings: SmsGatewaySettings = {
  smsEnabled: true,
  activeProvider: 'sandbox',
  senderId: 'EMONTILES',
  costPerSms: 0.35,
  duplicateWindowMinutes: 5,
  requireConsent: false,
  appendOptOutText: false,
  templates: DEFAULT_SMS_TEMPLATES,
};

export const defaultContactsInfo: ContactsInfo = {
  companyName: 'Os Technology',
  phones: '01732-970999/01682539640(whatsapp)',
  serviceMessage:
    'আপনার সার্ভিসের মেয়াদ ১০-১০-২০২৭ তারিখ পর্যন্ত ,দয়া করে শেষ হয়ার পূর্বেই আপনার সার্ভার ফি পরিশোধ করুণ',
};

export const defaultCategories: string[] = Array.from(
  new Set([
    'Wall Tiles',
    'Floor Tiles',
    'Glazed Rustic Wall',
    'Floor Polished 16x16',
    'Porcelain Nano Floor 24x24',
    'Sanitary Brass Fittings',
    'Ceramic Sanitary Ware',
    'Decor & Border',
    'Homogeneous Tiles',
    'Bathroom Tiles',
    'Kitchen Tiles',
    'Stair Tiles',
    ...CATALOG_CATEGORIES,
  ])
);

export const defaultVendors: string[] = [
  'আকিজ সিরামিকস (Akij Ceramics)',
  'মীর সিরামিকস (Mir Ceramics)',
  'ডিবিএল সিরামিকস (DBL Ceramics)',
  'আরএকে সিরামিকস (RAK Ceramics)',
  'স্টার সিরামিকস (Star Ceramics)',
  'গ্রেটওয়াল সিরামিকস (Greatwall)',
  'ফু-ওয়াং সিরামিকস (Fu-Wang)',
  'বিসিএল সিরামিকস (BCL Ceramics)',
];

export const defaultStaffPermissions: StaffPermissions = {
  canCreateInvoice: true,
  canEditInvoice: true,
  canDeleteInvoice: false,
  canChangeDeal: true,
  canAccessStock: true,
  canDispatchDelivery: true,
  canStockIn: true,
  canDeletePendingChallan: false,
  canDeleteDeliveryChallan: false,
  canManageCustomers: true,
  canDeleteCustomers: false,
  canManageProducts: false,
  canRecordPayment: true,
  canManageExpenses: true,
  canViewReports: true,
  canAccessSettings: true,
  canBackupData: false,
  canSendSms: true,
  canManageSmsSettings: false,
};

export const defaultShopConfig: ShopConfig = {
  name: 'ইমন টাইলস এন্ড স্যানিটারি',
  address: 'দোকানের ঠিকানা (Shop Settings থেকে আপডেট করুন)',
  phones: '01700-000000',
  web: '',
  note: 'চায়না, ভেজা, সিমেন্ট লাগানো টাইলস ফেরত যোগ্য নয়।\nঅবশ্যই ২ মাসের ভিতর টাইলস ফেরত দিতে হবে।',
  preparedBy: 'Admin',
  startInvoiceNo: '260001',
  footerText: 'Software developed by ORS IT- 01732970999',
  logoUrl: '',
};

export const initialUsers: AppUser[] = [
  {
    id: 'usr_admin',
    username: 'admin',
    name: 'প্রধান এডমিন (Super Admin)',
    role: 'admin',
    password: 'admin123',
    phone: '01700-000001',
    createdAt: '2026-01-01 09:00:00',
  },
  {
    id: 'usr_sales',
    username: 'sales',
    name: 'সেলস ম্যানেজার (Sales Staff)',
    role: 'staff',
    password: 'sales123',
    phone: '01700-000002',
    createdAt: '2026-01-01 09:00:00',
  },
];

export const initialDealers: DealerDeal[] = [
  { id: 1, name: 'ডিলার - কামাল ব্রিকস', phone: '01711223344', address: 'বনশ্রী, ঢাকা', note: 'নিয়মিত পাইকারি ডিলার' },
  { id: 2, name: 'কন্ট্রাক্টর আরিফ বিল্ডার্স', phone: '01819556677', address: 'আফতাবনগর, ঢাকা', note: 'নির্মাণ ঠিকাদার' },
  { id: 3, name: 'মেসার্স আনোয়ার ট্রেডার্স', phone: '01912889900', address: 'টঙ্গী, গাজীপুর', note: 'সাব-ডিলার' },
  { id: 4, name: 'আল-আমিন স্যানিটারি মার্ট', phone: '01677889900', address: 'মিরপুর ১০, ঢাকা', note: 'স্যানিটারি পাইকারি' },
];

export const initialProducts: Product[] = CATALOG_PRODUCTS;

export const initialCustomers: Customer[] = [
  {
    id: 4000001,
    name: 'আলহাজ্ব মোঃ কামাল হোসেন',
    address: 'হাউজ ২১, বনশ্রী ডি-ব্লক, ঢাকা',
    phone: '01711223344',
    deal: 'ডিলার - কামাল ব্রিকস',
    openDue: 15000,
  },
  {
    id: 4000002,
    name: 'ইঞ্জিনিয়ার আরিফুল ইসলাম',
    address: 'প্লট ৮, আফতাবনগর, ঢাকা',
    phone: '01819556677',
    deal: 'কন্ট্রাক্টর আরিফ বিল্ডার্স',
    openDue: 0,
  },
  {
    id: 4000003,
    name: 'মেসার্স আনোয়ার এন্টারপ্রাইজ',
    address: 'স্টেশন রোড, টঙ্গী, গাজীপুর',
    phone: '01912889900',
    deal: 'মেসার্স আনোয়ার ট্রেডার্স',
    openDue: 28500,
  },
];

const todayStr = getTodayLocalDateStr();

export const initialPayments: Payment[] = [
  {
    id: 1,
    date: `${todayStr} 10:30:00`,
    custId: 4000001,
    custName: 'আলহাজ্ব মোঃ কামাল হোসেন',
    amount: 10000,
    remark: 'পূর্বের বাকি জমা',
    method: 'Bkash',
  },
];

export const initialInvoices: Invoice[] = [
  {
    no: 240001,
    date: `${todayStr} 11:15:00`,
    custId: 4000002,
    custName: 'ইঞ্জিনিয়ার আরিফুল ইসলাম',
    address: 'প্লট ৮, আফতাবনগর, ঢাকা',
    phone: '01819556677',
    deal: 'কন্ট্রাক্টর আরিফ বিল্ডার্স',
    comment: 'নিচতলার ফ্লোর ও বাথরুমের মালামাল',
    labor: 4.8,
    discount: 500,
    prevDue: 0,
    cash: 10000,
    bank: 5000,
    bkash: 0,
    deliveryStatus: 'partial',
    items: [
      {
        productId: 3010001,
        name: 'PC-51_A_STC-Glazed Rustic Wall',
        dim: '8.00 X 12.00',
        box: 5,
        piece: 0,
        sft: 83.33,
        unit: 52,
        total: 4333.16,
        isTile: true,
      },
      {
        productId: 3010003,
        name: 'FL-6060_PORC-Porcelain Nano Floor 24x24',
        dim: '24.00 X 24.00',
        box: 10,
        piece: 0,
        sft: 155,
        unit: 135,
        total: 20925,
        isTile: true,
      },
      {
        productId: 3010004,
        name: 'SAN-BASIN_MIXER-Sanitary Brass Fittings',
        dim: '0.00 X 0.00',
        box: 0,
        piece: 2,
        sft: 0,
        unit: 1650,
        total: 3300,
        isTile: false,
      },
    ],
  },
];

export const initialStockIns: StockInRecord[] = [
  {
    id: 101,
    vendorName: 'মীর সিরামিকস লিমিটেড (Mir Ceramics Ltd.)',
    vendorChallanNo: 'MIR-CH-8842',
    referenceNo: 'PO-2026-001',
    date: `${todayStr} 09:30:00`,
    note: 'মেইন ওয়্যারহাউজ রামপুরা গোডাউনে রিসিভড',
    totalAmount: 185000,
    receivedBy: 'মোঃ রফিকুল ইসলাম',
    items: [
      {
        productId: 3010001,
        name: 'PC-51_A_STC-Glazed Rustic Wall',
        dim: '8.00 X 12.00',
        box: 100,
        piece: 0,
        sft: 1666.67,
        rate: 45,
        total: 75000,
        isTile: true,
      },
      {
        productId: 3010003,
        name: 'FL-6060_PORC-Porcelain Nano Floor 24x24',
        dim: '24.00 X 24.00',
        box: 50,
        piece: 0,
        sft: 775,
        rate: 110,
        total: 85250,
        isTile: true,
      },
    ],
  },
];

export const initialDeliveries: DeliveryChallan[] = [
  {
    id: 1,
    challanNo: 'CH-240001-1',
    invoiceNo: 240001,
    custId: 4000002,
    custName: 'ইঞ্জিনিয়ার আরিফুল ইসলাম',
    address: 'প্লট ৮, আফতাবনগর, ঢাকা',
    phone: '01819556677',
    deal: 'কন্ট্রাক্টর আরিফ বিল্ডার্স',
    date: `${todayStr} 14:00:00`,
    vehicleNo: 'ঢাকা মেট্রো-ন ১১-২২৩৩',
    driverName: 'মোঃ বাবুল হোসেন',
    driverPhone: '01722-334455',
    note: 'প্রথম ট্রিপ ডেলিভারি',
    dispatchedBy: 'মোঃ রফিকুল ইসলাম',
    items: [
      {
        productId: 3010001,
        name: 'PC-51_A_STC-Glazed Rustic Wall',
        dim: '8.00 X 12.00',
        box: 5,
        piece: 0,
        sft: 83.33,
        isTile: true,
      },
    ],
  },
];

export const initialTxns: Txn[] = [
  {
    id: 1,
    date: todayStr,
    isIncome: true,
    head: 'পুরাতন কার্টন ও প্যাকিং সেল',
    amount: 1200,
  },
  {
    id: 2,
    date: todayStr,
    isIncome: false,
    head: 'দোকানের চা-নাস্তা ও ডেলিভারি লেবার খরচ',
    amount: 850,
  },
];

export class StorageService {
  static notifyUpdate() {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('app-storage-updated'));
    }
  }

  static getShop(): ShopConfig {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SHOP);
      if (!data) return defaultShopConfig;
      const parsed = JSON.parse(data);
      return { ...defaultShopConfig, ...parsed };
    } catch {
      return defaultShopConfig;
    }
  }

  static saveShop(shop: ShopConfig) {
    localStorage.setItem(STORAGE_KEYS.SHOP, JSON.stringify(shop));
  }

  static getProducts(): Product[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
      if (!data) return initialProducts;
      const parsed: Product[] = JSON.parse(data);
      if (localStorage.getItem(STORAGE_KEYS.DBL_SEED_DONE) !== '1') {
        const existingKeys = new Set(
          parsed.map((p) => `${(p.code || '').trim().toLowerCase()}__${(p.grade || 'A').trim().toUpperCase()}`)
        );
        const existingIds = new Set(parsed.map((p) => p.id));
        const toAdd = DBL_CERAMICS_PRODUCTS.filter((p) => {
          const key = `${p.code.trim().toLowerCase()}__${(p.grade || 'A').trim().toUpperCase()}`;
          return !existingIds.has(p.id) && !existingKeys.has(key);
        });
        const merged = toAdd.length > 0 ? [...parsed, ...toAdd] : parsed;
        if (toAdd.length > 0) {
          localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(merged));
        }
        localStorage.setItem(STORAGE_KEYS.DBL_SEED_DONE, '1');
        return merged;
      }
      return parsed;
    } catch {
      return initialProducts;
    }
  }

  static saveProducts(products: Product[]) {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
  }

  static getCustomers(): Customer[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CUSTOMERS);
      const list: Customer[] = data ? JSON.parse(data) : initialCustomers;
      return [...list].sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
    } catch {
      return [...initialCustomers].sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
    }
  }

  static saveCustomers(customers: Customer[]) {
    const sorted = [...customers].sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(sorted));
  }

  static getInvoices(): Invoice[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.INVOICES);
      return data ? JSON.parse(data) : initialInvoices;
    } catch {
      return initialInvoices;
    }
  }

  static saveInvoices(invoices: Invoice[]) {
    localStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(invoices));
  }

  static getPayments(): Payment[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PAYMENTS);
      return data ? JSON.parse(data) : initialPayments;
    } catch {
      return initialPayments;
    }
  }

  static savePayments(payments: Payment[]) {
    localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments));
  }

  static getTxns(): Txn[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.TXNS);
      return data ? JSON.parse(data) : initialTxns;
    } catch {
      return initialTxns;
    }
  }

  static saveTxns(txns: Txn[]) {
    localStorage.setItem(STORAGE_KEYS.TXNS, JSON.stringify(txns));
  }

  static getDealers(): DealerDeal[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DEALERS);
      return data ? JSON.parse(data) : initialDealers;
    } catch {
      return initialDealers;
    }
  }

  static saveDealers(dealers: DealerDeal[]) {
    localStorage.setItem(STORAGE_KEYS.DEALERS, JSON.stringify(dealers));
  }

  static addOrGetDealer(dealName: string): DealerDeal | null {
    const trimmed = dealName.trim();
    if (!trimmed) return null;
    const dealers = this.getDealers();
    const existing = dealers.find((d) => d.name.toLowerCase() === trimmed.toLowerCase());
    if (existing) return existing;

    const nextId = dealers.length === 0 ? 1 : Math.max(...dealers.map((d) => d.id)) + 1;
    const newDealer: DealerDeal = {
      id: nextId,
      name: trimmed,
    };
    const updated = [...dealers, newDealer];
    this.saveDealers(updated);
    return newDealer;
  }

  static updateInvoiceDeal(invoiceNo: number, newDealName: string): boolean {
    const invoices = this.getInvoices();
    const idx = invoices.findIndex((inv) => inv.no === invoiceNo);
    if (idx === -1) return false;

    invoices[idx].deal = newDealName.trim();
    this.saveInvoices(invoices);
    if (newDealName.trim()) {
      this.addOrGetDealer(newDealName.trim());
    }
    return true;
  }

  static getUsers(): AppUser[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.USERS);
      return data ? JSON.parse(data) : initialUsers;
    } catch {
      return initialUsers;
    }
  }

  static saveUsers(users: AppUser[]) {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }

  static verifyAdminPassword(inputPass: string): boolean {
    try {
      const users = this.getUsers();
      const admin = users.find((u) => u.role === 'admin');
      const correctPass = admin?.password || 'admin123';
      return inputPass.trim() === correctPass.trim();
    } catch {
      return inputPass.trim() === 'admin123';
    }
  }

  static getCurrentUser(): AppUser {
    try {
      const data = sessionStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      return data ? JSON.parse(data) : initialUsers[0];
    } catch {
      return initialUsers[0];
    }
  }

  static setCurrentUser(user: AppUser) {
    sessionStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
  }

  static isUserLoggedIn(): boolean {
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
      return sessionStorage.getItem(STORAGE_KEYS.AUTH_SESSION) === 'true';
    } catch {
      return false;
    }
  }

  static setAuthSession(isLoggedIn: boolean) {
    localStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
    if (isLoggedIn) {
      sessionStorage.setItem(STORAGE_KEYS.AUTH_SESSION, 'true');
    } else {
      sessionStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
      sessionStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
  }

  static getStaffPermissions(): StaffPermissions {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.STAFF_PERMS);
      return data ? { ...defaultStaffPermissions, ...JSON.parse(data) } : defaultStaffPermissions;
    } catch {
      return defaultStaffPermissions;
    }
  }

  static saveStaffPermissions(perms: StaffPermissions) {
    localStorage.setItem(STORAGE_KEYS.STAFF_PERMS, JSON.stringify(perms));
  }

  static getNotice(): NoticeBanner {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.NOTICE);
      if (data) {
        const parsed = JSON.parse(data);
        return {
          enabled: Boolean(parsed.enabled),
          message: String(parsed.message || ''),
          updatedAt: parsed.updatedAt || '',
          updatedBy: parsed.updatedBy || '',
        };
      }
    } catch {
      // ignore
    }
    return { enabled: false, message: '' };
  }

  static saveNotice(notice: NoticeBanner) {
    localStorage.setItem(STORAGE_KEYS.NOTICE, JSON.stringify(notice));
  }

  static getContactsInfo(): ContactsInfo {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CONTACTS);
      if (data) {
        const parsed = JSON.parse(data);
        return {
          companyName: parsed.companyName || defaultContactsInfo.companyName,
          phones: parsed.phones || defaultContactsInfo.phones,
          serviceMessage:
            parsed.serviceMessage !== undefined
              ? String(parsed.serviceMessage)
              : defaultContactsInfo.serviceMessage,
          updatedAt: parsed.updatedAt || '',
          updatedBy: parsed.updatedBy || '',
        };
      }
    } catch {
      // ignore
    }
    return { ...defaultContactsInfo };
  }

  static saveContactsInfo(contacts: ContactsInfo) {
    localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(contacts));
  }

  static getSmsSettings(): SmsGatewaySettings {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SMS_SETTINGS);
      if (data) {
        const parsed = JSON.parse(data);
        return {
          ...defaultSmsSettings,
          ...parsed,
          templates:
            Array.isArray(parsed.templates) && parsed.templates.length > 0
              ? parsed.templates
              : defaultSmsSettings.templates,
        };
      }
    } catch {
      // ignore
    }
    return { ...defaultSmsSettings };
  }

  static saveSmsSettings(settings: SmsGatewaySettings) {
    localStorage.setItem(STORAGE_KEYS.SMS_SETTINGS, JSON.stringify(settings));
  }

  static getSmsLogs(): SmsLog[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SMS_LOGS);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static saveSmsLogs(logs: SmsLog[]) {
    localStorage.setItem(STORAGE_KEYS.SMS_LOGS, JSON.stringify(logs));
  }

  static getCategories(): string[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const fromProds = this.getProducts()
        .map((p) => p.category)
        .filter((c) => c && c.trim().length > 0);
      const combined = Array.from(new Set([...defaultCategories, ...fromProds])).sort();
      this.saveCategories(combined);
      return combined;
    } catch {
      return defaultCategories;
    }
  }

  static saveCategories(categories: string[]) {
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
  }

  static addCategory(categoryName: string): string[] {
    const trimmed = categoryName.trim();
    if (!trimmed) return this.getCategories();
    const current = this.getCategories();
    if (!current.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      const updated = [...current, trimmed].sort();
      this.saveCategories(updated);
      return updated;
    }
    return current;
  }

  static renameCategory(
    oldName: string,
    newName: string
  ): { updatedCategories: string[]; affectedCount: number; affectedProducts: Product[] } {
    const oldTrimmed = oldName.trim();
    const newTrimmed = newName.trim();
    if (!oldTrimmed || !newTrimmed) {
      return { updatedCategories: this.getCategories(), affectedCount: 0, affectedProducts: [] };
    }

    const current = this.getCategories();
    const updatedCategories = current
      .map((c) => (c.toLowerCase() === oldTrimmed.toLowerCase() ? newTrimmed : c))
      .sort();
    this.saveCategories(updatedCategories);

    const products = this.getProducts();
    const affectedProducts: Product[] = [];
    products.forEach((p) => {
      if (p.category && p.category.toLowerCase() === oldTrimmed.toLowerCase()) {
        p.category = newTrimmed;
        if (p.code) {
          p.name = `${p.code}-${newTrimmed}`;
        }
        affectedProducts.push(p);
      }
    });
    if (affectedProducts.length > 0) {
      this.saveProducts(products);
    }

    return { updatedCategories, affectedCount: affectedProducts.length, affectedProducts };
  }

  static deleteCategory(categoryName: string): string[] {
    const trimmed = categoryName.trim();
    const current = this.getCategories();
    const updated = current.filter((c) => c.toLowerCase() !== trimmed.toLowerCase());
    this.saveCategories(updated);
    return updated;
  }

  static getVendors(): string[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.VENDORS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const fromProds = this.getProducts()
        .map((p) => p.vendor)
        .filter((v): v is string => !!v && v.trim().length > 0);
      const combined = Array.from(new Set([...defaultVendors, ...fromProds])).sort();
      this.saveVendors(combined);
      return combined;
    } catch {
      return defaultVendors;
    }
  }

  static saveVendors(vendors: string[]) {
    localStorage.setItem(STORAGE_KEYS.VENDORS, JSON.stringify(vendors));
  }

  static addVendor(vendorName: string): string[] {
    const trimmed = vendorName.trim();
    if (!trimmed) return this.getVendors();
    const current = this.getVendors();
    if (!current.some((v) => v.toLowerCase() === trimmed.toLowerCase())) {
      const updated = [...current, trimmed].sort();
      this.saveVendors(updated);
      return updated;
    }
    return current;
  }

  static renameVendor(
    oldName: string,
    newName: string
  ): { updatedVendors: string[]; affectedCount: number; affectedProducts: Product[] } {
    const oldTrimmed = oldName.trim();
    const newTrimmed = newName.trim();
    if (!oldTrimmed || !newTrimmed) {
      return { updatedVendors: this.getVendors(), affectedCount: 0, affectedProducts: [] };
    }

    const current = this.getVendors();
    const updatedVendors = current
      .map((v) => (v.toLowerCase() === oldTrimmed.toLowerCase() ? newTrimmed : v))
      .sort();
    this.saveVendors(updatedVendors);

    const products = this.getProducts();
    const affectedProducts: Product[] = [];
    products.forEach((p) => {
      if (p.vendor && p.vendor.toLowerCase() === oldTrimmed.toLowerCase()) {
        p.vendor = newTrimmed;
        affectedProducts.push(p);
      }
    });
    if (affectedProducts.length > 0) {
      this.saveProducts(products);
    }

    return { updatedVendors, affectedCount: affectedProducts.length, affectedProducts };
  }

  static deleteVendor(vendorName: string): string[] {
    const trimmed = vendorName.trim();
    const current = this.getVendors();
    const updated = current.filter((v) => v.toLowerCase() !== trimmed.toLowerCase());
    this.saveVendors(updated);
    return updated;
  }

  private static normalizePaymentMethods(methods: string[]): string[] {
    const result: string[] = [...defaultPaymentMethods];
    const seen = new Set(result.map((m) => m.toLowerCase()));
    for (const raw of methods) {
      const trimmed = String(raw || '').trim();
      if (!trimmed) continue;
      if (!seen.has(trimmed.toLowerCase())) {
        seen.add(trimmed.toLowerCase());
        result.push(trimmed);
      }
    }
    return result;
  }

  static getPaymentMethods(): string[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PAYMENT_METHODS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          return this.normalizePaymentMethods(parsed);
        }
      }
      return [...defaultPaymentMethods];
    } catch {
      return [...defaultPaymentMethods];
    }
  }

  static savePaymentMethods(methods: string[]) {
    const normalized = this.normalizePaymentMethods(methods);
    localStorage.setItem(STORAGE_KEYS.PAYMENT_METHODS, JSON.stringify(normalized));
  }

  static addPaymentMethod(methodName: string): { updated: string[]; added: boolean; matchedName: string } {
    const trimmed = methodName.trim();
    const current = this.getPaymentMethods();
    if (!trimmed) return { updated: current, added: false, matchedName: '' };
    const existing = current.find((m) => m.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      return { updated: current, added: false, matchedName: existing };
    }
    const updated = [...current, trimmed];
    this.savePaymentMethods(updated);
    return { updated, added: true, matchedName: trimmed };
  }

  static deletePaymentMethod(methodName: string): string[] {
    const trimmed = methodName.trim();
    const isCore = defaultPaymentMethods.some((m) => m.toLowerCase() === trimmed.toLowerCase());
    if (isCore) return this.getPaymentMethods();
    const updated = this.getPaymentMethods().filter((m) => m.toLowerCase() !== trimmed.toLowerCase());
    this.savePaymentMethods(updated);
    return updated;
  }

  static getStockInRecords(): StockInRecord[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.STOCK_INS);
      return data ? JSON.parse(data) : initialStockIns;
    } catch {
      return initialStockIns;
    }
  }

  static saveStockInRecords(records: StockInRecord[]) {
    localStorage.setItem(STORAGE_KEYS.STOCK_INS, JSON.stringify(records));
  }

  static addStockInRecord(record: StockInRecord) {
    const records = this.getStockInRecords();
    const updated = [record, ...records];
    this.saveStockInRecords(updated);

    const products = this.getProducts();
    record.items.forEach((it) => {
      const pIdx = products.findIndex((p) => p.id === it.productId);
      if (pIdx !== -1) {
        const prod = products[pIdx];
        if (prod.isTile && (prod.qtyPack || 0) > 0) {
          const qp = prod.qtyPack;
          const sp = prod.sftPack || 0;
          const curPcs = Math.max(0, (prod.stockBox || 0) * qp + (prod.stockPiece || 0));
          const addPcs = Math.max(0, (it.box || 0) * qp + (it.piece || 0));
          const newPcs = curPcs + addPcs;
          prod.stockBox = Math.floor(newPcs / qp);
          prod.stockPiece = Math.round((newPcs - prod.stockBox * qp) * 100) / 100;
          prod.stockSft =
            sp > 0
              ? Math.round(newPcs * (sp / qp) * 100) / 100
              : Math.round(((prod.stockSft || 0) + (it.sft || 0)) * 100) / 100;
        } else {
          prod.stockBox = Math.round(((prod.stockBox || 0) + (it.box || 0)) * 100) / 100;
          prod.stockPiece = Math.round(((prod.stockPiece || 0) + (it.piece || 0)) * 100) / 100;
          prod.stockSft = Math.round(((prod.stockSft || 0) + (it.sft || 0)) * 100) / 100;
        }
      }
    });
    this.saveProducts(products);
  }

  static getAvailableProductStock(prod?: Product) {
    if (!prod) {
      return {
        stockBox: 0,
        stockPiece: 0,
        stockSft: 0,
        totalPieces: 0,
        hasStock: false,
      };
    }
    const sBox = Math.max(0, prod.stockBox || 0);
    const sPiece = Math.max(0, prod.stockPiece || 0);
    const sSft = Math.max(0, prod.stockSft || 0);
    if (prod.isTile && (prod.qtyPack || 0) > 0) {
      const totalPieces = Math.max(0, sBox * prod.qtyPack + sPiece);
      return {
        stockBox: Math.floor(totalPieces / prod.qtyPack),
        stockPiece: Math.round((totalPieces - Math.floor(totalPieces / prod.qtyPack) * prod.qtyPack) * 100) / 100,
        stockSft: sSft,
        totalPieces,
        hasStock: totalPieces > 0,
      };
    }
    const nonTileTotal = sBox > 0 && sPiece === 0 ? sBox : sPiece;
    return {
      stockBox: sBox,
      stockPiece: sPiece,
      stockSft: sSft,
      totalPieces: nonTileTotal,
      hasStock: sBox > 0 || sPiece > 0,
    };
  }

  static computeDispatchableForRemaining(
    prod: Product | undefined,
    remBox: number,
    remPiece: number,
    remSft: number
  ) {
    if (!prod) {
      return {
        dispatchBox: 0,
        dispatchPiece: 0,
        dispatchSft: 0,
        hasAnyStock: false,
        isPartialByStock: remBox > 0 || remPiece > 0,
      };
    }
    if (prod.isTile && (prod.qtyPack || 0) > 0) {
      const qp = prod.qtyPack;
      const sp = prod.sftPack || 0;
      const availPcs = Math.max(0, (prod.stockBox || 0) * qp + (prod.stockPiece || 0));
      const reqPcs = Math.max(0, remBox * qp + remPiece);
      const dispPcs = Math.min(availPcs, reqPcs);
      if (dispPcs <= 0) {
        return {
          dispatchBox: 0,
          dispatchPiece: 0,
          dispatchSft: 0,
          hasAnyStock: false,
          isPartialByStock: reqPcs > 0,
        };
      }
      const dBox = Math.floor(dispPcs / qp);
      const dPiece = Math.round((dispPcs - dBox * qp) * 100) / 100;
      const dSft =
        sp > 0
          ? Math.round(dispPcs * (sp / qp) * 100) / 100
          : Math.min(Math.max(0, prod.stockSft || 0), remSft);
      return {
        dispatchBox: dBox,
        dispatchPiece: dPiece,
        dispatchSft: dSft,
        hasAnyStock: true,
        isPartialByStock: dispPcs < reqPcs,
      };
    }
    const availBox = Math.max(0, prod.stockBox || 0);
    const availPiece = Math.max(0, prod.stockPiece || 0);
    const dBox = Math.min(Math.max(0, remBox), availBox);
    const dPiece = Math.min(Math.max(0, remPiece), availPiece);
    const hasAny = dBox > 0 || dPiece > 0;
    return {
      dispatchBox: dBox,
      dispatchPiece: dPiece,
      dispatchSft: 0,
      hasAnyStock: hasAny,
      isPartialByStock: dBox < remBox || dPiece < remPiece,
    };
  }

  static getDeliveryChallans(): DeliveryChallan[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DELIVERIES);
      return data ? JSON.parse(data) : initialDeliveries;
    } catch {
      return initialDeliveries;
    }
  }

  static saveDeliveryChallans(challans: DeliveryChallan[]) {
    localStorage.setItem(STORAGE_KEYS.DELIVERIES, JSON.stringify(challans));
  }

  static addDeliveryChallan(challan: DeliveryChallan) {
    const challans = this.getDeliveryChallans();
    const updated = [challan, ...challans];
    this.saveDeliveryChallans(updated);

    const products = this.getProducts();
    challan.items.forEach((it) => {
      const pIdx = products.findIndex((p) => p.id === it.productId);
      if (pIdx !== -1) {
        const prod = products[pIdx];
        if (prod.isTile && (prod.qtyPack || 0) > 0) {
          const qp = prod.qtyPack;
          const sp = prod.sftPack || 0;
          const curPcs = Math.max(0, (prod.stockBox || 0) * qp + (prod.stockPiece || 0));
          const dedPcs = Math.max(0, (it.box || 0) * qp + (it.piece || 0));
          const newPcs = Math.max(0, curPcs - dedPcs);
          prod.stockBox = Math.floor(newPcs / qp);
          prod.stockPiece = Math.round((newPcs - prod.stockBox * qp) * 100) / 100;
          prod.stockSft =
            sp > 0
              ? Math.round(newPcs * (sp / qp) * 100) / 100
              : Math.max(0, Math.round(((prod.stockSft || 0) - (it.sft || 0)) * 100) / 100);
        } else {
          prod.stockBox = Math.max(0, Math.round(((prod.stockBox || 0) - (it.box || 0)) * 100) / 100);
          prod.stockPiece = Math.max(0, Math.round(((prod.stockPiece || 0) - (it.piece || 0)) * 100) / 100);
          prod.stockSft = Math.max(0, Math.round(((prod.stockSft || 0) - (it.sft || 0)) * 100) / 100);
        }
      }
    });
    this.saveProducts(products);

    if (challan.invoiceNo > 0) {
      const invoices = this.getInvoices();
      const invIdx = invoices.findIndex((i) => i.no === challan.invoiceNo);
      if (invIdx !== -1) {
        const statusObj = this.getInvoiceDeliveryStatus(challan.invoiceNo, invoices[invIdx], updated);
        invoices[invIdx].deliveryStatus = statusObj.status;
        this.saveInvoices(invoices);
      }
    }
  }

  static deleteDeliveryChallan(challanId: number): {
    deletedChallan?: DeliveryChallan;
    updatedInvoice?: Invoice;
    updatedProducts: Product[];
  } {
    const challans = this.getDeliveryChallans();
    const target = challans.find((ch) => ch.id === challanId);
    if (!target) {
      return { updatedProducts: [] };
    }

    const remaining = challans.filter((ch) => ch.id !== challanId);
    this.saveDeliveryChallans(remaining);

    const products = this.getProducts();
    const updatedProducts: Product[] = [];
    target.items.forEach((it) => {
      const pIdx = products.findIndex((p) => p.id === it.productId);
      if (pIdx !== -1) {
        const prod = products[pIdx];
        if (prod.isTile && (prod.qtyPack || 0) > 0) {
          const qp = prod.qtyPack;
          const sp = prod.sftPack || 0;
          const curPcs = Math.max(0, (prod.stockBox || 0) * qp + (prod.stockPiece || 0));
          const addPcs = Math.max(0, (it.box || 0) * qp + (it.piece || 0));
          const newPcs = curPcs + addPcs;
          prod.stockBox = Math.floor(newPcs / qp);
          prod.stockPiece = Math.round((newPcs - prod.stockBox * qp) * 100) / 100;
          prod.stockSft =
            sp > 0
              ? Math.round(newPcs * (sp / qp) * 100) / 100
              : Math.round(((prod.stockSft || 0) + (it.sft || 0)) * 100) / 100;
        } else {
          prod.stockBox = Math.round(((prod.stockBox || 0) + (it.box || 0)) * 100) / 100;
          prod.stockPiece = Math.round(((prod.stockPiece || 0) + (it.piece || 0)) * 100) / 100;
          prod.stockSft = Math.round(((prod.stockSft || 0) + (it.sft || 0)) * 100) / 100;
        }
        updatedProducts.push(prod);
      }
    });
    if (updatedProducts.length > 0) {
      this.saveProducts(products);
    }

    let updatedInvoice: Invoice | undefined;
    if (target.invoiceNo > 0) {
      const invoices = this.getInvoices();
      const invIdx = invoices.findIndex((i) => i.no === target.invoiceNo);
      if (invIdx !== -1) {
        const statusObj = this.getInvoiceDeliveryStatus(target.invoiceNo, invoices[invIdx], remaining);
        invoices[invIdx].deliveryStatus = statusObj.status;
        updatedInvoice = invoices[invIdx];
        this.saveInvoices(invoices);
      }
    }

    return {
      deletedChallan: target,
      updatedInvoice,
      updatedProducts,
    };
  }

  static getInvoiceDeliveryStatus(
    invoiceNo: number,
    invParam?: Invoice,
    challansParam?: DeliveryChallan[]
  ) {
    const inv = invParam || this.getInvoices().find((i) => i.no === invoiceNo);
    if (!inv) {
      return {
        status: 'pending' as const,
        orderedTotalBox: 0,
        deliveredTotalBox: 0,
        remainingTotalBox: 0,
        orderedTotalPiece: 0,
        deliveredTotalPiece: 0,
        remainingTotalPiece: 0,
        isFullyDelivered: false,
        itemStatuses: [],
        dispatchesCount: 0,
      };
    }

    const challans = (challansParam || this.getDeliveryChallans()).filter(
      (ch) => ch.invoiceNo === invoiceNo
    );

    let orderedTotalBox = 0;
    let deliveredTotalBox = 0;
    let orderedTotalPiece = 0;
    let deliveredTotalPiece = 0;

    const itemStatuses = inv.items.map((it) => {
      const orderedBox = it.box || 0;
      const orderedPiece = it.piece || 0;
      const orderedSft = it.sft || 0;

      let deliveredBox = 0;
      let deliveredPiece = 0;
      let deliveredSft = 0;

      challans.forEach((ch) => {
        ch.items.forEach((chIt) => {
          if (chIt.productId === it.productId) {
            deliveredBox += chIt.box || 0;
            deliveredPiece += chIt.piece || 0;
            deliveredSft += chIt.sft || 0;
          }
        });
      });

      const remainingBox = Math.max(0, orderedBox - deliveredBox);
      const remainingPiece = Math.max(0, orderedPiece - deliveredPiece);
      const remainingSft = Math.max(0, orderedSft - deliveredSft);

      orderedTotalBox += orderedBox;
      deliveredTotalBox += deliveredBox;
      orderedTotalPiece += orderedPiece;
      deliveredTotalPiece += deliveredPiece;

      return {
        productId: it.productId,
        name: it.name,
        dim: it.dim,
        isTile: it.isTile,
        orderedBox,
        orderedPiece,
        orderedSft,
        deliveredBox,
        deliveredPiece,
        deliveredSft,
        remainingBox,
        remainingPiece,
        remainingSft,
        isItemComplete: remainingBox <= 0 && remainingPiece <= 0,
      };
    });

    const isFullyDelivered = itemStatuses.every((it) => it.isItemComplete);
    const hasAnyDelivery = challans.length > 0;

    const status: 'pending' | 'partial' | 'delivered' = isFullyDelivered
      ? 'delivered'
      : hasAnyDelivery
      ? 'partial'
      : 'pending';

    return {
      status,
      orderedTotalBox,
      deliveredTotalBox,
      remainingTotalBox: Math.max(0, orderedTotalBox - deliveredTotalBox),
      orderedTotalPiece,
      deliveredTotalPiece,
      remainingTotalPiece: Math.max(0, orderedTotalPiece - deliveredTotalPiece),
      isFullyDelivered,
      itemStatuses,
      dispatchesCount: challans.length,
    };
  }

  static getInvoiceTotals(inv: Invoice) {
    const lineSum = inv.items.reduce((s, it) => s + (it.total || 0), 0);
    const sub1 = lineSum + (inv.labor || 0);
    const sub2 = sub1 - (inv.discount || 0);
    const net = sub2 + (inv.prevDue || 0);
    const paid = (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0);
    const due = net - paid;
    return { lineSum, sub1, sub2, net, paid, due };
  }

  static getCustomerBalance(custId: number): number {
    const customers = this.getCustomers();
    const cust = customers.find((c) => c.id === custId);
    let balance = cust ? cust.openDue || 0 : 0;

    const invoices = this.getInvoices();
    for (const inv of invoices) {
      if (inv.custId === custId) {
        const { sub2, paid } = this.getInvoiceTotals(inv);
        balance += sub2 - paid;
      }
    }

    const payments = this.getPayments();
    for (const p of payments) {
      if (p.custId === custId) {
        balance -= (p.amount || 0) + (p.discount || 0);
      }
    }

    return Math.round(balance * 100) / 100;
  }

  static nextInvoiceNo(): number {
    const yr = new Date().getFullYear() % 100;
    const minNo = yr * 10000;
    const maxNo = (yr + 1) * 10000;
    const invoices = this.getInvoices();
    const currentYearInvoices = invoices.filter((i) => i.no >= minNo && i.no < maxNo);
    if (currentYearInvoices.length > 0) {
      return Math.max(...currentYearInvoices.map((i) => i.no)) + 1;
    }
    return yr * 10000 + 1;
  }

  static nextProductId(): number {
    const products = this.getProducts();
    return products.length === 0 ? 3010001 : Math.max(...products.map((p) => p.id)) + 1;
  }

  static nextCustId(): number {
    const customers = this.getCustomers();
    const invoices = this.getInvoices();
    const payments = this.getPayments();
    const allIds = [
      4000000,
      ...customers.map((c) => Number(c.id) || 0),
      ...invoices.map((i) => Number(i.custId) || 0),
      ...payments.map((p) => Number(p.custId) || 0),
    ];
    return Math.max(...allIds) + 1;
  }

  static nextPayId(): number {
    const payments = this.getPayments();
    return payments.length === 0 ? 1 : Math.max(...payments.map((p) => p.id)) + 1;
  }

  static nextTxnId(): number {
    const txns = this.getTxns();
    return txns.length === 0 ? 1 : Math.max(...txns.map((t) => t.id)) + 1;
  }

  static nextStockInId(): number {
    const records = this.getStockInRecords();
    return records.length === 0 ? 101 : Math.max(...records.map((r) => r.id)) + 1;
  }

  static nextDeliveryChallanId(): number {
    const challans = this.getDeliveryChallans();
    return challans.length === 0 ? 1 : Math.max(...challans.map((ch) => ch.id)) + 1;
  }

  static nextSmsLogId(): number {
    const logs = this.getSmsLogs();
    return logs.length === 0 ? 1 : Math.max(...logs.map((l) => l.id)) + 1;
  }

  static exportAllAsJSON(): string {
    const data = {
      shop: this.getShop(),
      products: this.getProducts(),
      customers: this.getCustomers(),
      invoices: this.getInvoices(),
      payments: this.getPayments(),
      txns: this.getTxns(),
      dealers: this.getDealers(),
      users: this.getUsers(),
      stockInRecords: this.getStockInRecords(),
      deliveryChallans: this.getDeliveryChallans(),
      categories: this.getCategories(),
      vendors: this.getVendors(),
      paymentMethods: this.getPaymentMethods(),
      staffPermissions: this.getStaffPermissions(),
      notice: this.getNotice(),
      contactsInfo: this.getContactsInfo(),
      smsSettings: this.getSmsSettings(),
      smsLogs: this.getSmsLogs(),
      exportedAt: new Date().toISOString(),
    };
    return JSON.stringify(data, null, 2);
  }

  static importFromJSON(jsonStr: string): boolean {
    try {
      const data = JSON.parse(jsonStr);
      if (data.shop) this.saveShop(data.shop);
      if (Array.isArray(data.products)) this.saveProducts(data.products);
      if (Array.isArray(data.customers)) this.saveCustomers(data.customers);
      if (Array.isArray(data.invoices)) this.saveInvoices(data.invoices);
      if (Array.isArray(data.payments)) this.savePayments(data.payments);
      if (Array.isArray(data.txns)) this.saveTxns(data.txns);
      if (Array.isArray(data.dealers)) this.saveDealers(data.dealers);
      if (Array.isArray(data.users)) this.saveUsers(data.users);
      if (Array.isArray(data.stockInRecords)) this.saveStockInRecords(data.stockInRecords);
      if (Array.isArray(data.deliveryChallans)) this.saveDeliveryChallans(data.deliveryChallans);
      if (Array.isArray(data.categories)) this.saveCategories(data.categories);
      if (Array.isArray(data.vendors)) this.saveVendors(data.vendors);
      if (Array.isArray(data.paymentMethods)) this.savePaymentMethods(data.paymentMethods);
      if (data.staffPermissions) this.saveStaffPermissions(data.staffPermissions);
      if (data.notice) this.saveNotice(data.notice);
      if (data.contactsInfo) this.saveContactsInfo(data.contactsInfo);
      if (data.smsSettings) this.saveSmsSettings(data.smsSettings);
      if (Array.isArray(data.smsLogs)) this.saveSmsLogs(data.smsLogs);
      return true;
    } catch (e) {
      console.error('Import failed', e);
      return false;
    }
  }

  static clearSelectiveData(targets: string[]) {
    const wipeAll = targets.includes('all');
    if (wipeAll || targets.includes('invoices')) this.saveInvoices([]);
    if (wipeAll || targets.includes('payments')) this.savePayments([]);
    if (wipeAll || targets.includes('txns')) this.saveTxns([]);
    if (wipeAll || targets.includes('stockInRecords')) this.saveStockInRecords([]);
    if (wipeAll || targets.includes('deliveryChallans')) this.saveDeliveryChallans([]);
    if (wipeAll || targets.includes('customers')) this.saveCustomers([]);
    if (wipeAll || targets.includes('products')) this.saveProducts([]);
    if (wipeAll || targets.includes('dealers')) this.saveDealers([]);
    if (wipeAll || targets.includes('smsLogs')) this.saveSmsLogs([]);
  }

  private static isDateInRange(dateStr: string | undefined, fromDate: string, toDate: string): boolean {
    const d = (dateStr || '').slice(0, 10);
    if (!d) return false;
    return (!fromDate || d >= fromDate) && (!toDate || d <= toDate);
  }

  static clearInvoicesByDateRange(fromDate: string, toDate: string): {
    removedInvoiceNos: number[];
    removedChallanIds: number[];
  } {
    const allInvoices = this.getInvoices();
    const removedInvoiceNos = allInvoices
      .filter((inv) => this.isDateInRange(inv.date, fromDate, toDate))
      .map((inv) => inv.no);
    if (removedInvoiceNos.length === 0) {
      return { removedInvoiceNos: [], removedChallanIds: [] };
    }
    const removedNoSet = new Set(removedInvoiceNos);
    this.saveInvoices(allInvoices.filter((inv) => !removedNoSet.has(inv.no)));

    const allChallans = this.getDeliveryChallans();
    const removedChallanIds = allChallans
      .filter((ch) => removedNoSet.has(ch.invoiceNo))
      .map((ch) => ch.id);
    if (removedChallanIds.length > 0) {
      const chSet = new Set(removedChallanIds);
      this.saveDeliveryChallans(allChallans.filter((ch) => !chSet.has(ch.id)));
    }
    return { removedInvoiceNos, removedChallanIds };
  }

  static clearPaymentsByDateRange(fromDate: string, toDate: string): number[] {
    const all = this.getPayments();
    const removedIds = all
      .filter((p) => this.isDateInRange(p.date, fromDate, toDate))
      .map((p) => p.id);
    if (removedIds.length > 0) {
      const idSet = new Set(removedIds);
      this.savePayments(all.filter((p) => !idSet.has(p.id)));
    }
    return removedIds;
  }

  static clearTxnsByDateRange(fromDate: string, toDate: string): number[] {
    const all = this.getTxns();
    const removedIds = all
      .filter((t) => this.isDateInRange(t.date, fromDate, toDate))
      .map((t) => t.id);
    if (removedIds.length > 0) {
      const idSet = new Set(removedIds);
      this.saveTxns(all.filter((t) => !idSet.has(t.id)));
    }
    return removedIds;
  }

  static clearStockInRecordsByDateRange(fromDate: string, toDate: string): number[] {
    const all = this.getStockInRecords();
    const removedIds = all
      .filter((r) => this.isDateInRange(r.date, fromDate, toDate))
      .map((r) => r.id);
    if (removedIds.length > 0) {
      const idSet = new Set(removedIds);
      this.saveStockInRecords(all.filter((r) => !idSet.has(r.id)));
    }
    return removedIds;
  }

  static clearDeliveryChallansByDateRange(fromDate: string, toDate: string): number[] {
    const all = this.getDeliveryChallans();
    const removedIds = all
      .filter((ch) => this.isDateInRange(ch.date, fromDate, toDate))
      .map((ch) => ch.id);
    if (removedIds.length > 0) {
      const idSet = new Set(removedIds);
      this.saveDeliveryChallans(all.filter((ch) => !idSet.has(ch.id)));
    }
    return removedIds;
  }

  static clearSmsLogsByDateRange(fromDate: string, toDate: string): number[] {
    const all = this.getSmsLogs();
    const removedIds = all
      .filter((l) => this.isDateInRange(l.date, fromDate, toDate))
      .map((l) => l.id);
    if (removedIds.length > 0) {
      const idSet = new Set(removedIds);
      this.saveSmsLogs(all.filter((l) => !idSet.has(l.id)));
    }
    return removedIds;
  }

  static resetAllProductStockToZero(): Product[] {
    const updated = this.getProducts().map((p) => ({
      ...p,
      stockBox: 0,
      stockPiece: 0,
      stockSft: 0,
    }));
    this.saveProducts(updated);
    return updated;
  }

  static resetAllCustomerOpenDueToZero(): Customer[] {
    const updated = this.getCustomers().map((c) => ({
      ...c,
      openDue: 0,
    }));
    this.saveCustomers(updated);
    return updated;
  }

  static resetToDefaults() {
    this.saveShop(defaultShopConfig);
    this.saveProducts(initialProducts);
    this.saveCustomers(initialCustomers);
    this.saveInvoices(initialInvoices);
    this.savePayments(initialPayments);
    this.saveTxns(initialTxns);
    this.saveDealers(initialDealers);
    if (this.getUsers().length === 0) {
      this.saveUsers(initialUsers);
    }
    this.saveStockInRecords(initialStockIns);
    this.saveDeliveryChallans(initialDeliveries);
  }
}
