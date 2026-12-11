import React, { useState, useEffect } from 'react';
import { AppUser, ContactsInfo, Customer, DealerDeal, DeliveryChallan, Invoice, NoticeBanner, Payment, Product, ShopConfig, SmsGatewaySettings, Txn, UserRole, StaffPermissions } from '../types';
import { StorageService, defaultStaffPermissions, defaultContactsInfo } from '../services/storage';
import { FirestoreSyncService } from '../services/firestoreSync';
import { AdminSmsApiPanel } from './AdminSmsApiPanel';
import { getTodayLocalDateStr, getNowLocalDateTimeStr } from '../utils/numberWords';
import { useLanguage } from '../contexts/LanguageContext';
import {
  ShieldCheck,
  Users,
  Briefcase,
  KeyRound,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  AlertTriangle,
  Lock,
  UserPlus,
  RefreshCw,
  Search,
  Building,
  Phone,
  FileText,
  Truck,
  Database,
  Download,
  Upload,
  Megaphone,
  Power,
  MessageSquare,
  Calendar,
  BarChart3,
  RotateCcw,
} from 'lucide-react';

interface AdminControlViewProps {
  currentUser: AppUser;
  invoices: Invoice[];
  customers: Customer[];
  users?: AppUser[];
  dealers?: DealerDeal[];
  products?: Product[];
  payments?: Payment[];
  txns?: Txn[];
  staffPermissions?: StaffPermissions;
  notice?: NoticeBanner;
  onUpdateNotice?: (notice: NoticeBanner) => void;
  contactsInfo?: ContactsInfo;
  onUpdateContacts?: (contacts: ContactsInfo) => void;
  shop?: ShopConfig;
  onSaveShop?: (shop: ShopConfig) => void;
  smsSettings?: SmsGatewaySettings;
  onUpdateSmsSettings?: (settings: SmsGatewaySettings) => void;
  onOpenSmsCenter?: () => void;
  onDeletePendingChallan?: (invoiceNo: number) => void;
  onDeleteDeliveryChallan?: (challanId: number) => void;
  onDataChanged: () => void;
}

export const AdminControlView: React.FC<AdminControlViewProps> = ({
  currentUser,
  invoices,
  customers,
  users: propUsers,
  dealers: propDealers,
  products: propProducts,
  payments: propPayments,
  txns: propTxns,
  staffPermissions: propStaffPermissions,
  notice: propNotice,
  onUpdateNotice,
  contactsInfo: propContacts,
  onUpdateContacts,
  shop,
  onSaveShop,
  smsSettings,
  onUpdateSmsSettings,
  onOpenSmsCenter,
  onDeletePendingChallan,
  onDeleteDeliveryChallan,
  onDataChanged,
}) => {
  const { lang, tr } = useLanguage();
  const locale = lang === 'en' ? 'en-US' : 'bn-BD';
  const [activeSubTab, setActiveSubTab] = useState<'users' | 'deals' | 'permissions' | 'shop_print' | 'sms_api' | 'notice' | 'contacts' | 'data_control'>('users');

  // Users State (always synchronized with live Firestore updates)
  const [users, setUsers] = useState<AppUser[]>(() => (propUsers && propUsers.length > 0 ? propUsers : StorageService.getUsers()));
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState('');
  const [userLogin, setUserLogin] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [userRole, setUserRole] = useState<UserRole>('staff');
  const [userPhone, setUserPhone] = useState('');
  const [userStatusMsg, setUserStatusMsg] = useState('');

  // Deals State
  const [dealers, setDealers] = useState<DealerDeal[]>(() => (propDealers ? propDealers : StorageService.getDealers()));
  const [dealSearch, setDealSearch] = useState('');
  const [editingDealId, setEditingDealId] = useState<number | null>(null);
  const [dealName, setDealName] = useState('');
  const [dealPhone, setDealPhone] = useState('');
  const [dealAddress, setDealAddress] = useState('');
  const [dealNote, setDealNote] = useState('');
  const [dealStatusMsg, setDealStatusMsg] = useState('');

  // Deal Rename Modal State (batch replace deal on invoices)
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [targetDealForRename, setTargetDealForRename] = useState<DealerDeal | null>(null);
  const [newDealBatchName, setNewDealBatchName] = useState('');
  // Staff Permissions Management State
  const [staffPerms, setStaffPerms] = useState<StaffPermissions>(() =>
    propStaffPermissions || StorageService.getStaffPermissions()
  );
  const [permsStatusMsg, setPermsStatusMsg] = useState('');
  const [storageTick, setStorageTick] = useState(0);

  // Data Control (Backup, Restore & Delete) State
  const [dataStatusMsg, setDataStatusMsg] = useState('');
  const [dataErrorMsg, setDataErrorMsg] = useState('');
  const [isDataBusy, setIsDataBusy] = useState(false);
  const [selectedDeleteTargets, setSelectedDeleteTargets] = useState<string[]>([]);
  const [reportResetFrom, setReportResetFrom] = useState<string>(() => getTodayLocalDateStr());
  const [reportResetTo, setReportResetTo] = useState<string>(() => getTodayLocalDateStr());
  const [pendingChallanSearch, setPendingChallanSearch] = useState('');
  const [pendingChallanDeleteTarget, setPendingChallanDeleteTarget] = useState<Invoice | null>(null);
  const [deliveryHistorySearch, setDeliveryHistorySearch] = useState('');
  const [deliveryHistoryDeleteTarget, setDeliveryHistoryDeleteTarget] = useState<DeliveryChallan | null>(null);
  const [deleteConfirmModal, setDeleteConfirmModal] = useState<{
    isOpen: boolean;
    action:
      | { kind: 'collections'; targets: string[] }
      | { kind: 'daily_range'; fromDate: string; toDate: string }
      | {
          kind: 'collection_range';
          target: 'invoices' | 'payments' | 'txns' | 'stockInRecords' | 'deliveryChallans' | 'smsLogs';
          fromDate: string;
          toDate: string;
        }
      | { kind: 'reset_stock_zero' }
      | { kind: 'reset_customer_opendue' }
      | null;
    title: string;
    targetSummary: string;
    description: string;
    confirmBtnText?: string;
  }>({
    isOpen: false,
    action: null,
    title: '',
    targetSummary: '',
    description: '',
  });

  // Global Scrolling Notice Banner State
  const [noticeEnabled, setNoticeEnabled] = useState<boolean>(() =>
    propNotice ? propNotice.enabled : StorageService.getNotice().enabled
  );
  const [noticeMessage, setNoticeMessage] = useState<string>(() =>
    propNotice ? propNotice.message : StorageService.getNotice().message
  );
  const [noticeStatusMsg, setNoticeStatusMsg] = useState('');

  // Dashboard Contacts & Service Validity Message State
  const initialContacts = propContacts || StorageService.getContactsInfo();
  const [contactCompany, setContactCompany] = useState<string>(initialContacts.companyName);
  const [contactPhones, setContactPhones] = useState<string>(initialContacts.phones);
  const [contactMessage, setContactMessage] = useState<string>(initialContacts.serviceMessage);
  const [contactStatusMsg, setContactStatusMsg] = useState('');

  // Admin-Controlled Shop & Print Settings State
  const initialShop = shop || StorageService.getShop();
  const [shopNameInput, setShopNameInput] = useState(initialShop.name);
  const [shopAddressInput, setShopAddressInput] = useState(initialShop.address);
  const [shopPhonesInput, setShopPhonesInput] = useState(initialShop.phones);
  const [shopWebInput, setShopWebInput] = useState(initialShop.web);
  const [shopNoteInput, setShopNoteInput] = useState(initialShop.note);
  const [shopStartInvInput, setShopStartInvInput] = useState(initialShop.startInvoiceNo);
  const [shopFooterInput, setShopFooterInput] = useState(initialShop.footerText);
  const [shopLogoInput, setShopLogoInput] = useState(initialShop.logoUrl || '');
  const [shopSaveStatusMsg, setShopSaveStatusMsg] = useState('');

  useEffect(() => {
    const onUpdate = () => setStorageTick((t) => t + 1);
    window.addEventListener('app-storage-updated', onUpdate);
    window.addEventListener('storage', onUpdate);
    return () => {
      window.removeEventListener('app-storage-updated', onUpdate);
      window.removeEventListener('storage', onUpdate);
    };
  }, []);

  useEffect(() => {
    if (propStaffPermissions) {
      setStaffPerms(propStaffPermissions);
    }
  }, [propStaffPermissions]);

  useEffect(() => {
    if (propUsers && propUsers.length > 0) {
      setUsers(propUsers);
    }
  }, [propUsers]);

  useEffect(() => {
    if (propDealers) {
      setDealers(propDealers);
    }
  }, [propDealers]);

  useEffect(() => {
    if (propNotice) {
      setNoticeEnabled(propNotice.enabled);
      setNoticeMessage(propNotice.message);
    }
  }, [propNotice]);

  useEffect(() => {
    if (propContacts) {
      setContactCompany(propContacts.companyName);
      setContactPhones(propContacts.phones);
      setContactMessage(propContacts.serviceMessage);
    }
  }, [propContacts]);

  useEffect(() => {
    if (shop) {
      setShopNameInput(shop.name);
      setShopAddressInput(shop.address);
      setShopPhonesInput(shop.phones);
      setShopWebInput(shop.web);
      setShopNoteInput(shop.note);
      setShopStartInvInput(shop.startInvoiceNo);
      setShopFooterInput(shop.footerText);
      setShopLogoInput(shop.logoUrl || '');
    }
  }, [shop]);

  const handleAdminLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setShopLogoInput(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAdminSaveShopConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedShop: ShopConfig = {
      name: shopNameInput.trim(),
      address: shopAddressInput.trim(),
      phones: shopPhonesInput.trim(),
      web: shopWebInput.trim(),
      note: shopNoteInput.trim(),
      preparedBy: shop?.preparedBy ?? currentUser.name,
      startInvoiceNo: shopStartInvInput.trim(),
      footerText: shopFooterInput.trim(),
      logoUrl: shopLogoInput,
    };
    if (onSaveShop) {
      onSaveShop(updatedShop);
    } else {
      StorageService.saveShop(updatedShop);
      FirestoreSyncService.syncShop(updatedShop).catch(console.error);
    }
    setShopSaveStatusMsg(
      tr(
        '✅ শপ ও প্রিন্টের সকল এডমিন সেটিংস সফলভাবে সংরক্ষিত ও সিঙ্ক হয়েছে!',
        '✅ All admin shop & print settings saved and synced successfully!'
      )
    );
    setTimeout(() => setShopSaveStatusMsg(''), 4000);
  };

  const handleSaveContacts = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: ContactsInfo = {
      companyName: contactCompany.trim() || defaultContactsInfo.companyName,
      phones: contactPhones.trim() || defaultContactsInfo.phones,
      serviceMessage: contactMessage.trim(),
      updatedAt: new Date().toLocaleString(locale),
      updatedBy: currentUser.name,
    };
    StorageService.saveContactsInfo(payload);
    if (onUpdateContacts) {
      onUpdateContacts(payload);
    } else {
      FirestoreSyncService.syncContactsInfo(payload).catch(console.error);
    }
    setContactStatusMsg(
      tr(
        '✅ Contacts তথ্য ও সার্ভিস মেসেজ সংরক্ষিত হয়ে ড্যাশবোর্ডে সব ইউজারের জন্য আপডেট হয়েছে!',
        '✅ Contacts info & service message saved and updated on Dashboard for all users!'
      )
    );
    setTimeout(() => setContactStatusMsg(''), 4000);
  };

  const publishNotice = (nextEnabled: boolean, nextMsg: string, feedbackText: string) => {
    const payload: NoticeBanner = {
      enabled: nextEnabled,
      message: nextMsg.trim(),
      updatedAt: new Date().toLocaleString(locale),
      updatedBy: currentUser.name,
    };
    StorageService.saveNotice(payload);
    if (onUpdateNotice) {
      onUpdateNotice(payload);
    } else {
      FirestoreSyncService.syncNotice(payload).catch(console.error);
    }
    setNoticeStatusMsg(feedbackText);
    setTimeout(() => setNoticeStatusMsg(''), 4000);
  };

  const handleToggleNoticeEnabled = () => {
    const nextEnabled = !noticeEnabled;
    if (nextEnabled && !noticeMessage.trim()) {
      setNoticeStatusMsg(
        tr(
          '❌ আগে নোটিশের মেসেজ লিখুন, তারপর চালু (ON) করুন।',
          '❌ Please enter a notice message first before turning ON.'
        )
      );
      setTimeout(() => setNoticeStatusMsg(''), 4000);
      return;
    }
    setNoticeEnabled(nextEnabled);
    publishNotice(
      nextEnabled,
      noticeMessage,
      nextEnabled
        ? tr(
            '✅ নোটিশ লাইন চালু (ON) করা হয়েছে — সব ইউজারের টাইমলাইনে এখন দেখা যাচ্ছে!',
            '✅ Notice ticker turned ON — now visible to all users!'
          )
        : tr(
            'নোটিশ লাইন বন্ধ (OFF) করা হয়েছে — সব ইউজারের টাইমলাইন থেকে হাইড হয়েছে।',
            'Notice ticker turned OFF — hidden from all users.'
          )
    );
  };

  const handleSaveNoticeMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (noticeEnabled && !noticeMessage.trim()) {
      setNoticeStatusMsg(
        tr(
          '❌ নোটিশ চালু অবস্থায় মেসেজ খালি রাখা যাবে না।',
          '❌ Notice message cannot be empty while active.'
        )
      );
      setTimeout(() => setNoticeStatusMsg(''), 4000);
      return;
    }
    publishNotice(
      noticeEnabled,
      noticeMessage,
      noticeEnabled
        ? tr(
            '✅ নোটিশ মেসেজ আপডেট হয়ে সব ইউজারের টাইমলাইনে পাঠানো হয়েছে!',
            '✅ Notice message updated and broadcast to all users!'
          )
        : tr(
            '✅ নোটিশ মেসেজ সংরক্ষিত হয়েছে (বর্তমানে OFF আছে — দেখাতে চাইলে ON বাটনে চাপুন)।',
            '✅ Notice message saved (currently OFF — click ON to display).'
          )
    );
  };

  const handleTogglePerm = (key: keyof StaffPermissions) => {
    setStaffPerms((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSavePerms = () => {
    StorageService.saveStaffPermissions(staffPerms);
    FirestoreSyncService.syncMetadataLists(undefined, undefined, staffPerms).catch(console.error);
    setPermsStatusMsg(
      tr(
        'স্টাফ পারমিশন ও নিয়ন্ত্রণ সফলভাবে সংরক্ষিত হয়েছে!',
        'Staff permissions and controls saved successfully!'
      )
    );
    onDataChanged();
    setTimeout(() => setPermsStatusMsg(''), 4000);
  };

  const handleResetPerms = () => {
    setStaffPerms(defaultStaffPermissions);
    StorageService.saveStaffPermissions(defaultStaffPermissions);
    FirestoreSyncService.syncMetadataLists(undefined, undefined, defaultStaffPermissions).catch(console.error);
    setPermsStatusMsg(
      tr(
        'স্টাফ পারমিশন ডিফল্ট মানে রিসেট করা হয়েছে!',
        'Staff permissions reset to defaults!'
      )
    );
    onDataChanged();
    setTimeout(() => setPermsStatusMsg(''), 4000);
  };

  // ---------------- USER MANAGEMENT ----------------
  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    setUserStatusMsg('');

    if (!userLogin.trim() || !userName.trim() || !userPassword.trim()) {
      setUserStatusMsg(tr('❌ সকল প্রয়োজনীয় তথ্য পূরণ করুন।', '❌ Please fill in all required fields.'));
      setTimeout(() => setUserStatusMsg(''), 3500);
      return;
    }

    if (editingUserId) {
      // Update existing
      const updated = users.map((u) => {
        if (u.id === editingUserId) {
          return {
            ...u,
            name: userName.trim(),
            username: userLogin.trim(),
            password: userPassword.trim(),
            role: userRole,
            phone: userPhone.trim(),
          };
        }
        return u;
      });
      setUsers(updated);
      StorageService.saveUsers(updated);
      FirestoreSyncService.syncSaveUsers(updated).catch(console.error);
      setUserStatusMsg(tr('ব্যবহারকারী সফলভাবে আপডেট হয়েছে!', 'User updated successfully!'));
    } else {
      // Check duplicate username
      if (users.some((u) => u.username.toLowerCase() === userLogin.trim().toLowerCase())) {
        setUserStatusMsg(
          tr(
            '❌ এই ইউজারনেমটি ইতিমধ্যে বিদ্যমান। ভিন্ন ইউজারনেম নির্বাচন করুন।',
            '❌ This username already exists. Please choose another username.'
          )
        );
        setTimeout(() => setUserStatusMsg(''), 3500);
        return;
      }
      const newUser: AppUser = {
        id: `usr_${Date.now()}`,
        name: userName.trim(),
        username: userLogin.trim(),
        password: userPassword.trim(),
        role: userRole,
        phone: userPhone.trim(),
        createdAt: getNowLocalDateTimeStr(),
      };
      const updated = [...users, newUser];
      setUsers(updated);
      StorageService.saveUsers(updated);
      FirestoreSyncService.syncSaveUsers(updated).catch(console.error);
      setUserStatusMsg(tr('নতুন ব্যবহারকারী তৈরি হয়েছে!', 'New user created!'));
    }

    handleResetUserForm();
    onDataChanged();
    setTimeout(() => setUserStatusMsg(''), 3000);
  };

  const handleEditUser = (u: AppUser) => {
    setEditingUserId(u.id);
    setUserName(u.name);
    setUserLogin(u.username);
    setUserPassword(u.password);
    setUserRole(u.role);
    setUserPhone(u.phone || '');
  };

  const handleDeleteUser = (u: AppUser) => {
    if (u.id === currentUser.id) {
      setUserStatusMsg(
        tr(
          '❌ আপনি বর্তমানে এই ইউজার হিসেবে লগিন আছেন, এটি ডিলিট করা সম্ভব নয়।',
          '❌ You are currently logged in as this user and cannot delete it.'
        )
      );
      setTimeout(() => setUserStatusMsg(''), 4000);
      return;
    }
    const adminCount = users.filter((x) => x.role === 'admin').length;
    if (u.role === 'admin' && adminCount <= 1) {
      setUserStatusMsg(
        tr(
          '❌ সিস্টেমে কমপক্ষে একজন এডমিন থাকতে হবে।',
          '❌ The system must have at least one Admin user.'
        )
      );
      setTimeout(() => setUserStatusMsg(''), 4000);
      return;
    }
    const updated = users.filter((x) => x.id !== u.id);
    setUsers(updated);
    StorageService.saveUsers(updated);
    FirestoreSyncService.syncDeleteUser(u.id).catch(console.error);
    setUserStatusMsg(
      tr(
        `সফলভাবে ব্যবহারকারী "${u.name}" মুছে ফেলা হয়েছে!`,
        `Successfully deleted user "${u.name}"!`
      )
    );
    onDataChanged();
    setTimeout(() => setUserStatusMsg(''), 3000);
  };

  const handleResetUserForm = () => {
    setEditingUserId(null);
    setUserName('');
    setUserLogin('');
    setUserPassword('');
    setUserRole('staff');
    setUserPhone('');
  };

  // ---------------- DEALER/DEAL MANAGEMENT ----------------
  const handleSaveDeal = (e: React.FormEvent) => {
    e.preventDefault();
    setDealStatusMsg('');

    if (!dealName.trim()) {
      setDealStatusMsg(tr('❌ ডিলের নাম দিন।', '❌ Please enter a deal name.'));
      setTimeout(() => setDealStatusMsg(''), 3500);
      return;
    }

    if (editingDealId !== null) {
      const updated = dealers.map((d) => {
        if (d.id === editingDealId) {
          return {
            ...d,
            name: dealName.trim(),
            phone: dealPhone.trim(),
            address: dealAddress.trim(),
            note: dealNote.trim(),
          };
        }
        return d;
      });
      setDealers(updated);
      StorageService.saveDealers(updated);
      FirestoreSyncService.syncSaveDealers(updated).catch(console.error);
      setDealStatusMsg(tr('ডিল তথ্য আপডেট হয়েছে!', 'Deal info updated!'));
    } else {
      const existing = dealers.find(
        (d) => d.name.toLowerCase() === dealName.trim().toLowerCase()
      );
      if (existing) {
        setDealStatusMsg(
          tr(
            '❌ এই নামের ডিল তালিকায় ইতিমধ্যে সংরক্ষিত আছে!',
            '❌ A deal with this name already exists!'
          )
        );
        setTimeout(() => setDealStatusMsg(''), 3500);
        return;
      }
      const nextId = dealers.length === 0 ? 1 : Math.max(...dealers.map((d) => d.id)) + 1;
      const newD: DealerDeal = {
        id: nextId,
        name: dealName.trim(),
        phone: dealPhone.trim(),
        address: dealAddress.trim(),
        note: dealNote.trim(),
      };
      const updated = [...dealers, newD];
      setDealers(updated);
      StorageService.saveDealers(updated);
      FirestoreSyncService.syncSaveDealers(updated).catch(console.error);
      setDealStatusMsg(tr('নতুন ডিল সংরক্ষিত হয়েছে!', 'New deal saved!'));
    }

    handleResetDealForm();
    onDataChanged();
    setTimeout(() => setDealStatusMsg(''), 3000);
  };

  const handleEditDeal = (d: DealerDeal) => {
    setEditingDealId(d.id);
    setDealName(d.name);
    setDealPhone(d.phone || '');
    setDealAddress(d.address || '');
    setDealNote(d.note || '');
  };

  const handleDeleteDeal = (d: DealerDeal) => {
    const updated = dealers.filter((x) => x.id !== d.id);
    setDealers(updated);
    StorageService.saveDealers(updated);
    FirestoreSyncService.syncDeleteDealer(d.id).catch(console.error);
    setDealStatusMsg(
      tr(
        `সফলভাবে ডিল "${d.name}" মুছে ফেলা হয়েছে!`,
        `Successfully deleted deal "${d.name}"!`
      )
    );
    onDataChanged();
    setTimeout(() => setDealStatusMsg(''), 3000);
  };

  const handleResetDealForm = () => {
    setEditingDealId(null);
    setDealName('');
    setDealPhone('');
    setDealAddress('');
    setDealNote('');
  };

  // Batch Replace Deal across all invoices
  const handleOpenBatchRename = (d: DealerDeal) => {
    setTargetDealForRename(d);
    setNewDealBatchName(d.name);
    setRenameModalOpen(true);
  };

  const executeBatchRename = () => {
    if (!targetDealForRename || !newDealBatchName.trim()) return;
    const oldName = targetDealForRename.name;
    const newName = newDealBatchName.trim();

    // Update in invoices
    const allInvs = StorageService.getInvoices();
    const changedInvs: Invoice[] = [];
    allInvs.forEach((inv) => {
      if (inv.deal?.trim().toLowerCase() === oldName.toLowerCase()) {
        inv.deal = newName;
        changedInvs.push(inv);
      }
    });
    StorageService.saveInvoices(allInvs);

    // Update in dealers list
    const updatedDealers = dealers.map((d) => {
      if (d.id === targetDealForRename.id) {
        return { ...d, name: newName };
      }
      return d;
    });
    setDealers(updatedDealers);
    StorageService.saveDealers(updatedDealers);
    FirestoreSyncService.syncSaveDealers(updatedDealers).catch(console.error);
    if (changedInvs.length > 0) {
      FirestoreSyncService.syncSaveInvoices(changedInvs).catch(console.error);
    }
    setDealStatusMsg(
      tr(
        `সফলভাবে ${changedInvs.length} টি চালানে এবং মাস্টার তালিকায় "${oldName}" পরিবর্তন করে "${newName}" করা হয়েছে!`,
        `Successfully renamed "${oldName}" to "${newName}" in ${changedInvs.length} invoices and the master list!`
      )
    );
    setRenameModalOpen(false);
    setTargetDealForRename(null);
    onDataChanged();
    setTimeout(() => setDealStatusMsg(''), 4000);
  };

  const filteredDealers = dealers.filter(
    (d) =>
      d.name.toLowerCase().includes(dealSearch.toLowerCase()) ||
      (d.phone && d.phone.includes(dealSearch)) ||
      (d.address && d.address.toLowerCase().includes(dealSearch.toLowerCase()))
  );

  if (currentUser.role !== 'admin') {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-slate-100 min-h-[60vh]">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-rose-200 p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto shadow-inner">
            <Lock className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {tr('অ্যাক্সেস সংরক্ষিত (Admin Only Access)', 'Restricted Access (Admin Only)')}
            </h2>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              {tr(
                `এই কন্ট্রোল প্যানেলটি শুধুমাত্র অ্যাডমিন (Admin) ব্যবহারকারীর জন্য সংরক্ষিত। আপনি বর্তমানে "${currentUser.name}" (ভূমিকা: ${currentUser.role}) হিসেবে যুক্ত আছেন। স্টাফদের জন্য এডমিন কন্ট্রোল অপশন সম্পূর্ণ বন্ধ রাখা হয়েছে।`,
                `This control panel is reserved strictly for Admin users. You are currently signed in as "${currentUser.name}" (Role: ${currentUser.role}). Admin controls are disabled for staff.`
              )}
            </p>
          </div>
          <div className="pt-2">
            <span className="inline-block px-3 py-1 bg-amber-50 border border-amber-300 text-amber-800 text-[11px] font-semibold rounded-lg">
              {tr('এডমিনের সাথে যোগাযোগ করে পারমিশন আপডেট করুন', 'Contact your Admin to update permissions')}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- DATA CONTROL (BACKUP, RESTORE & DELETE) ----------------
  const handleAdminExportBackup = () => {
    setDataErrorMsg('');
    const jsonStr = StorageService.exportAllAsJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `DemoTiles_Backup_${getTodayLocalDateStr()}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDataStatusMsg(tr('সম্পূর্ণ ডাটাবেস ব্যাকআপ ফাইল ডাউনলোড সম্পন্ন হয়েছে!', 'Full database backup downloaded successfully!'));
    setTimeout(() => setDataStatusMsg(''), 4000);
  };

  const handleAdminRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      setIsDataBusy(true);
      setDataErrorMsg('');
      setDataStatusMsg('');
      try {
        const ok = await FirestoreSyncService.syncFullRestoreFromJSON(reader.result as string);
        if (ok) {
          onDataChanged();
          setDataStatusMsg(
            tr(
              'ডাটা সফলভাবে রিস্টোর ও ক্লাউডে সিঙ্ক হয়েছে! সকল ইউজার নতুন ডাটা দেখতে পাবে।',
              'Data restored and synced to cloud! All users will see the updated records.'
            )
          );
          setTimeout(() => setDataStatusMsg(''), 5000);
        } else {
          setDataErrorMsg(tr('ভুল ব্যাকআপ ফাইল। সঠিক JSON ব্যাকআপ ফাইল নির্বাচন করুন।', 'Invalid backup file. Please choose a valid JSON backup file.'));
        }
      } catch {
        setDataErrorMsg(tr('ফাইল রিস্টোর করতে সমস্যা হয়েছে। পুনরায় চেষ্টা করুন।', 'Failed to restore backup file. Please try again.'));
      } finally {
        setIsDataBusy(false);
      }
    };
    reader.readAsText(file);
  };

  const toggleDeleteTarget = (key: string) => {
    setSelectedDeleteTargets((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const openConfirmDeleteModal = (
    action: NonNullable<typeof deleteConfirmModal.action>,
    title: string,
    targetSummary: string,
    description: string,
    confirmBtnText?: string
  ) => {
    setDeleteConfirmModal({
      isOpen: true,
      action,
      title,
      targetSummary,
      description,
      confirmBtnText,
    });
  };

  const executeConfirmedDelete = async () => {
    const action = deleteConfirmModal.action;
    if (!action) return;

    setIsDataBusy(true);
    setDataErrorMsg('');
    setDataStatusMsg('');
    try {
      let successMsg = tr(
        'নির্বাচিত ডাটা সফলভাবে স্থায়ীভাবে মুছে ফেলা হয়েছে এবং ক্লাউডে সিঙ্ক হয়েছে।',
        'Selected data permanently deleted and synced to cloud.'
      );
      if (action.kind === 'collections') {
        await FirestoreSyncService.syncClearCollections(action.targets);
        setSelectedDeleteTargets((prev) => prev.filter((k) => !action.targets.includes(k)));
      } else if (action.kind === 'daily_range') {
        await FirestoreSyncService.syncClearDailyTransactionsByRange(action.fromDate, action.toDate);
        successMsg = tr(
          `ডেইলি ট্রাঞ্জেকশান রিপোর্ট (${action.fromDate} থেকে ${action.toDate}) সফলভাবে ডিলেট ও রিসেট করা হয়েছে।`,
          `Daily transaction report (${action.fromDate} to ${action.toDate}) deleted and reset.`
        );
      } else if (action.kind === 'collection_range') {
        await FirestoreSyncService.syncClearCollectionByDateRange(action.target, action.fromDate, action.toDate);
        successMsg = tr(
          `নির্বাচিত তারিখের (${action.fromDate} থেকে ${action.toDate}) রিপোর্ট ডাটা সফলভাবে ডিলেট ও ক্লাউডে সিঙ্ক হয়েছে।`,
          `Report data for ${action.fromDate} to ${action.toDate} deleted and synced to cloud.`
        );
      } else if (action.kind === 'reset_stock_zero') {
        await FirestoreSyncService.syncResetAllProductStockToZero();
        successMsg = tr(
          'সকল পণ্যের বর্তমান স্টক (Box/Piece/Sft) ০ হিসেবে রিসেট করা হয়েছে (পণ্য তালিকা অক্ষুণ্ণ আছে)।',
          'All product stock (Box/Piece/Sft) reset to 0 (product catalog preserved).'
        );
      } else if (action.kind === 'reset_customer_opendue') {
        await FirestoreSyncService.syncResetAllCustomerOpenDueToZero();
        successMsg = tr(
          'সকল গ্রাহকের পূর্বের বাকি (Opening Due) ০ হিসেবে রিসেট করা হয়েছে।',
          'All customer opening dues reset to 0.'
        );
      }
      onDataChanged();
      setDeleteConfirmModal({
        isOpen: false,
        action: null,
        title: '',
        targetSummary: '',
        description: '',
      });
      setDataStatusMsg(successMsg);
      setTimeout(() => setDataStatusMsg(''), 5500);
    } catch {
      setDataErrorMsg(tr('ডাটা ডিলিট/রিসেট করতে সমস্যা হয়েছে। পুনরায় চেষ্টা করুন।', 'Error deleting/resetting data. Please try again.'));
    } finally {
      setIsDataBusy(false);
    }
  };

  const executeDeleteSinglePendingChallan = (inv: Invoice) => {
    setDataErrorMsg('');
    if (onDeletePendingChallan) {
      onDeletePendingChallan(inv.no);
    } else {
      const updated = StorageService.getInvoices().filter((i) => i.no !== inv.no);
      StorageService.saveInvoices(updated);
      FirestoreSyncService.syncDeleteInvoice(inv.no).catch(console.error);
      FirestoreSyncService.syncDeleteDeliveryChallansByInvoice(inv.no).catch(console.error);
    }
    setPendingChallanDeleteTarget(null);
    onDataChanged();
    setDataStatusMsg(
      tr(
        `পেন্ডিং চালান #${inv.no} (${inv.custName}) সফলভাবে মুছে ফেলা হয়েছে এবং ক্লাউডে সিঙ্ক হয়েছে।`,
        `Pending challan #${inv.no} (${inv.custName}) deleted and synced to cloud.`
      )
    );
    setTimeout(() => setDataStatusMsg(''), 5000);
  };

  const executeDeleteSingleDeliveryHistory = (ch: DeliveryChallan) => {
    setDataErrorMsg('');
    if (onDeleteDeliveryChallan) {
      onDeleteDeliveryChallan(ch.id);
    } else {
      FirestoreSyncService.syncDeleteDeliveryChallan(ch.id).catch(console.error);
      onDataChanged();
    }
    setDeliveryHistoryDeleteTarget(null);
    setDataStatusMsg(
      tr(
        `ডেলিভারি চালান ${ch.challanNo} (${ch.custName}) ইতিহাস থেকে মুছে ফেলা হয়েছে এবং স্টক ও ক্লাউড ডাটাবেস আপডেট হয়েছে।`,
        `Delivery challan ${ch.challanNo} (${ch.custName}) deleted from history; stock and cloud database updated.`
      )
    );
    setTimeout(() => setDataStatusMsg(''), 5000);
  };

  const deliveryChallansHistoryList = React.useMemo(
    () =>
      StorageService.getDeliveryChallans().filter((ch) => {
        const q = deliveryHistorySearch.toLowerCase().trim();
        if (!q) return true;
        return (
          ch.challanNo.toLowerCase().includes(q) ||
          String(ch.invoiceNo).includes(q) ||
          ch.custName.toLowerCase().includes(q) ||
          (ch.phone && ch.phone.includes(q)) ||
          (ch.vehicleNo && ch.vehicleNo.toLowerCase().includes(q))
        );
      }),
    [deliveryHistorySearch, invoices, storageTick]
  );

  const pendingChallansList = React.useMemo(
    () =>
      invoices.filter((inv) => {
        const statusObj = StorageService.getInvoiceDeliveryStatus(inv.no);
        if (statusObj.isFullyDelivered) return false;
        const q = pendingChallanSearch.toLowerCase().trim();
        if (!q) return true;
        return (
          String(inv.no).includes(q) ||
          inv.custName.toLowerCase().includes(q) ||
          (inv.phone && inv.phone.includes(q)) ||
          (inv.deal && inv.deal.toLowerCase().includes(q))
        );
      }),
    [invoices, pendingChallanSearch, storageTick]
  );

  const stockInRecordsCount = React.useMemo(
    () => StorageService.getStockInRecords().length,
    [propProducts, storageTick]
  );

  const allPaymentsList = propPayments || StorageService.getPayments();
  const allTxnsList = propTxns || StorageService.getTxns();
  const allProductsList = propProducts || StorageService.getProducts();
  const allStockInList = React.useMemo(() => StorageService.getStockInRecords(), [propProducts, storageTick]);
  const allDeliveriesList = React.useMemo(() => StorageService.getDeliveryChallans(), [invoices, storageTick]);
  const allSmsLogsList = React.useMemo(() => StorageService.getSmsLogs(), [storageTick]);

  const rangeMatch = (dateStr?: string) => {
    const d = (dateStr || '').slice(0, 10);
    if (!d) return false;
    return (!reportResetFrom || d >= reportResetFrom) && (!reportResetTo || d <= reportResetTo);
  };

  const rangeInvoicesCount = invoices.filter((inv) => rangeMatch(inv.date)).length;
  const rangePaymentsCount = allPaymentsList.filter((p) => rangeMatch(p.date)).length;
  const rangeTxnsCount = allTxnsList.filter((t) => rangeMatch(t.date)).length;
  const rangeStockInCount = allStockInList.filter((r) => rangeMatch(r.date)).length;
  const rangeDeliveriesCount = allDeliveriesList.filter((ch) => rangeMatch(ch.date)).length;
  const rangeSmsLogsCount = allSmsLogsList.filter((l) => rangeMatch(l.date)).length;
  const rangeDailyTotalCount = rangeInvoicesCount + rangePaymentsCount + rangeTxnsCount;

  const setPresetReportRange = (preset: 'today' | '7days' | 'month') => {
    const today = getTodayLocalDateStr();
    if (preset === 'today') {
      setReportResetFrom(today);
      setReportResetTo(today);
      return;
    }
    const now = new Date();
    if (preset === '7days') {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      const y = start.getFullYear();
      const m = String(start.getMonth() + 1).padStart(2, '0');
      const d = String(start.getDate()).padStart(2, '0');
      setReportResetFrom(`${y}-${m}-${d}`);
      setReportResetTo(today);
      return;
    }
    setReportResetFrom(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`);
    setReportResetTo(today);
  };

  const deleteCatalogOptions: Array<{ key: string; label: string; count: number; desc: string }> = [
    { key: 'invoices', label: tr('বিক্রয় চালান / মেমু (Invoices)', 'Sales Invoices / Memos'), count: invoices.length, desc: tr('সকল বিক্রয়ের বিল ও মেমু', 'All sales bills and memos') },
    { key: 'payments', label: tr('টাকা জমার রশিদ (Pay Receipts)', 'Payment Receipts'), count: allPaymentsList.length, desc: tr('সকল ক্রেতার জমা রশিদ', 'All customer payment receipts') },
    { key: 'txns', label: tr('আয়-ব্যয় হিসাব (Income/Expense)', 'Income / Expense Accounts'), count: allTxnsList.length, desc: tr('দোকানের সকল খরচ ও আয় এন্ট্রি', 'All shop expense & income entries') },
    { key: 'stockInRecords', label: tr('স্টক ইন রেকর্ড (Stock In)', 'Stock In Records'), count: stockInRecordsCount, desc: tr('ভেন্ডর ক্রয় ও স্টক ইন ইতিহাস', 'Vendor purchase & stock-in history') },
    { key: 'deliveryChallans', label: tr('ডেলিভারি চালান (Delivery Challans)', 'Delivery Challans'), count: allDeliveriesList.length, desc: tr('ট্রিপ ভিত্তিক মাল ডেলিভারি রেকর্ড', 'Trip-wise goods delivery records') },
    { key: 'customers', label: tr('গ্রাহক তালিকা (Customers)', 'Customers List'), count: customers.length, desc: tr('সকল কাস্টমার প্রোফাইল', 'All customer profiles') },
    { key: 'products', label: tr('পণ্য ও স্টক (Products)', 'Products & Stock'), count: allProductsList.length, desc: tr('সকল পণ্য ক্যাটালগ ও স্টক', 'All product catalog & stock') },
    { key: 'dealers', label: tr('ডিলার মাস্টার (Dealers)', 'Dealers Master'), count: dealers.length, desc: tr('সংরক্ষিত ডিল ও রেফারেন্স তালিকা', 'Saved deals & reference list') },
    { key: 'smsLogs', label: tr('SMS ইতিহাস ও রিপোর্ট (SMS Logs)', 'SMS History & Logs'), count: allSmsLogsList.length, desc: tr('পাঠানো SMS লগ, ডেলিভারি রিপোর্ট ও খরচ', 'Sent SMS logs, delivery reports & cost') },
  ];

  return (
    <div className="flex flex-col min-h-[calc(100vh-85px)] lg:h-[calc(100vh-85px)] bg-slate-100 lg:overflow-hidden text-xs">
      {/* Top Banner */}
      <div className="bg-slate-900 text-white px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 bg-amber-600 rounded-md shrink-0">
            <ShieldCheck className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-xs sm:text-sm tracking-wide text-slate-100 truncate">
              {tr('এডমিন কন্ট্রোল ও ডিল মাস্টার', 'Admin Control & Deal Master')}
            </h2>
            <p className="text-[10px] text-slate-400 truncate">
              {tr('ইউজার, ডিল মাস্টার, পারমিশন ও ডাটা ব্যাকআপ/ডিলেট', 'Users, Deal Master, Permissions & Data Backup/Delete')}
            </p>
          </div>
        </div>

        {/* Current User Badge */}
        <div className="flex items-center gap-2 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700 shrink-0">
          <span className="text-slate-400 hidden sm:inline">{tr('লগিন ইউজার:', 'Logged in:')}</span>
          <span className="font-bold text-amber-300">{currentUser.name}</span>
          <span className="px-1.5 py-0.2 bg-amber-500/20 text-amber-300 rounded text-[10px] font-mono uppercase">
            {currentUser.role}
          </span>
        </div>
      </div>

      {/* Sub Navigation Bar */}
      <div className="bg-slate-800 px-3 sm:px-4 py-1.5 flex items-center gap-2 border-b border-slate-700 overflow-x-auto">
        <button
          onClick={() => setActiveSubTab('users')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
            activeSubTab === 'users'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          {tr('ইউজার কন্ট্রোল', 'User Control')} ({users.length})
        </button>
        <button
          onClick={() => setActiveSubTab('deals')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
            activeSubTab === 'deals'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Briefcase className="w-3.5 h-3.5" />
          {tr('কাস্টমার ডিল মাস্টার', 'Deal Master')} ({dealers.length})
        </button>
        <button
          onClick={() => setActiveSubTab('permissions')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
            activeSubTab === 'permissions'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Lock className="w-3.5 h-3.5" />
          {tr('ভূমিকা ও অনুমতি', 'Roles & Permissions')}
        </button>
        <button
          onClick={() => setActiveSubTab('shop_print')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
            activeSubTab === 'shop_print'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Building className="w-3.5 h-3.5" />
          {tr('শপ ও প্রিন্ট সেটিংস', 'Shop & Print Settings')}
        </button>
        <button
          onClick={() => setActiveSubTab('sms_api')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
            activeSubTab === 'sms_api'
              ? 'bg-sky-600 text-white shadow-xs'
              : 'text-slate-300 hover:bg-slate-700'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          {tr('SMS ও API কন্ট্রোল', 'SMS & API Control')}
          <span
            className={`px-1.5 py-0.2 rounded text-[9px] font-mono uppercase ${
              (smsSettings?.smsEnabled ?? StorageService.getSmsSettings().smsEnabled)
                ? 'bg-emerald-500 text-white'
                : 'bg-rose-600 text-white'
            }`}
          >
            {(smsSettings?.smsEnabled ?? StorageService.getSmsSettings().smsEnabled) ? 'ON' : 'OFF'}
          </span>
        </button>
        <button
          onClick={() => setActiveSubTab('notice')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
            activeSubTab === 'notice'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Megaphone className="w-3.5 h-3.5" />
          {tr('নোটিশ লাইন', 'Notice Ticker')}
          <span
            className={`px-1.5 py-0.2 rounded text-[9px] font-mono uppercase ${
              noticeEnabled ? 'bg-emerald-500 text-white' : 'bg-slate-600 text-slate-200'
            }`}
          >
            {noticeEnabled ? 'ON' : 'OFF'}
          </span>
        </button>
        <button
          onClick={() => setActiveSubTab('contacts')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
            activeSubTab === 'contacts'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Phone className="w-3.5 h-3.5" />
          {tr('Contacts ও মেয়াদ', 'Contacts & Validity')}
        </button>
        <button
          onClick={() => setActiveSubTab('data_control')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
            activeSubTab === 'data_control'
              ? 'bg-rose-700 text-white shadow-xs'
              : 'text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          {tr('ডাটা ব্যাকআপ, রিস্টোর ও ডিলেট', 'Backup, Restore & Delete')}
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* ================= 1. USERS SUBTAB ================= */}
        {activeSubTab === 'users' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: User Creation / Edit Form */}
            <div className="lg:col-span-4 bg-white rounded-lg border border-slate-300 p-4 shadow-xs">
              <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-200">
                <h3 className="font-bold text-slate-800 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-amber-600" />
                  {editingUserId ? tr('ইউজার পরিবর্তন (Edit User)', 'Edit User') : tr('নতুন ইউজার যোগ (Add User)', 'Add New User')}
                </h3>
                {editingUserId && (
                  <button
                    onClick={handleResetUserForm}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    {tr('বাতিল', 'Cancel')}
                  </button>
                )}
              </div>

              {userStatusMsg && (
                <div
                  className={`p-2 mb-3 rounded font-semibold text-xs border ${
                    userStatusMsg.startsWith('❌')
                      ? 'bg-rose-50 border-rose-300 text-rose-700'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  }`}
                >
                  {userStatusMsg}
                </div>
              )}

              <form onSubmit={handleSaveUser} className="space-y-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">{tr('পূর্ণ নাম (Full Name): *', 'Full Name: *')}</label>
                  <input
                    type="text"
                    required
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder={tr('উদাহরণ: মোঃ শফিকুল ইসলাম', 'e.g. Md. Shafiqul Islam')}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 focus:bg-white focus:border-amber-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">{tr('ইউজারনেম (Login ID): *', 'Username (Login ID): *')}</label>
                  <input
                    type="text"
                    required
                    value={userLogin}
                    onChange={(e) => setUserLogin(e.target.value)}
                    placeholder="e.g. shafiq or sales2"
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 font-mono focus:bg-white focus:border-amber-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">{tr('পাসওয়ার্ড (Password): *', 'Password: *')}</label>
                  <input
                    type="text"
                    required
                    value={userPassword}
                    onChange={(e) => setUserPassword(e.target.value)}
                    placeholder={tr('পাসওয়ার্ড লিখুন', 'Enter password')}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 font-mono focus:bg-white focus:border-amber-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">{tr('দায়িত্ব / ভূমিকা (Role): *', 'Role: *')}</label>
                  <select
                    value={userRole}
                    onChange={(e) => setUserRole(e.target.value as UserRole)}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 font-bold focus:bg-white focus:border-amber-600"
                  >
                    <option value="staff">{tr('সেলস স্টাফ (Staff / Operator)', 'Sales Staff (Staff / Operator)')}</option>
                    <option value="admin">{tr('সিস্টেম এডমিন (Super Admin)', 'System Admin (Super Admin)')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">{tr('মোবাইল নম্বর (Phone):', 'Mobile Number (Phone):')}</label>
                  <input
                    type="text"
                    value={userPhone}
                    onChange={(e) => setUserPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 font-mono focus:bg-white focus:border-amber-600"
                  />
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded font-bold cursor-pointer transition shadow-xs flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {editingUserId ? tr('আপডেট করুন', 'Update User') : tr('ইউজার সংরক্ষণ', 'Save User')}
                  </button>
                  {editingUserId && (
                    <button
                      type="button"
                      onClick={handleResetUserForm}
                      className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-bold transition"
                    >
                      {tr('বাতিল', 'Cancel')}
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Right: User List Table */}
            <div className="lg:col-span-8 bg-white rounded-lg border border-slate-300 overflow-hidden shadow-xs">
              <div className="bg-slate-800 text-white px-3 py-2 flex items-center justify-between">
                <span className="font-bold flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-400" />
                  {tr('সিস্টেম ইউজার তালিকা', 'System Users')} ({users.length} {tr('জন', 'users')})
                </span>
                <span className="text-[11px] text-slate-300">
                  {tr('লগিন ইউজার পাসওয়ার্ড পরিবর্তন ও একাউন্ট ম্যানেজ', 'Manage user passwords and accounts')}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold">
                      <th className="py-2 px-3">{tr('নাম', 'Name')}</th>
                      <th className="py-2 px-3">{tr('ইউজারনেম', 'Username')}</th>
                      <th className="py-2 px-3">{tr('ভূমিকা', 'Role')}</th>
                      <th className="py-2 px-3">{tr('পাসওয়ার্ড', 'Password')}</th>
                      <th className="py-2 px-3">{tr('মোবাইল', 'Mobile')}</th>
                      <th className="py-2 px-3">{tr('তৈরির তারিখ', 'Created At')}</th>
                      <th className="py-2 px-3 text-right">{tr('অ্যাকশন', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {users.map((u) => {
                      const isCurrent = u.id === currentUser.id;
                      return (
                        <tr
                          key={u.id}
                          className={`hover:bg-slate-50 transition ${
                            isCurrent ? 'bg-amber-50/50' : ''
                          }`}
                        >
                          <td className="py-2 px-3 font-semibold text-slate-900">
                            {u.name}
                            {isCurrent && (
                              <span className="ml-1 text-[10px] text-amber-700 bg-amber-100 px-1 py-0.2 rounded font-normal">
                                {tr('(আপনি)', '(You)')}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-slate-800">
                            {u.username}
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                u.role === 'admin'
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : 'bg-blue-100 text-blue-800 border border-blue-300'
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono text-slate-600 bg-slate-50">
                            {u.password}
                          </td>
                          <td className="py-2 px-3 font-mono text-slate-600">
                            {u.phone || '—'}
                          </td>
                          <td className="py-2 px-3 text-slate-500 text-[11px]">
                            {u.createdAt}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => handleEditUser(u)}
                                className="p-1 text-slate-600 hover:text-amber-700 hover:bg-slate-100 rounded transition cursor-pointer"
                                title={tr('এডিট করুন', 'Edit')}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteUser(u)}
                                disabled={isCurrent || (u.role === 'admin' && users.filter((x) => x.role === 'admin').length <= 1)}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer disabled:opacity-20"
                                title={tr('মুছে ফেলুন', 'Delete')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= 2. DEALS SUBTAB ================= */}
        {activeSubTab === 'deals' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Deal Add / Edit Form */}
            <div className="lg:col-span-4 bg-white rounded-lg border border-slate-300 p-4 shadow-xs">
              <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-200">
                <h3 className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-emerald-600" />
                  {editingDealId !== null ? tr('ডিল পরিবর্তন (Edit Deal)', 'Edit Deal') : tr('নতুন ডিল সংরক্ষণ (Add Deal)', 'Add New Deal')}
                </h3>
                {editingDealId !== null && (
                  <button
                    onClick={handleResetDealForm}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    {tr('বাতিল', 'Cancel')}
                  </button>
                )}
              </div>

              {dealStatusMsg && (
                <div
                  className={`p-2 mb-3 rounded font-semibold text-xs border ${
                    dealStatusMsg.startsWith('❌')
                      ? 'bg-rose-50 border-rose-300 text-rose-700'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  }`}
                >
                  {dealStatusMsg}
                </div>
              )}

              <p className="text-slate-500 text-[11px] mb-3">
                {tr(
                  'গ্রাহকের সাথে ডিল/রেফারেন্সের নাম এখানে সংরক্ষণ থাকবে। বিলে টাইপ করার সাথে সাথে এই তালিকা থেকে অটো সাজেস্ট হবে।',
                  'Save customer deal/reference names here. They will auto-suggest as you type in billing.'
                )}
              </p>

              <form onSubmit={handleSaveDeal} className="space-y-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">{tr('ডিল/রেফারেন্সের নাম: *', 'Deal / Reference Name: *')}</label>
                  <input
                    type="text"
                    required
                    value={dealName}
                    onChange={(e) => setDealName(e.target.value)}
                    placeholder={tr('উদাহরণ: ডিলার - কামাল ব্রিকস', 'e.g. Dealer - Kamal Bricks')}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 font-semibold focus:bg-white focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">{tr('যোগাযোগ নম্বর (Phone):', 'Contact Number (Phone):')}</label>
                  <input
                    type="text"
                    value={dealPhone}
                    onChange={(e) => setDealPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 font-mono focus:bg-white focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">{tr('ঠিকানা / এরিয়া (Address):', 'Address / Area:')}</label>
                  <input
                    type="text"
                    value={dealAddress}
                    onChange={(e) => setDealAddress(e.target.value)}
                    placeholder={tr('উদাহরণ: বনশ্রী, ঢাকা', 'e.g. Banasree, Dhaka')}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 focus:bg-white focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">{tr('মন্তব্য (Note):', 'Note:')}</label>
                  <textarea
                    rows={2}
                    value={dealNote}
                    onChange={(e) => setDealNote(e.target.value)}
                    placeholder={tr('ডিলার বিবরণ বা শর্ত', 'Dealer details or terms')}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 resize-none focus:bg-white focus:border-emerald-600"
                  />
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-bold cursor-pointer transition shadow-xs flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {editingDealId !== null ? tr('আপডেট করুন', 'Update Deal') : tr('ডিল যোগ করুন', 'Add Deal')}
                  </button>
                  {editingDealId !== null && (
                    <button
                      type="button"
                      onClick={handleResetDealForm}
                      className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-bold transition"
                    >
                      {tr('বাতিল', 'Cancel')}
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Right: Deals List */}
            <div className="lg:col-span-8 bg-white rounded-lg border border-slate-300 overflow-hidden shadow-xs flex flex-col">
              <div className="bg-slate-800 text-white px-3 py-2 flex items-center justify-between">
                <span className="font-bold flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-emerald-400" />
                  {tr('সংরক্ষিত ডিলার ও রেফারেন্স তালিকা', 'Saved Dealers & References')} ({filteredDealers.length})
                </span>
                <div className="w-56">
                  <div className="relative">
                    <input
                      type="text"
                      value={dealSearch}
                      onChange={(e) => setDealSearch(e.target.value)}
                      placeholder={tr('ডিল খুঁজুন...', 'Search deals...')}
                      className="w-full pl-7 pr-2 py-1 bg-slate-700 text-white placeholder-slate-400 rounded text-xs border border-slate-600 focus:outline-hidden"
                    />
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1.5" />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold">
                      <th className="py-2 px-3">{tr('আইডি', 'ID')}</th>
                      <th className="py-2 px-3">{tr('ডিল / রেফারেন্সের নাম', 'Deal / Reference Name')}</th>
                      <th className="py-2 px-3">{tr('ফোন', 'Phone')}</th>
                      <th className="py-2 px-3">{tr('ঠিকানা', 'Address')}</th>
                      <th className="py-2 px-3">{tr('মন্তব্য', 'Note')}</th>
                      <th className="py-2 px-3 text-center">{tr('চালান সংখ্যা', 'Invoices')}</th>
                      <th className="py-2 px-3 text-right">{tr('অ্যাকশন', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredDealers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-400">
                          {tr('কোন ডিল পাওয়া যায়নি।', 'No deals found.')}
                        </td>
                      </tr>
                    ) : (
                      filteredDealers.map((d) => {
                        const invCount = invoices.filter(
                          (i) => i.deal?.trim().toLowerCase() === d.name.toLowerCase()
                        ).length;
                        return (
                          <tr key={d.id} className="hover:bg-slate-50 transition">
                            <td className="py-2 px-3 font-mono text-slate-500 text-[11px]">
                              #{d.id}
                            </td>
                            <td className="py-2 px-3 font-bold text-slate-900">
                              {d.name}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-600">
                              {d.phone || '—'}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {d.address || '—'}
                            </td>
                            <td className="py-2 px-3 text-slate-500 text-[11px] max-w-xs truncate">
                              {d.note || '—'}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold font-mono">
                                {invCount}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => handleOpenBatchRename(d)}
                                  className="px-2 py-1 text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded transition border border-slate-300"
                                  title={tr('সকল চালানে একযোগে এই ডিলের নাম পরিবর্তন করুন', 'Batch rename this deal across all invoices')}
                                >
                                  {tr('রিনেম', 'Rename')}
                                </button>
                                <button
                                  onClick={() => handleEditDeal(d)}
                                  className="p-1 text-slate-600 hover:text-emerald-700 hover:bg-slate-100 rounded transition cursor-pointer"
                                  title={tr('এডিট করুন', 'Edit')}
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteDeal(d)}
                                  className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                                  title={tr('মুছে ফেলুন', 'Delete')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= 3. PERMISSIONS SUBTAB ================= */}
        {activeSubTab === 'permissions' && (
          <div className="space-y-4">
            {/* Action & Status Header */}
            <div className="bg-white rounded-lg border border-slate-300 p-3 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-600" />
                  {tr('স্টাফ নিয়ন্ত্রণ ও পারমিশন কন্ট্রোল (Staff Access Control)', 'Staff Access Control & Permissions')}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {tr(
                    'এডমিন হিসেবে নির্ধারণ করুন সেলস স্টাফরা সফটওয়্যারে কোন কোন কাজের অনুমতি পাবে।',
                    'As Admin, choose which actions sales staff are permitted to perform.'
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {permsStatusMsg && (
                  <span className="text-emerald-700 bg-emerald-50 border border-emerald-300 px-2.5 py-1 rounded font-semibold text-xs flex items-center gap-1.5 animate-pulse">
                    <Check className="w-3.5 h-3.5" />
                    {permsStatusMsg}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleResetPerms}
                  className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded font-semibold text-xs transition cursor-pointer"
                >
                  {tr('ডিফল্ট রিসেট', 'Reset Default')}
                </button>
                <button
                  type="button"
                  onClick={handleSavePerms}
                  className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-bold text-xs shadow-xs transition cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  {tr('পারমিশন সংরক্ষণ করুন', 'Save Permissions')}
                </button>
              </div>
            </div>

            {/* Permission Control Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Category 1: Sales & Billing */}
              <div className="bg-white rounded-lg border border-slate-300 p-4 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200 text-slate-800 font-bold text-xs">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span>{tr('১. বিক্রয় ও মেমু নিয়ন্ত্রণ (Sales & Bills)', '1. Sales & Billing Control')}</span>
                </div>

                <div className="space-y-2.5">
                  {/* canCreateInvoice */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-slate-800">{tr('নতুন মেমু তৈরি', 'Create New Invoice')}</div>
                      <div className="text-[11px] text-slate-500">{tr('নতুন বিক্রয় চালান ও বিল তৈরি করতে পারবে', 'Can create new sales invoices and bills')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canCreateInvoice}
                      onChange={() => handleTogglePerm('canCreateInvoice')}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 cursor-pointer"
                    />
                  </label>

                  {/* canEditInvoice */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-slate-800">{tr('মেমু লোড ও সংশোধন', 'Load & Edit Invoice')}</div>
                      <div className="text-[11px] text-slate-500">{tr('পূর্বের সংরক্ষিত চালান লোড ও এডিট করতে পারবে', 'Can load and edit previously saved invoices')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canEditInvoice}
                      onChange={() => handleTogglePerm('canEditInvoice')}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 cursor-pointer"
                    />
                  </label>

                  {/* canDeleteInvoice */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-rose-700">{tr('চালান ডিলিট করার ক্ষমতা', 'Delete Invoices')}</div>
                      <div className="text-[11px] text-slate-500">{tr('সংরক্ষিত মেমু সরাসরি সিস্টেম থেকে মুছে ফেলা', 'Permanently delete saved invoices from system')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canDeleteInvoice}
                      onChange={() => handleTogglePerm('canDeleteInvoice')}
                      className="w-4 h-4 mt-0.5 accent-rose-600 cursor-pointer"
                    />
                  </label>

                  {/* canChangeDeal */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-slate-800">{tr('মেমুতে ডিল পরিবর্তন', 'Change Deal on Invoice')}</div>
                      <div className="text-[11px] text-slate-500">{tr('ভুলে অন্য নাম দেওয়া হলে মেমুতে ডিল বদলানো', 'Allow changing the deal/reference on an invoice')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canChangeDeal}
                      onChange={() => handleTogglePerm('canChangeDeal')}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Category 2: Stock & Challan */}
              <div className="bg-white rounded-lg border border-slate-300 p-4 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200 text-slate-800 font-bold text-xs">
                  <Truck className="w-4 h-4 text-emerald-600" />
                  <span>{tr('২. স্টক ও চালান ডেলিভারি (Inventory)', '2. Stock & Challan Delivery')}</span>
                </div>

                <div className="space-y-2.5">
                  {/* canAccessStock */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-slate-800">{tr('স্টক ও চালান মেনু অ্যাক্সেস', 'Access Stock & Challan')}</div>
                      <div className="text-[11px] text-slate-500">{tr('Stock & Challan মেনু ও গোডাউন স্টক দেখা', 'Access Stock & Challan tab and view warehouse stock')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canAccessStock}
                      onChange={() => handleTogglePerm('canAccessStock')}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 cursor-pointer"
                    />
                  </label>

                  {/* canDispatchDelivery */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-slate-800">{tr('চালান ডেলিভারি পাঠানো', 'Dispatch Delivery')}</div>
                      <div className="text-[11px] text-slate-500">{tr('ভেঙ্গে ট্রিপ বা ফুল চালান ডেলিভারি ও স্টক আউট', 'Send partial trip or full challan deliveries & stock out')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canDispatchDelivery}
                      onChange={() => handleTogglePerm('canDispatchDelivery')}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 cursor-pointer"
                    />
                  </label>

                  {/* canStockIn */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-slate-800">{tr('ভেন্ডর স্টক ইন (ক্রয়)', 'Vendor Stock In (Purchase)')}</div>
                      <div className="text-[11px] text-slate-500">{tr('চালান ও রেফারেন্স নম্বর সহ মাল ইনপুট ও স্টক বৃদ্ধি', 'Enter purchases with challan ref and increase stock')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canStockIn}
                      onChange={() => handleTogglePerm('canStockIn')}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 cursor-pointer"
                    />
                  </label>

                  {/* canDeletePendingChallan */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-rose-700">{tr('পেন্ডিং চালান ডিলিট করা', 'Delete Pending Challans')}</div>
                      <div className="text-[11px] text-slate-500">{tr('পেন্ডিং বা আংশিক ডেলিভারি চালান সরাসরি মুছে ফেলার অনুমতি', 'Permission to delete pending or partial delivery challans')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(staffPerms.canDeletePendingChallan)}
                      onChange={() => handleTogglePerm('canDeletePendingChallan')}
                      className="w-4 h-4 mt-0.5 accent-rose-600 cursor-pointer"
                    />
                  </label>

                  {/* canDeleteDeliveryChallan */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-rose-700">{tr('ডেলিভারি চালান ইতিহাস ডিলিট করা', 'Delete Delivery History')}</div>
                      <div className="text-[11px] text-slate-500">{tr('ডেলিভারি চালান ও ট্রিপ ইতিহাস তালিকা থেকে চালান মুছে ফেলার অনুমতি', 'Permission to delete challans from delivery trip history')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(staffPerms.canDeleteDeliveryChallan)}
                      onChange={() => handleTogglePerm('canDeleteDeliveryChallan')}
                      className="w-4 h-4 mt-0.5 accent-rose-600 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Category 3: Customer & Catalog */}
              <div className="bg-white rounded-lg border border-slate-300 p-4 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200 text-slate-800 font-bold text-xs">
                  <Users className="w-4 h-4 text-emerald-600" />
                  <span>{tr('৩. গ্রাহক ও পণ্য ব্যবস্থাপনা', '3. Customer & Product Management')}</span>
                </div>

                <div className="space-y-2.5">
                  {/* canManageCustomers */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-slate-800">{tr('গ্রাহক যোগ ও এডিট', 'Add & Edit Customers')}</div>
                      <div className="text-[11px] text-slate-500">{tr('নতুন গ্রাহক তৈরি ও ফোন/ঠিকানা আপডেট', 'Create customers and update phone/address')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canManageCustomers}
                      onChange={() => handleTogglePerm('canManageCustomers')}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 cursor-pointer"
                    />
                  </label>

                  {/* canDeleteCustomers */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-rose-700">{tr('গ্রাহক ডিলিট করা', 'Delete Customers')}</div>
                      <div className="text-[11px] text-slate-500">{tr('গ্রাহকের প্রোফাইল সরাসরি মুছে ফেলার ক্ষমতা', 'Ability to permanently delete customer profiles')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canDeleteCustomers}
                      onChange={() => handleTogglePerm('canDeleteCustomers')}
                      className="w-4 h-4 mt-0.5 accent-rose-600 cursor-pointer"
                    />
                  </label>

                  {/* canManageProducts */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-slate-800">{tr('পণ্য ও বিক্রয় দর পরিবর্তন', 'Manage Products & Rates')}</div>
                      <div className="text-[11px] text-slate-500">{tr('পণ্য ক্যাটালগে নতুন পণ্য যুক্ত ও রেট বদলানো', 'Add products to catalog and modify rates')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canManageProducts}
                      onChange={() => handleTogglePerm('canManageProducts')}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Category 4: Accounts & Reports */}
              <div className="bg-white rounded-lg border border-slate-300 p-4 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200 text-slate-800 font-bold text-xs">
                  <Briefcase className="w-4 h-4 text-emerald-600" />
                  <span>{tr('৪. আর্থিক হিসাব ও রিপোর্ট', '4. Accounts & Reports')}</span>
                </div>

                <div className="space-y-2.5">
                  {/* canRecordPayment */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-slate-800">{tr('বাকি টাকা জমা নেওয়া', 'Record Due Payments')}</div>
                      <div className="text-[11px] text-slate-500">{tr('Pay Receipt ও মানি রিসিট প্রিন্ট করার ক্ষমতা', 'Receive payments & print money receipts')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canRecordPayment}
                      onChange={() => handleTogglePerm('canRecordPayment')}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 cursor-pointer"
                    />
                  </label>

                  {/* canManageExpenses */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-slate-800">{tr('আয়-ব্যয় খরচ এন্ট্রি', 'Income & Expense Entry')}</div>
                      <div className="text-[11px] text-slate-500">{tr('দোকানের দৈনিক খরচ ও অন্যান্য আয়ের হিসাব', 'Record daily shop expenses and other income')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canManageExpenses}
                      onChange={() => handleTogglePerm('canManageExpenses')}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 cursor-pointer"
                    />
                  </label>

                  {/* canViewReports */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-slate-800">{tr('বিক্রয় রিপোর্ট দেখা', 'View Sales Reports')}</div>
                      <div className="text-[11px] text-slate-500">{tr('Daily Sales, Date-wise ও Dealer রিপোর্ট ভিউ', 'View Daily Sales, Date-wise, and Dealer reports')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canViewReports}
                      onChange={() => handleTogglePerm('canViewReports')}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Category 5: Security & Settings */}
              <div className="bg-white rounded-lg border border-slate-300 p-4 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200 text-slate-800 font-bold text-xs">
                  <Lock className="w-4 h-4 text-emerald-600" />
                  <span>{tr('৫. সিস্টেম সেটিংস ও ডাটা', '5. System Settings & Data')}</span>
                </div>

                <div className="space-y-2.5">
                  {/* canAccessSettings */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-slate-800">{tr('দোকান সেটিংস অ্যাক্সেস', 'Access Shop Settings')}</div>
                      <div className="text-[11px] text-slate-500">{tr('শপের নাম, ঠিকানা, মোবাইল, বিশেষ দ্রষ্টব্য ও লোগো বদলানো', 'Edit shop name, address, phone, note, and logo')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canAccessSettings}
                      onChange={() => handleTogglePerm('canAccessSettings')}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 cursor-pointer"
                    />
                  </label>

                  {/* canSendSms */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-sky-800">{tr('SMS পাঠানো ও হিস্ট্রি দেখা (Send SMS)', 'Send SMS & View History')}</div>
                      <div className="text-[11px] text-slate-500">{tr('ইনভয়েস, জমা ও বকেয়া SMS পাঠানো ও SMS Center দেখা', 'Send invoice/payment/due SMS & view SMS Center')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canSendSms !== false}
                      onChange={() => handleTogglePerm('canSendSms')}
                      className="w-4 h-4 mt-0.5 accent-sky-600 cursor-pointer"
                    />
                  </label>

                  {/* canManageSmsSettings */}
                  <label className="flex items-start justify-between gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition">
                    <div>
                      <div className="font-bold text-slate-800">{tr('SMS গেটওয়ে সেটিংস ও ব্যালেন্স', 'SMS Gateway Settings & Balance')}</div>
                      <div className="text-[11px] text-slate-500">{tr('SMS প্রোভাইডার ও গেটওয়ে কনফিগারেশন পরিবর্তন করা', 'Modify SMS provider and gateway configuration')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={staffPerms.canManageSmsSettings === true}
                      onChange={() => handleTogglePerm('canManageSmsSettings')}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Bottom Save Bar */}
            <div className="bg-slate-50 rounded-lg border border-slate-200 p-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <span className="text-slate-600 text-xs font-semibold">
                {tr('যেকোনো পারমিশন পরিবর্তন করার পর ডানপাশের বাটনে ক্লিক করে সংরক্ষণ করুন।', 'After changing any permission, click the button on the right to save.')}
              </span>
              <button
                type="button"
                onClick={handleSavePerms}
                className="px-5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-bold text-xs shadow-xs transition cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                {tr('পারমিশন সংরক্ষণ করুন (Save All Permissions)', 'Save All Permissions')}
              </button>
            </div>
          </div>
        )}

        {/* ================= 3.5 SMS & API CONTROL SUBTAB ================= */}
        {activeSubTab === 'sms_api' && (
          <AdminSmsApiPanel
            currentUser={currentUser}
            shop={shop}
            smsSettings={smsSettings}
            onUpdateSmsSettings={onUpdateSmsSettings}
            onSmsLogsUpdated={onDataChanged}
            onOpenSmsCenter={onOpenSmsCenter}
          />
        )}

        {/* ================= 4. GLOBAL SCROLLING NOTICE LINE SUBTAB ================= */}
        {activeSubTab === 'notice' && (
          <div className="space-y-4 max-w-4xl mx-auto">
            {noticeStatusMsg && (
              <div
                className={`p-3 rounded-lg border font-semibold text-xs flex items-center justify-between ${
                  noticeStatusMsg.startsWith('❌')
                    ? 'bg-rose-50 border-rose-300 text-rose-800'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                }`}
              >
                <span>{noticeStatusMsg}</span>
                <button
                  type="button"
                  onClick={() => setNoticeStatusMsg('')}
                  className="text-xs font-bold px-2 py-0.5 rounded hover:bg-black/5 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            <div className="bg-white rounded-lg border border-slate-300 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-amber-600" />
                    {tr('সকল ইউজারের জন্য স্ক্রল নোটিশ লাইন (Broadcast Notice Ticker)', 'Broadcast Notice Ticker for All Users')}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {tr(
                      'এখানে দেওয়া মেসেজটি সাথে সাথে সব স্টাফ ও এডমিন ইউজারের স্ক্রিনের উপরে চলমান নোটিশ হিসেবে দেখা যাবে। ইচ্ছামত ON বা OFF রাখতে পারবেন।',
                      'Messages set here appear immediately as a scrolling banner at the top for all staff and admin users. Toggle ON or OFF anytime.'
                    )}
                  </p>
                </div>

                {/* Big ON / OFF Toggle Button */}
                <button
                  type="button"
                  onClick={handleToggleNoticeEnabled}
                  className={`px-4 py-2 rounded-lg font-bold text-xs flex items-center gap-2 cursor-pointer transition shadow-xs shrink-0 border ${
                    noticeEnabled
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-700'
                      : 'bg-slate-200 hover:bg-slate-300 text-slate-800 border-slate-300'
                  }`}
                >
                  <Power className="w-4 h-4" />
                  <span>{noticeEnabled ? tr('চালু আছে (ON)', 'Active (ON)') : tr('বন্ধ আছে (OFF)', 'Inactive (OFF)')}</span>
                </button>
              </div>

              <form onSubmit={handleSaveNoticeMessage} className="space-y-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    {tr('নোটিশ মেসেজ লিখুন (Notice Text):', 'Notice Message (Notice Text):')}
                  </label>
                  <textarea
                    rows={3}
                    value={noticeMessage}
                    onChange={(e) => setNoticeMessage(e.target.value)}
                    placeholder={tr(
                      'উদাহরণ: আজ বিকাল ৫টার পর স্টক গণনা করা হবে, সবাই সময়মতো চালান এন্ট্রি সম্পন্ন করুন...',
                      'e.g. Stock count starts after 5 PM today, please complete all challan entries on time...'
                    )}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 text-xs sm:text-sm focus:bg-white focus:border-amber-600 focus:outline-hidden"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-slate-500">
                    {propNotice?.updatedAt && (
                      <span>
                        {tr('সর্বশেষ আপডেট:', 'Last updated:')} <strong>{propNotice.updatedAt}</strong>
                        {propNotice.updatedBy ? ` (${propNotice.updatedBy})` : ''}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNoticeMessage('');
                        if (noticeEnabled) {
                          setNoticeEnabled(false);
                          publishNotice(
                            false,
                            '',
                            tr('নোটিশ মুছে ফেলে OFF করা হয়েছে।', 'Notice cleared and turned OFF.')
                          );
                        }
                      }}
                      className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-semibold cursor-pointer transition"
                    >
                      {tr('মেসেজ মুছুন', 'Clear Message')}
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded font-bold cursor-pointer transition shadow-xs flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      {tr('সেভ ও প্রকাশ করুন (Save & Broadcast)', 'Save & Broadcast')}
                    </button>
                  </div>
                </div>
              </form>

              {/* Live Preview Box */}
              <div className="pt-3 border-t border-slate-200 space-y-1.5">
                <span className="block text-[11px] font-bold text-slate-600">
                  {tr('লাইভ প্রিভিউ (ইউজাররা যেভাবে দেখবে):', 'Live Preview (As Users See It):')}
                </span>
                {noticeEnabled && noticeMessage.trim() ? (
                  <div className="bg-amber-400 text-slate-950 border border-amber-500 rounded flex items-center h-8 text-xs font-bold overflow-hidden">
                    <div className="bg-rose-700 text-white px-2.5 h-full flex items-center gap-1.5 shrink-0 z-10">
                      <Megaphone className="w-3.5 h-3.5 animate-pulse" />
                      <span>{tr('নোটিশ', 'Notice')}</span>
                    </div>
                    <div className="notice-marquee-wrapper flex-1 h-full flex items-center">
                      <span className="notice-marquee-track px-4">{noticeMessage}</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-100 border border-dashed border-slate-300 rounded p-2.5 text-center text-slate-500 text-xs">
                    {noticeEnabled
                      ? tr('মেসেজ লিখুন — প্রিভিউ এখানে দেখা যাবে', 'Enter a message — preview will appear here')
                      : tr('নোটিশ লাইন বর্তমানে বন্ধ (OFF) আছে। চালু করতে উপরে ON বাটনে চাপুন।', 'Notice ticker is currently OFF. Click ON above to enable.')}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= 4.5 CONTACTS & SERVICE EXPIRY MESSAGE SUBTAB ================= */}
        {activeSubTab === 'contacts' && (
          <div className="space-y-4 max-w-4xl mx-auto">
            {contactStatusMsg && (
              <div className="p-3 rounded-lg border font-semibold text-xs flex items-center justify-between bg-emerald-50 border-emerald-300 text-emerald-800">
                <span>{contactStatusMsg}</span>
                <button
                  type="button"
                  onClick={() => setContactStatusMsg('')}
                  className="text-xs font-bold px-2 py-0.5 rounded hover:bg-black/5 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            <div className="bg-white rounded-lg border border-slate-300 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="pb-3 border-b border-slate-200">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Phone className="w-4 h-4 text-amber-600" />
                  {tr('ড্যাশবোর্ড Contacts ও সার্ভার মেয়াদ মেসেজ (Admin Controlled)', 'Dashboard Contacts & Service Expiry Message (Admin Controlled)')}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {tr(
                    'ড্যাশবোর্ডের উপরে থাকা "Contacts" অপশনের ভেতরে সব ইউজার (Admin ও Staff) এই তথ্য ও এডমিন মেসেজ দেখতে পাবে।',
                    'All users (Admin & Staff) will see these contact details and admin message under the Dashboard "Contacts" popup.'
                  )}
                </p>
              </div>

              <form onSubmit={handleSaveContacts} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">{tr('কোম্পানির নাম (Company):', 'Company Name:')}</label>
                    <input
                      type="text"
                      value={contactCompany}
                      onChange={(e) => setContactCompany(e.target.value)}
                      placeholder="Os Technology"
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-bold focus:bg-white focus:border-amber-600"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">{tr('মোবাইল / হোয়াটসঅ্যাপ (Mobile):', 'Mobile / WhatsApp:')}</label>
                    <input
                      type="text"
                      value={contactPhones}
                      onChange={(e) => setContactPhones(e.target.value)}
                      placeholder="01732-970999/01682539640(whatsapp)"
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-mono font-semibold focus:bg-white focus:border-amber-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    {tr('এডমিন থেকে সার্ভিস মেয়াদ / সার্ভার ফি মেসেজ (Message):', 'Service Validity / Server Fee Message from Admin:')}
                  </label>
                  <textarea
                    rows={3}
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    placeholder={defaultContactsInfo.serviceMessage}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 text-xs sm:text-sm focus:bg-white focus:border-amber-600 focus:outline-hidden"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setContactCompany(defaultContactsInfo.companyName);
                      setContactPhones(defaultContactsInfo.phones);
                      setContactMessage(defaultContactsInfo.serviceMessage);
                    }}
                    className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-semibold cursor-pointer transition"
                  >
                    {tr('ডিফল্ট টেক্সট বসান', 'Restore Default Text')}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded font-bold cursor-pointer transition shadow-xs flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    {tr('সংরক্ষণ ও প্রকাশ করুন (Save & Publish)', 'Save & Publish')}
                  </button>
                </div>
              </form>

              <div className="pt-3 border-t border-slate-200 space-y-2">
                <span className="block text-[11px] font-bold text-slate-600">
                  {tr('ড্যাশবোর্ড Contacts প্রিভিউ:', 'Dashboard Contacts Preview:')}
                </span>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
                  <div className="font-bold text-sm text-slate-900">{contactCompany || defaultContactsInfo.companyName}</div>
                  <div className="font-mono font-semibold text-slate-700">
                    {tr('মোবাইল:', 'Mobile:')} {contactPhones || defaultContactsInfo.phones}
                  </div>
                  {contactMessage.trim() && (
                    <div className="bg-amber-50 border border-amber-300 rounded p-2.5 text-rose-800 font-bold">
                      "{contactMessage}"
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= 4.8 ADMIN SHOP & PRINT SETTINGS SUBTAB ================= */}
        {activeSubTab === 'shop_print' && (
          <div className="space-y-4 max-w-4xl mx-auto">
            {shopSaveStatusMsg && (
              <div className="p-3 rounded-lg border font-semibold text-xs flex items-center justify-between bg-emerald-50 border-emerald-300 text-emerald-800">
                <span>{shopSaveStatusMsg}</span>
                <button
                  type="button"
                  onClick={() => setShopSaveStatusMsg('')}
                  className="text-xs font-bold px-2 py-0.5 rounded hover:bg-black/5 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            <form onSubmit={handleAdminSaveShopConfig} className="bg-white rounded-lg border border-slate-300 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="pb-3 border-b border-slate-200">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Building className="w-4 h-4 text-emerald-700" />
                  {tr('শপ প্রোফাইল ও প্রিন্ট কন্ট্রোল (Admin Full Settings)', 'Shop Profile & Print Control (Admin Full Settings)')}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {tr(
                    'সাধারণ ইউজাররা কেবল শপের নাম, ঠিকানা, মোবাইল, বিশেষ দ্রষ্টব্য ও লোগো পরিবর্তন করতে পারবে। Web/Email, ফুটার লেখা ও শুরু ইনভয়েস নম্বর শুধুমাত্র এই এডমিন প্যানেল থেকে নিয়ন্ত্রিত হবে। Prepared by নাম এখন থেকে লগইন করা ইউজার অনুযায়ী অটোমেটিক সেট হবে।',
                    'Staff users can only edit Shop Name, Address, Phone, Special Note, and Logo. Web/Email, Footer Text, and Starting Invoice No are strictly controlled from this Admin panel. Prepared by is now set automatically from the logged-in user.'
                  )}
                </p>
              </div>

              {/* Admin-Only Print & System Settings */}
              <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-4 space-y-3">
                <div className="font-bold text-xs text-amber-900 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-700" />
                  {tr('শুধুমাত্র এডমিন নিয়ন্ত্রিত প্রিন্ট ও সিস্টেম সেটিংস (Admin Only)', 'Admin-Only Print & System Settings')}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">{tr('Web / Email :', 'Web / Email:')}</label>
                    <input
                      type="text"
                      value={shopWebInput}
                      onChange={(e) => setShopWebInput(e.target.value)}
                      placeholder="Email: info@shop.com | Web: www.shop.com"
                      className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-slate-900 focus:border-amber-600 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      {tr('Prepared by (অটোমেটিক ইউজার নাম) :', 'Prepared by (Auto User Attribution):')}
                    </label>
                    <div className="w-full bg-emerald-50 border border-emerald-200 rounded px-3 py-1.5 text-emerald-900 text-xs flex items-center justify-between gap-2 min-h-[34px]">
                      <span>
                        {tr(
                          'ইনভয়েস, চালান ও পে রিসিপ্টে লগইনকৃত ইউজারের নাম অটো আসবে',
                          'Auto-filled from logged-in user on Invoices, Challans & Pay Receipts'
                        )}
                      </span>
                      <span className="font-mono font-bold text-emerald-800 shrink-0">
                        #{currentUser.name}#
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">{tr('ফুটার লেখা (প্রিন্টের একদম নিচে) :', 'Footer Text (Bottom of Printout):')}</label>
                    <input
                      type="text"
                      value={shopFooterInput}
                      onChange={(e) => setShopFooterInput(e.target.value)}
                      placeholder="Software developed by..."
                      className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-slate-900 focus:border-amber-600 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">{tr('শুরু ইনভয়েস নম্বর (Start Invoice No) :', 'Starting Invoice No:')}</label>
                    <input
                      type="text"
                      value={shopStartInvInput}
                      onChange={(e) => setShopStartInvInput(e.target.value)}
                      placeholder="e.g. 260001"
                      className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 font-mono text-slate-900 focus:border-amber-600 focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* Shop Profile Fields (also editable by admin) */}
              <div className="space-y-3 pt-1">
                <div className="font-bold text-xs text-slate-800">
                  {tr('সাধারণ শপ প্রোফাইল তথ্য (ইউজার ও এডমিন উভয়েই দেখতে/বদলাতে পারবে):', 'General Shop Profile Info (Editable by both Users & Admin):')}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">{tr('দোকানের নাম (Shop Name) : *', 'Shop Name: *')}</label>
                    <input
                      type="text"
                      value={shopNameInput}
                      onChange={(e) => setShopNameInput(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 font-bold text-slate-900 focus:border-emerald-600 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">{tr('মোবাইল নাম্বারসমূহ (Phones) :', 'Phone Numbers:')}</label>
                    <input
                      type="text"
                      value={shopPhonesInput}
                      onChange={(e) => setShopPhonesInput(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 font-mono text-slate-900 focus:border-emerald-600 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">{tr('ঠিকানা (Address) :', 'Address:')}</label>
                  <input
                    type="text"
                    value={shopAddressInput}
                    onChange={(e) => setShopAddressInput(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-slate-900 focus:border-emerald-600 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">{tr('বিশেষ দ্রষ্টব্য (শর্তাবলী) :', 'Special Note (Terms):')}</label>
                  <textarea
                    rows={3}
                    value={shopNoteInput}
                    onChange={(e) => setShopNoteInput(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-slate-900 resize-none leading-relaxed focus:border-emerald-600 focus:outline-hidden"
                  />
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <label className="block text-slate-700 font-semibold mb-2">{tr('দোকানের লোগো (Logo Image) :', 'Shop Logo:')}</label>
                  <div className="flex items-center gap-4">
                    {shopLogoInput ? (
                      <div className="relative border border-slate-300 rounded p-1 bg-slate-50 w-16 h-16 flex items-center justify-center">
                        <img src={shopLogoInput} alt="Logo" className="max-w-full max-h-full object-contain" />
                        <button
                          type="button"
                          onClick={() => setShopLogoInput('')}
                          className="absolute -top-1.5 -right-1.5 bg-rose-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ) : (
                      <div className="border border-dashed border-slate-300 rounded w-16 h-16 flex items-center justify-center text-slate-400 bg-slate-50 text-[10px]">
                        {tr('লোগো নেই', 'No logo')}
                      </div>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded font-semibold cursor-pointer transition shadow-xs text-xs">
                      <Upload className="w-3.5 h-3.5" />
                      {tr('লোগো ছবি বাছুন', 'Choose Logo Image')}
                      <input type="file" accept="image/*" onChange={handleAdminLogoUpload} className="hidden" />
                    </label>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded cursor-pointer transition shadow-xs flex items-center gap-2 text-xs"
                >
                  <Check className="w-4 h-4" />
                  {tr('সকল শপ ও প্রিন্ট সেটিংস সংরক্ষণ করুন', 'Save All Shop & Print Settings')}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ================= 5. DATA BACKUP, RESTORE & DELETE SUBTAB ================= */}
        {activeSubTab === 'data_control' && (
          <div className="space-y-4 max-w-5xl mx-auto">
            {(dataStatusMsg || dataErrorMsg) && (
              <div
                className={`p-3 rounded-lg border font-semibold text-xs flex items-center justify-between ${
                  dataErrorMsg
                    ? 'bg-rose-50 border-rose-300 text-rose-800'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                }`}
              >
                <span>{dataErrorMsg || dataStatusMsg}</span>
                <button
                  type="button"
                  onClick={() => {
                    setDataStatusMsg('');
                    setDataErrorMsg('');
                  }}
                  className="text-xs font-bold px-2 py-0.5 rounded hover:bg-black/5 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Backup & Restore Card */}
            <div className="bg-white rounded-lg border border-slate-300 p-4 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <Database className="w-4 h-4 text-emerald-700" />
                    {tr('সম্পূর্ণ ডাটা ব্যাকআপ ও রিস্টোর (Cloud + Local Backup & Restore)', 'Full Data Backup & Restore (Cloud + Local)')}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {tr(
                      'ব্যাকআপ রিস্টোর করলে স্বয়ংক্রিয়ভাবে ক্লাউড ডাটাবেসেও আপডেট হবে, যাতে সব ইউজার ও ডিভাইস সাথে সাথে আপডেট ডাটা পায়।',
                      'Restoring backup automatically updates the cloud database so all users and devices sync immediately.'
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={isDataBusy}
                  onClick={handleAdminExportBackup}
                  className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white rounded-lg font-bold cursor-pointer transition shadow-xs flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  {tr('সম্পূর্ণ ব্যাকআপ ডাউনলোড করুন (JSON)', 'Download Full Backup (JSON)')}
                </button>

                <label className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-bold cursor-pointer transition shadow-xs flex items-center gap-2">
                  <Upload className="w-4 h-4" />
                  {isDataBusy ? tr('প্রসেস হচ্ছে...', 'Processing...') : tr('ব্যাকআপ ফাইল থেকে রিস্টোর করুন', 'Restore from Backup File')}
                  <input
                    type="file"
                    accept=".json"
                    disabled={isDataBusy}
                    onChange={handleAdminRestoreBackup}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Report-Wise & Daily Transaction Reset Card */}
            <div className="bg-white rounded-lg border border-amber-300 p-4 shadow-xs space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-amber-200">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-amber-700" />
                    {tr('রিপোর্ট ও ট্রাঞ্জেকশান আলাদাভাবে রিসেট / ডিলেট (Report-Wise & Daily Transaction Reset)', 'Report-Wise & Daily Transaction Reset / Delete')}
                  </h3>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {tr(
                      'ডেইলি ট্রাঞ্জেকশান রিপোর্ট সহ প্রতিটি রিপোর্টের ডাটা আলাদাভাবে নির্দিষ্ট তারিখ অথবা সম্পূর্ণ রিসেট/ডিলেট করুন। যেকোনো ডিলিটে ক্লিক করলে ওয়ার্নিং মেসেজ আসবে।',
                      'Reset or delete each report individually (including Daily Transaction Report) by date range or all data. Clicking delete always shows a warning confirmation.'
                    )}
                  </p>
                </div>

                {/* Date Range Picker for Report Reset */}
                <div className="flex flex-wrap items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg p-2">
                  <Calendar className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-bold text-slate-700">{tr('থেকে:', 'From:')}</span>
                    <input
                      type="date"
                      value={reportResetFrom}
                      onChange={(e) => setReportResetFrom(e.target.value)}
                      className="bg-white border border-slate-300 rounded px-1.5 py-1 text-[11px] font-mono text-slate-800"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-bold text-slate-700">{tr('পর্যন্ত:', 'To:')}</span>
                    <input
                      type="date"
                      value={reportResetTo}
                      onChange={(e) => setReportResetTo(e.target.value)}
                      className="bg-white border border-slate-300 rounded px-1.5 py-1 text-[11px] font-mono text-slate-800"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPresetReportRange('today')}
                      className="px-2 py-1 bg-white hover:bg-amber-100 border border-amber-300 rounded text-[10px] font-bold text-amber-900 cursor-pointer"
                    >
                      {tr('আজকে', 'Today')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPresetReportRange('7days')}
                      className="px-2 py-1 bg-white hover:bg-amber-100 border border-amber-300 rounded text-[10px] font-bold text-amber-900 cursor-pointer"
                    >
                      {tr('৭ দিন', '7 Days')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPresetReportRange('month')}
                      className="px-2 py-1 bg-white hover:bg-amber-100 border border-amber-300 rounded text-[10px] font-bold text-amber-900 cursor-pointer"
                    >
                      {tr('এই মাস', 'This Month')}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {/* 1. Daily Transaction Report Reset */}
                <div className="p-3 rounded-lg border border-rose-200 bg-rose-50/40 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="font-bold text-slate-900 text-xs flex items-center justify-between gap-1">
                      <span>{tr('১. ডেইলি ট্রাঞ্জেকশান রিপোর্ট (Daily Transaction)', '1. Daily Transaction Report')}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      {tr(
                        `বিক্রয় চালান (${rangeInvoicesCount}), জমা রশিদ (${rangePaymentsCount}) এবং আয়-ব্যয় (${rangeTxnsCount}) সহ ডেইলি রিপোর্ট রিসেট।`,
                        `Reset daily report including Sales (${rangeInvoicesCount}), Receipts (${rangePaymentsCount}), and Income/Expense (${rangeTxnsCount}).`
                      )}
                    </p>
                    <div className="mt-1.5 text-[10px] font-mono font-bold text-rose-800 bg-rose-100/80 px-2 py-0.5 rounded inline-block">
                      {tr(`নির্বাচিত তারিখে: ${rangeDailyTotalCount} টি | মোট: ${invoices.length + allPaymentsList.length + allTxnsList.length} টি`, `In range: ${rangeDailyTotalCount} | Total: ${invoices.length + allPaymentsList.length + allTxnsList.length}`)}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={isDataBusy || rangeDailyTotalCount === 0}
                      onClick={() =>
                        openConfirmDeleteModal(
                          { kind: 'daily_range', fromDate: reportResetFrom, toDate: reportResetTo },
                          tr('⚠️ সতর্কতা! আপনি কি নিশ্চিত? (Daily Transaction Reset)', '⚠️ Warning! Are you sure? (Daily Transaction Reset)'),
                          tr(
                            `ডেইলি ট্রাঞ্জেকশান রিপোর্ট (${reportResetFrom} থেকে ${reportResetTo}) — মোট ${rangeDailyTotalCount} টি এন্ট্রি`,
                            `Daily Transaction Report (${reportResetFrom} to ${reportResetTo}) — Total ${rangeDailyTotalCount} entries`
                          ),
                          tr(
                            `সাবধান! ${reportResetFrom} থেকে ${reportResetTo} তারিখের মধ্যকার ${rangeInvoicesCount} টি বিক্রয় চালান, ${rangePaymentsCount} টি জমা রশিদ এবং ${rangeTxnsCount} টি আয়-ব্যয় এন্ট্রি স্থায়ীভাবে মুছে যাবে। আপনি কি নিশ্চিত (Are you sure)?`,
                            `Caution! Between ${reportResetFrom} and ${reportResetTo}, ${rangeInvoicesCount} sales invoices, ${rangePaymentsCount} pay receipts, and ${rangeTxnsCount} income/expense entries will be permanently deleted. Are you sure?`
                          ),
                          tr('হ্যাঁ, আমি নিশ্চিত — ডিলেট করুন', 'Yes, I am sure — Delete')
                        )
                      }
                      className="flex-1 px-2.5 py-1.5 bg-amber-700 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded font-bold text-[11px] cursor-pointer transition flex items-center justify-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      {tr('তারিখ অনুযায়ী ডিলেট', 'By Date')} ({rangeDailyTotalCount})
                    </button>
                    <button
                      type="button"
                      disabled={isDataBusy || invoices.length + allPaymentsList.length + allTxnsList.length === 0}
                      onClick={() =>
                        openConfirmDeleteModal(
                          { kind: 'collections', targets: ['invoices', 'payments', 'txns'] },
                          tr('⚠️ সতর্কতা! সকল ডেইলি ট্রাঞ্জেকশান রিসেট', '⚠️ Warning! Reset All Daily Transactions'),
                          tr(
                            `সকল তারিখের ডেইলি ট্রাঞ্জেকশান (${invoices.length} চালান, ${allPaymentsList.length} জমা, ${allTxnsList.length} আয়-ব্যয়)`,
                            `All-time Daily Transactions (${invoices.length} Invoices, ${allPaymentsList.length} Receipts, ${allTxnsList.length} Txns)`
                          ),
                          tr(
                            'সাবধান! এর ফলে সকল তারিখের সমস্ত বিক্রয় চালান, টাকা জমার রশিদ এবং আয়-ব্যয় হিসাব স্থায়ীভাবে মুছে যাবে। কাস্টমার ও পণ্য তালিকা অক্ষুণ্ণ থাকবে। আপনি কি নিশ্চিত?',
                            'Caution! All sales invoices, pay receipts, and income/expense records across all dates will be permanently deleted. Customers and products will remain intact. Are you sure?'
                          ),
                          tr('হ্যাঁ, আমি নিশ্চিত — সব রিসেট করুন', 'Yes, I am sure — Reset All')
                        )
                      }
                      className="px-2.5 py-1.5 bg-rose-700 hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded font-bold text-[11px] cursor-pointer transition flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {tr('সব রিসেট', 'Reset All')}
                    </button>
                  </div>
                </div>

                {/* 2. Sales & Invoice Reports */}
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="font-bold text-slate-900 text-xs">{tr('২. সেলস ও চালান রিপোর্ট (Sales Reports)', '2. Sales & Invoice Reports')}</div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      {tr('তারিখভিত্তিক, পণ্যভিত্তিক, নগদ/বাকি ও ডিলারভিত্তিক সেলস রিপোর্টের মূল চালান ডাটা।', 'Core invoice data for date-wise, product-wise, cash/due & dealer sales reports.')}
                    </p>
                    <div className="mt-1.5 text-[10px] font-mono font-bold text-slate-700 bg-slate-200/70 px-2 py-0.5 rounded inline-block">
                      {tr(`নির্বাচিত তারিখে: ${rangeInvoicesCount} টি | মোট: ${invoices.length} টি`, `In range: ${rangeInvoicesCount} | Total: ${invoices.length}`)}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={isDataBusy || rangeInvoicesCount === 0}
                      onClick={() =>
                        openConfirmDeleteModal(
                          { kind: 'collection_range', target: 'invoices', fromDate: reportResetFrom, toDate: reportResetTo },
                          tr('⚠️ সতর্কতা! আপনি কি নিশ্চিত?', '⚠️ Warning! Are you sure?'),
                          tr(`বিক্রয় চালান (${reportResetFrom} থেকে ${reportResetTo}) — ${rangeInvoicesCount} টি`, `Sales Invoices (${reportResetFrom} to ${reportResetTo}) — ${rangeInvoicesCount}`),
                          tr(
                            `সাবধান! নির্বাচিত তারিখের ${rangeInvoicesCount} টি বিক্রয় চালান ও সংশ্লিষ্ট ডেলিভারি রেকর্ড স্থায়ীভাবে মুছে যাবে। আপনি কি নিশ্চিত?`,
                            `Caution! ${rangeInvoicesCount} sales invoices and related delivery records in the selected range will be permanently deleted. Are you sure?`
                          ),
                          tr('হ্যাঁ, আমি নিশ্চিত — ডিলেট করুন', 'Yes, I am sure — Delete')
                        )
                      }
                      className="flex-1 px-2.5 py-1.5 bg-amber-700 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded font-bold text-[11px] cursor-pointer transition flex items-center justify-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      {tr('তারিখ অনুযায়ী', 'By Date')} ({rangeInvoicesCount})
                    </button>
                    <button
                      type="button"
                      disabled={isDataBusy || invoices.length === 0}
                      onClick={() =>
                        openConfirmDeleteModal(
                          { kind: 'collections', targets: ['invoices'] },
                          tr('⚠️ সতর্কতা! সকল সেলস রিপোর্ট রিসেট', '⚠️ Warning! Reset All Sales Reports'),
                          tr(`সকল বিক্রয় চালান — ${invoices.length} টি`, `All Sales Invoices — ${invoices.length}`),
                          tr('সাবধান! সকল তারিখের সমস্ত বিক্রয় চালান ও সেলস রিপোর্টের ডাটা স্থায়ীভাবে মুছে যাবে। আপনি কি নিশ্চিত?', 'Caution! All sales invoices and sales report data across all dates will be permanently deleted. Are you sure?'),
                          tr('হ্যাঁ, আমি নিশ্চিত — সব মুছুন', 'Yes, I am sure — Delete All')
                        )
                      }
                      className="px-2.5 py-1.5 bg-rose-700 hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded font-bold text-[11px] cursor-pointer transition flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {tr('সব রিসেট', 'Reset All')}
                    </button>
                  </div>
                </div>

                {/* 3. Pay Receipts Report */}
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="font-bold text-slate-900 text-xs">{tr('৩. টাকা জমা ও কালেকশন রিপোর্ট (Payments)', '3. Pay Receipts & Collection Report')}</div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      {tr('কাস্টমার জমা রশিদ ও দৈনিক কালেকশন রিপোর্টের এন্ট্রি আলাদাভাবে রিসেট করুন।', 'Reset customer payment receipts and daily collection entries separately.')}
                    </p>
                    <div className="mt-1.5 text-[10px] font-mono font-bold text-slate-700 bg-slate-200/70 px-2 py-0.5 rounded inline-block">
                      {tr(`নির্বাচিত তারিখে: ${rangePaymentsCount} টি | মোট: ${allPaymentsList.length} টি`, `In range: ${rangePaymentsCount} | Total: ${allPaymentsList.length}`)}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={isDataBusy || rangePaymentsCount === 0}
                      onClick={() =>
                        openConfirmDeleteModal(
                          { kind: 'collection_range', target: 'payments', fromDate: reportResetFrom, toDate: reportResetTo },
                          tr('⚠️ সতর্কতা! আপনি কি নিশ্চিত?', '⚠️ Warning! Are you sure?'),
                          tr(`জমা রশিদ (${reportResetFrom} থেকে ${reportResetTo}) — ${rangePaymentsCount} টি`, `Pay Receipts (${reportResetFrom} to ${reportResetTo}) — ${rangePaymentsCount}`),
                          tr(`সাবধান! নির্বাচিত তারিখের ${rangePaymentsCount} টি টাকা জমার রশিদ স্থায়ীভাবে মুছে যাবে। আপনি কি নিশ্চিত?`, `Caution! ${rangePaymentsCount} payment receipts in the selected date range will be permanently deleted. Are you sure?`),
                          tr('হ্যাঁ, আমি নিশ্চিত — ডিলেট করুন', 'Yes, I am sure — Delete')
                        )
                      }
                      className="flex-1 px-2.5 py-1.5 bg-amber-700 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded font-bold text-[11px] cursor-pointer transition flex items-center justify-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      {tr('তারিখ অনুযায়ী', 'By Date')} ({rangePaymentsCount})
                    </button>
                    <button
                      type="button"
                      disabled={isDataBusy || allPaymentsList.length === 0}
                      onClick={() =>
                        openConfirmDeleteModal(
                          { kind: 'collections', targets: ['payments'] },
                          tr('⚠️ সতর্কতা! সকল জমা রশিদ রিসেট', '⚠️ Warning! Reset All Pay Receipts'),
                          tr(`সকল টাকা জমার রশিদ — ${allPaymentsList.length} টি`, `All Pay Receipts — ${allPaymentsList.length}`),
                          tr('সাবধান! সকল তারিখের সমস্ত জমা রশিদ স্থায়ীভাবে মুছে যাবে এবং কাস্টমারদের বকেয়া হিসাব পরিবর্তিত হবে। আপনি কি নিশ্চিত?', 'Caution! All payment receipts across all dates will be permanently deleted, affecting customer balances. Are you sure?'),
                          tr('হ্যাঁ, আমি নিশ্চিত — সব মুছুন', 'Yes, I am sure — Delete All')
                        )
                      }
                      className="px-2.5 py-1.5 bg-rose-700 hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded font-bold text-[11px] cursor-pointer transition flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {tr('সব রিসেট', 'Reset All')}
                    </button>
                  </div>
                </div>

                {/* 4. Income & Expense Report */}
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="font-bold text-slate-900 text-xs">{tr('৪. আয়-ব্যয় হিসাব রিপোর্ট (Income & Expense)', '4. Income & Expense Report')}</div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      {tr('দোকানের দৈনিক অন্যান্য আয় ও খরচের হিসাব নির্দিষ্ট তারিখ বা সম্পূর্ণ রিসেট করুন।', 'Reset daily shop other income and expense entries by date or all.')}
                    </p>
                    <div className="mt-1.5 text-[10px] font-mono font-bold text-slate-700 bg-slate-200/70 px-2 py-0.5 rounded inline-block">
                      {tr(`নির্বাচিত তারিখে: ${rangeTxnsCount} টি | মোট: ${allTxnsList.length} টি`, `In range: ${rangeTxnsCount} | Total: ${allTxnsList.length}`)}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={isDataBusy || rangeTxnsCount === 0}
                      onClick={() =>
                        openConfirmDeleteModal(
                          { kind: 'collection_range', target: 'txns', fromDate: reportResetFrom, toDate: reportResetTo },
                          tr('⚠️ সতর্কতা! আপনি কি নিশ্চিত?', '⚠️ Warning! Are you sure?'),
                          tr(`আয়-ব্যয় হিসাব (${reportResetFrom} থেকে ${reportResetTo}) — ${rangeTxnsCount} টি`, `Income/Expense (${reportResetFrom} to ${reportResetTo}) — ${rangeTxnsCount}`),
                          tr(`সাবধান! নির্বাচিত তারিখের ${rangeTxnsCount} টি আয়-ব্যয় এন্ট্রি স্থায়ীভাবে মুছে যাবে। আপনি কি নিশ্চিত?`, `Caution! ${rangeTxnsCount} income/expense entries in the selected range will be permanently deleted. Are you sure?`),
                          tr('হ্যাঁ, আমি নিশ্চিত — ডিলেট করুন', 'Yes, I am sure — Delete')
                        )
                      }
                      className="flex-1 px-2.5 py-1.5 bg-amber-700 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded font-bold text-[11px] cursor-pointer transition flex items-center justify-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      {tr('তারিখ অনুযায়ী', 'By Date')} ({rangeTxnsCount})
                    </button>
                    <button
                      type="button"
                      disabled={isDataBusy || allTxnsList.length === 0}
                      onClick={() =>
                        openConfirmDeleteModal(
                          { kind: 'collections', targets: ['txns'] },
                          tr('⚠️ সতর্কতা! সকল আয়-ব্যয় রিসেট', '⚠️ Warning! Reset All Income/Expense'),
                          tr(`সকল আয়-ব্যয় হিসাব — ${allTxnsList.length} টি`, `All Income/Expense — ${allTxnsList.length}`),
                          tr('সাবধান! সকল তারিখের সমস্ত আয়-ব্যয় এন্ট্রি স্থায়ীভাবে মুছে যাবে। আপনি কি নিশ্চিত?', 'Caution! All income and expense entries across all dates will be permanently deleted. Are you sure?'),
                          tr('হ্যাঁ, আমি নিশ্চিত — সব মুছুন', 'Yes, I am sure — Delete All')
                        )
                      }
                      className="px-2.5 py-1.5 bg-rose-700 hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded font-bold text-[11px] cursor-pointer transition flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {tr('সব রিসেট', 'Reset All')}
                    </button>
                  </div>
                </div>

                {/* 5. Stock Report Balance Reset & Stock-In/Delivery */}
                <div className="p-3 rounded-lg border border-indigo-200 bg-indigo-50/40 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="font-bold text-slate-900 text-xs">{tr('৫. স্টক রিপোর্ট ও গোডাউন রিসেট (Stock Report)', '5. Stock Report & Inventory Reset')}</div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      {tr(
                        `পণ্য তালিকা (${allProductsList.length} টি) অক্ষুণ্ণ রেখে সকল পণ্যের স্টক ০ করুন অথবা স্টক-ইন/ডেলিভারি মুছুন।`,
                        `Reset all product stock to 0 while keeping product list (${allProductsList.length}), or delete Stock-In/Delivery records.`
                      )}
                    </p>
                    <div className="mt-1.5 text-[10px] font-mono font-bold text-indigo-900 bg-indigo-100/80 px-2 py-0.5 rounded inline-block">
                      {tr(`স্টক-ইন: ${rangeStockInCount}/${allStockInList.length} | ডেলিভারি: ${rangeDeliveriesCount}/${allDeliveriesList.length}`, `Stock-In: ${rangeStockInCount}/${allStockInList.length} | Deliv: ${rangeDeliveriesCount}/${allDeliveriesList.length}`)}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={isDataBusy || allProductsList.length === 0}
                      onClick={() =>
                        openConfirmDeleteModal(
                          { kind: 'reset_stock_zero' },
                          tr('⚠️ সতর্কতা! সকল স্টক ব্যালেন্স ০ রিসেট', '⚠️ Warning! Reset All Stock Balance to 0'),
                          tr(`${allProductsList.length} টি পণ্যের বর্তমান স্টক (Box / Piece / Sft) = ০`, `Current Stock (Box / Piece / Sft) = 0 for ${allProductsList.length} products`),
                          tr(
                            `সাবধান! এর ফলে সকল ${allProductsList.length} টি পণ্যের বর্তমান স্টক পরিমাণ ০ হয়ে যাবে, তবে পণ্যের নাম, কোড ও রেট অক্ষুণ্ণ থাকবে। আপনি কি নিশ্চিত?`,
                            `Caution! Current stock quantities for all ${allProductsList.length} products will be set to 0 while keeping product names, codes, and rates intact. Are you sure?`
                          ),
                          tr('হ্যাঁ, আমি নিশ্চিত — স্টক ০ করুন', 'Yes, I am sure — Set Stock to 0')
                        )
                      }
                      className="w-full px-2.5 py-1.5 bg-indigo-700 hover:bg-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded font-bold text-[11px] cursor-pointer transition flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {tr('সব পণ্যের স্টক ০ রিসেট (পণ্য তালিকা থাকবে)', 'Reset All Stock to 0 (Keep Products)')}
                    </button>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={isDataBusy || rangeStockInCount === 0}
                        onClick={() =>
                          openConfirmDeleteModal(
                            { kind: 'collection_range', target: 'stockInRecords', fromDate: reportResetFrom, toDate: reportResetTo },
                            tr('⚠️ সতর্কতা! আপনি কি নিশ্চিত?', '⚠️ Warning! Are you sure?'),
                            tr(`স্টক-ইন রেকর্ড (${reportResetFrom} থেকে ${reportResetTo}) — ${rangeStockInCount} টি`, `Stock-In Records (${reportResetFrom} to ${reportResetTo}) — ${rangeStockInCount}`),
                            tr(`সাবধান! নির্বাচিত তারিখের ${rangeStockInCount} টি স্টক-ইন রেকর্ড স্থায়ীভাবে মুছে যাবে। আপনি কি নিশ্চিত?`, `Caution! ${rangeStockInCount} stock-in records in the selected range will be permanently deleted. Are you sure?`),
                            tr('হ্যাঁ, আমি নিশ্চিত — ডিলেট করুন', 'Yes, I am sure — Delete')
                          )
                        }
                        className="flex-1 px-2 py-1 bg-amber-700 hover:bg-amber-600 disabled:opacity-40 text-white rounded font-bold text-[10px] cursor-pointer transition"
                      >
                        {tr('স্টক-ইন ডিলেট', 'Del Stock-In')} ({rangeStockInCount})
                      </button>
                      <button
                        type="button"
                        disabled={isDataBusy || rangeDeliveriesCount === 0}
                        onClick={() =>
                          openConfirmDeleteModal(
                            { kind: 'collection_range', target: 'deliveryChallans', fromDate: reportResetFrom, toDate: reportResetTo },
                            tr('⚠️ সতর্কতা! আপনি কি নিশ্চিত?', '⚠️ Warning! Are you sure?'),
                            tr(`ডেলিভারি চালান (${reportResetFrom} থেকে ${reportResetTo}) — ${rangeDeliveriesCount} টি`, `Delivery Challans (${reportResetFrom} to ${reportResetTo}) — ${rangeDeliveriesCount}`),
                            tr(`সাবধান! নির্বাচিত তারিখের ${rangeDeliveriesCount} টি ডেলিভারি চালান রেকর্ড স্থায়ীভাবে মুছে যাবে। আপনি কি নিশ্চিত?`, `Caution! ${rangeDeliveriesCount} delivery challan records in the selected range will be permanently deleted. Are you sure?`),
                            tr('হ্যাঁ, আমি নিশ্চিত — ডিলেট করুন', 'Yes, I am sure — Delete')
                          )
                        }
                        className="flex-1 px-2 py-1 bg-amber-700 hover:bg-amber-600 disabled:opacity-40 text-white rounded font-bold text-[10px] cursor-pointer transition"
                      >
                        {tr('ডেলিভারি ডিলেট', 'Del Delivery')} ({rangeDeliveriesCount})
                      </button>
                    </div>
                  </div>
                </div>

                {/* 6. Customer Due & SMS Reports */}
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="font-bold text-slate-900 text-xs">{tr('৬. ক্রেতা বকেয়া, ডিলার ও SMS রিপোর্ট', '6. Customer Due, Dealers & SMS Report')}</div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      {tr('কাস্টমারের পূর্বের বাকি (Open Due) ০ করা, ডিলার ও তারিখভিত্তিক SMS লগ রিসেট করুন।', 'Reset customer Opening Due to 0, clear dealers or date-wise SMS logs.')}
                    </p>
                    <div className="mt-1.5 text-[10px] font-mono font-bold text-slate-700 bg-slate-200/70 px-2 py-0.5 rounded inline-block">
                      {tr(`গ্রাহক: ${customers.length} | ডিলার: ${dealers.length} | SMS: ${rangeSmsLogsCount}/${allSmsLogsList.length}`, `Cust: ${customers.length} | Deal: ${dealers.length} | SMS: ${rangeSmsLogsCount}/${allSmsLogsList.length}`)}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={isDataBusy || customers.length === 0}
                      onClick={() =>
                        openConfirmDeleteModal(
                          { kind: 'reset_customer_opendue' },
                          tr('⚠️ সতর্কতা! ক্রেতার পূর্বের বাকি ০ রিসেট', '⚠️ Warning! Reset Customer Opening Due to 0'),
                          tr(`সকল ${customers.length} জন কাস্টমারের পূর্বের বাকি (Open Due) = ০`, `Opening Due = 0 for all ${customers.length} customers`),
                          tr(
                            'সাবধান! এর ফলে সকল কাস্টমারের প্রোফাইলে থাকা পূর্বের বাকি (Opening Due) ০ হয়ে যাবে (চালানের বাকি অক্ষুণ্ণ থাকবে)। আপনি কি নিশ্চিত?',
                            'Caution! Opening Due on all customer profiles will be set to 0 (invoice dues remain intact). Are you sure?'
                          ),
                          tr('হ্যাঁ, আমি নিশ্চিত — বাকি ০ করুন', 'Yes, I am sure — Set Due to 0')
                        )
                      }
                      className="w-full px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded font-bold text-[11px] cursor-pointer transition flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {tr('সকল কাস্টমারের পূর্বের বাকি ০ রিসেট', 'Reset All Customer Opening Due to 0')}
                    </button>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={isDataBusy || rangeSmsLogsCount === 0}
                        onClick={() =>
                          openConfirmDeleteModal(
                            { kind: 'collection_range', target: 'smsLogs', fromDate: reportResetFrom, toDate: reportResetTo },
                            tr('⚠️ সতর্কতা! আপনি কি নিশ্চিত?', '⚠️ Warning! Are you sure?'),
                            tr(`SMS লগ ও রিপোর্ট (${reportResetFrom} থেকে ${reportResetTo}) — ${rangeSmsLogsCount} টি`, `SMS Logs (${reportResetFrom} to ${reportResetTo}) — ${rangeSmsLogsCount}`),
                            tr(`সাবধান! নির্বাচিত তারিখের ${rangeSmsLogsCount} টি SMS রিপোর্ট লগ স্থায়ীভাবে মুছে যাবে। আপনি কি নিশ্চিত?`, `Caution! ${rangeSmsLogsCount} SMS log entries in the selected range will be permanently deleted. Are you sure?`),
                            tr('হ্যাঁ, আমি নিশ্চিত — ডিলেট করুন', 'Yes, I am sure — Delete')
                          )
                        }
                        className="flex-1 px-2 py-1 bg-amber-700 hover:bg-amber-600 disabled:opacity-40 text-white rounded font-bold text-[10px] cursor-pointer transition"
                      >
                        {tr('SMS লগ', 'SMS Logs')} ({rangeSmsLogsCount})
                      </button>
                      <button
                        type="button"
                        disabled={isDataBusy || dealers.length === 0}
                        onClick={() =>
                          openConfirmDeleteModal(
                            { kind: 'collections', targets: ['dealers'] },
                            tr('⚠️ সতর্কতা! সকল ডিলার তালিকা ডিলেট', '⚠️ Warning! Delete All Dealers'),
                            tr(`সকল ডিলার মাস্টার — ${dealers.length} টি`, `All Dealers — ${dealers.length}`),
                            tr(`সাবধান! সংরক্ষিত সকল ${dealers.length} জন ডিলার তালিকা স্থায়ীভাবে মুছে যাবে। আপনি কি নিশ্চিত?`, `Caution! All ${dealers.length} saved dealers will be permanently deleted. Are you sure?`),
                            tr('হ্যাঁ, আমি নিশ্চিত — ডিলেট করুন', 'Yes, I am sure — Delete')
                          )
                        }
                        className="flex-1 px-2 py-1 bg-rose-700 hover:bg-rose-600 disabled:opacity-40 text-white rounded font-bold text-[10px] cursor-pointer transition"
                      >
                        {tr('ডিলার', 'Dealers')} ({dealers.length})
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Selective & Full Data Delete Card */}
            <div className="bg-white rounded-lg border border-rose-300 p-4 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-rose-200">
                <div>
                  <h3 className="font-bold text-sm text-rose-800 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    {tr('সকল ডাটা আলাদাভাবে ও একসাথে ডিলিট কন্ট্রোল (Individual & Full Data Delete)', 'Individual & Full Data Delete Control')}
                  </h3>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {tr(
                      'প্রতিটি বিভাগের কার্ড থেকে সরাসরি আলাদাভাবে ডিলিট করুন অথবা টিক দিয়ে একসাথে একাধিক বিভাগ মুছে ফেলুন (ইউজার লগিন অক্ষুণ্ণ থাকবে)।',
                      'Delete each category individually from its card or check multiple boxes to delete together (user logins remain intact).'
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {deleteCatalogOptions.map((opt) => {
                  const isChecked = selectedDeleteTargets.includes(opt.key);
                  return (
                    <div
                      key={opt.key}
                      className={`p-3 rounded-lg border transition flex flex-col justify-between gap-2.5 ${
                        isChecked
                          ? 'bg-rose-50 border-rose-500 shadow-2xs'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <label className="flex items-start justify-between gap-2 cursor-pointer">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-xs">{opt.label}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</div>
                          <div className="mt-1 font-mono font-bold text-slate-700 text-[11px]">
                            {tr(`মোট রেকর্ড: ${opt.count} টি`, `Total Records: ${opt.count}`)}
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleDeleteTarget(opt.key)}
                          className="w-4 h-4 mt-0.5 accent-rose-600 cursor-pointer shrink-0"
                        />
                      </label>

                      <div className="pt-2 border-t border-slate-200/80 flex justify-end">
                        <button
                          type="button"
                          disabled={isDataBusy || opt.count === 0}
                          onClick={() =>
                            openConfirmDeleteModal(
                              { kind: 'collections', targets: [opt.key] },
                              tr('⚠️ সতর্কতা! আপনি কি নিশ্চিত?', '⚠️ Warning! Are you sure?'),
                              tr(`${opt.label} — মোট ${opt.count} টি রেকর্ড`, `${opt.label} — ${opt.count} records`),
                              tr(
                                `সাবধান! আপনি "${opt.label}" বিভাগের সকল (${opt.count} টি) ডাটা স্থায়ীভাবে মুছে ফেলতে যাচ্ছেন। ডিলিট করলে এই তথ্য আর ফিরিয়ে আনা যাবে না (Are you sure?)।`,
                                `Caution! You are about to permanently delete all (${opt.count}) records in "${opt.label}". This cannot be undone. Are you sure?`
                              ),
                              tr('হ্যাঁ, আমি নিশ্চিত — ডিলেট করুন', 'Yes, I am sure — Delete')
                            )
                          }
                          className="px-2.5 py-1 bg-rose-100 hover:bg-rose-700 text-rose-800 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed border border-rose-300 rounded font-bold text-[11px] transition cursor-pointer inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          {tr('আলাদা ডিলেট', 'Delete Only')} ({opt.count})
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={selectedDeleteTargets.length === 0 || isDataBusy}
                  onClick={() => {
                    const labels = deleteCatalogOptions
                      .filter((o) => selectedDeleteTargets.includes(o.key))
                      .map((o) => `${o.label} (${o.count})`)
                      .join(', ');
                    openConfirmDeleteModal(
                      { kind: 'collections', targets: selectedDeleteTargets },
                      tr('⚠️ সতর্কতা! নির্বাচিত ডাটা স্থায়ীভাবে মুছে ফেলুন', '⚠️ Warning! Permanently Delete Selected Data'),
                      tr(`নির্বাচিত ${selectedDeleteTargets.length} টি বিভাগ: ${labels}`, `Selected ${selectedDeleteTargets.length} categories: ${labels}`),
                      tr(
                        `সাবধান! আপনি নির্বাচিত ${selectedDeleteTargets.length} টি বিভাগের সকল ডাটা স্থায়ীভাবে মুছে ফেলতে যাচ্ছেন। এই কাজটি আর ফিরিয়ে আনা যাবে না (Are you sure?)।`,
                        `Caution! You are about to permanently delete all data in the ${selectedDeleteTargets.length} selected categories. This cannot be undone. Are you sure?`
                      ),
                      tr('হ্যাঁ, আমি নিশ্চিত — নির্বাচিত ডাটা মুছুন', 'Yes, I am sure — Delete Selected')
                    );
                  }}
                  className="px-4 py-2.5 bg-amber-700 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg font-bold cursor-pointer transition flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  {tr(`নির্বাচিত ডাটা মুছুন (${selectedDeleteTargets.length})`, `Delete Selected (${selectedDeleteTargets.length})`)}
                </button>

                <button
                  type="button"
                  disabled={isDataBusy}
                  onClick={() =>
                    openConfirmDeleteModal(
                      { kind: 'collections', targets: ['all'] },
                      tr('⚠️ চরম সতর্কতা! সম্পূর্ণ ব্যবসার ডাটা মুছুন (Full Data Wipe)', '⚠️ Extreme Warning! Full Business Data Wipe'),
                      tr(
                        'সকল চালান, জমা রশিদ, আয়-ব্যয়, স্টক-ইন, ডেলিভারি, ক্রেতা, পণ্য, ডিলার ও SMS লগ',
                        'All Invoices, Receipts, Income/Expense, Stock-In, Deliveries, Customers, Products, Dealers & SMS Logs'
                      ),
                      tr(
                        'সাবধান! এর ফলে সকল চালান, জমা, আয়-ব্যয়, স্টক-ইন, ডেলিভারি চালান, ক্রেতা, পণ্য, ডিলার ও SMS লগ স্থায়ীভাবে মুছে যাবে। শুধুমাত্র ইউজার লগিন একাউন্ট থাকবে। আগে ব্যাকআপ ডাউনলোড করে নেওয়ার পরামর্শ দেওয়া হলো। আপনি কি নিশ্চিত?',
                        'Caution! This permanently wipes all invoices, receipts, income/expense, stock-in, deliveries, customers, products, dealers, and SMS logs. Only user accounts remain. Download a backup first. Are you sure?'
                      ),
                      tr('হ্যাঁ, আমি নিশ্চিত — সব মুছে ফেলুন', 'Yes, I am sure — Wipe Everything')
                    )
                  }
                  className="px-4 py-2.5 bg-rose-700 hover:bg-rose-600 disabled:opacity-40 text-white rounded-lg font-bold cursor-pointer transition flex items-center justify-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4" />
                  {tr('সকল ব্যবসার ডাটা মুছুন (Full Wipe)', 'Wipe All Business Data (Full Wipe)')}
                </button>
              </div>
            </div>

            {/* Pending Challans Single Delete Manager Card */}
            <div className="bg-white rounded-lg border border-amber-300 p-4 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-amber-200">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <Truck className="w-4 h-4 text-amber-600" />
                    {tr(
                      `পেন্ডিং চালান ডিলিট ম্যানেজার (Pending Challans) — ${pendingChallansList.length} টি`,
                      `Pending Challan Delete Manager — ${pendingChallansList.length}`
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {tr(
                      'যেসব চালান এখনো সম্পূর্ণ ডেলিভারি হয়নি (পেন্ডিং বা আংশিক ডেলিভারি), সেগুলো এখান থেকে সরাসরি এক-একটি করে ডিলিট করতে পারবেন।',
                      'Challans not yet fully delivered (pending or partial) can be deleted individually here.'
                    )}
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={pendingChallanSearch}
                    onChange={(e) => setPendingChallanSearch(e.target.value)}
                    placeholder={tr('চালান নং, গ্রাহক বা ফোন খুঁজুন...', 'Search challan no, customer or phone...')}
                    className="w-full bg-slate-50 border border-slate-300 rounded pl-8 pr-2 py-1.5 text-slate-800 text-xs"
                  />
                </div>
              </div>

              <div className="overflow-x-auto max-h-64 border border-slate-200 rounded">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="p-2 text-center w-20">{tr('চালান নং', 'Challan No')}</th>
                      <th className="p-2 w-24">{tr('তারিখ', 'Date')}</th>
                      <th className="p-2">{tr('গ্রাহকের নাম ও মোবাইল', 'Customer Name & Mobile')}</th>
                      <th className="p-2 text-center w-28">{tr('স্ট্যাটাস', 'Status')}</th>
                      <th className="p-2 text-right w-28">{tr('অবশিষ্ট বাকি', 'Remaining')}</th>
                      <th className="p-2 text-center w-24">{tr('অ্যাকশন', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pendingChallansList.map((inv) => {
                      const st = StorageService.getInvoiceDeliveryStatus(inv.no);
                      return (
                        <tr key={inv.no} className="hover:bg-slate-50">
                          <td className="p-2 text-center font-mono font-bold text-slate-900">#{inv.no}</td>
                          <td className="p-2 font-mono text-slate-600">{inv.date?.slice(0, 10)}</td>
                          <td className="p-2">
                            <div className="font-bold text-slate-800">{inv.custName}</div>
                            <div className="text-[10px] text-slate-500 font-mono">{inv.phone || inv.address || '—'}</div>
                          </td>
                          <td className="p-2 text-center">
                            {st.status === 'partial' ? (
                              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                                {tr('আংশিক ডেলিভারি', 'Partial Delivery')}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-bold">
                                {tr('পেন্ডিং', 'Pending')}
                              </span>
                            )}
                          </td>
                          <td className="p-2 text-right font-mono font-bold text-rose-700">
                            {st.remainingTotalBox}B / {st.remainingTotalPiece}P
                          </td>
                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => setPendingChallanDeleteTarget(inv)}
                              className="px-2.5 py-1 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-300 rounded font-bold transition cursor-pointer inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" />
                              {tr('ডিলিট', 'Delete')}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {pendingChallansList.length === 0 && (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-slate-400">
                          {tr('কোনো পেন্ডিং চালান নেই', 'No pending challans')}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Delivery Challan History Single Delete Manager Card */}
            <div className="bg-white rounded-lg border border-indigo-300 p-4 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-indigo-200">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-indigo-700" />
                    {tr(
                      `ডেলিভারি চালান ইতিহাস ডিলিট ম্যানেজার (Delivery Challans History) — ${deliveryChallansHistoryList.length} টি`,
                      `Delivery Challan History Delete Manager — ${deliveryChallansHistoryList.length}`
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {tr(
                      'ইতিপূর্বে ডেলিভারি হওয়া চালানগুলোর ইতিহাস এখান থেকে এক-একটি করে ডিলিট করতে পারবেন (ডিলিট করলে পণ্যের স্টক ও ইনভয়েস স্ট্যাটাস স্বয়ংক্রিয়ভাবে সমন্বয় হবে)।',
                      'Previously delivered challans can be deleted individually here (product stock and invoice status auto-adjust).'
                    )}
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={deliveryHistorySearch}
                    onChange={(e) => setDeliveryHistorySearch(e.target.value)}
                    placeholder={tr('চালান নং, ইনভয়েস, গ্রাহক বা গাড়ি...', 'Search challan, invoice, customer or vehicle...')}
                    className="w-full bg-slate-50 border border-slate-300 rounded pl-8 pr-2 py-1.5 text-slate-800 text-xs"
                  />
                </div>
              </div>

              <div className="overflow-x-auto max-h-64 border border-slate-200 rounded">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="p-2 text-center w-28">Challan No</th>
                      <th className="p-2 text-center w-20">Invoice</th>
                      <th className="p-2 w-28">{tr('তারিখ', 'Date')}</th>
                      <th className="p-2">{tr('গ্রাহকের নাম ও গাড়ি', 'Customer Name & Vehicle')}</th>
                      <th className="p-2 text-right w-32">{tr('ডেলিভারি পরিমাণ', 'Delivery Qty')}</th>
                      <th className="p-2 text-center w-24">{tr('অ্যাকশন', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {deliveryChallansHistoryList.map((ch) => {
                      const totBox = ch.items.reduce((s, it) => s + (it.box || 0), 0);
                      const totPc = ch.items.reduce((s, it) => s + (it.piece || 0), 0);
                      const totSft = ch.items.reduce((s, it) => s + (it.sft || 0), 0);
                      return (
                        <tr key={ch.id} className="hover:bg-slate-50">
                          <td className="p-2 text-center font-mono font-bold text-emerald-900">
                            {ch.outType === 'manual' || ch.invoiceNo === 0
                              ? ch.manualRefNo || ch.challanNo
                              : ch.challanNo}
                          </td>
                          <td className="p-2 text-center font-mono font-bold text-slate-700">
                            {ch.outType === 'manual' || ch.invoiceNo === 0 ? (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">
                                {tr('ম্যানুয়াল আউট', 'Manual Out')}
                              </span>
                            ) : (
                              `#${ch.invoiceNo}`
                            )}
                          </td>
                          <td className="p-2 font-mono text-slate-600">{ch.date?.slice(0, 16)}</td>
                          <td className="p-2">
                            <div className="font-bold text-slate-800">{ch.custName}</div>
                            <div className="text-[10px] text-slate-500">
                              {ch.vehicleNo || '—'} {ch.driverName && ch.driverName !== '—' ? `• ${ch.driverName}` : ''}
                            </div>
                          </td>
                          <td className="p-2 text-right font-mono font-bold text-emerald-800">
                            {totBox}B / {totPc}P
                            <span className="block text-[10px] text-slate-500 font-normal">({totSft.toFixed(2)} Sft)</span>
                          </td>
                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => setDeliveryHistoryDeleteTarget(ch)}
                              className="px-2.5 py-1 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-300 rounded font-bold transition cursor-pointer inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" />
                              {tr('ডিলিট', 'Delete')}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {deliveryChallansHistoryList.length === 0 && (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-slate-400">
                          {tr('কোনো ডেলিভারি চালান ইতিহাস নেই', 'No delivery challan history')}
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

      {/* Delete Confirmation Modal (In-App, No window.confirm) */}
      {deleteConfirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border-2 border-rose-400 overflow-hidden text-xs">
            <div className="bg-rose-900 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                <h3 className="font-bold text-sm">{deleteConfirmModal.title}</h3>
              </div>
              <button
                type="button"
                disabled={isDataBusy}
                onClick={() =>
                  setDeleteConfirmModal({
                    isOpen: false,
                    action: null,
                    title: '',
                    targetSummary: '',
                    description: '',
                  })
                }
                className="text-rose-200 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {deleteConfirmModal.targetSummary && (
                <div className="bg-rose-50 border border-rose-200 rounded-lg p-2.5 text-rose-950 font-bold">
                  {tr('টার্গেট:', 'Target:')} {deleteConfirmModal.targetSummary}
                </div>
              )}

              <p className="text-slate-700 leading-relaxed font-medium">
                {deleteConfirmModal.description}
              </p>

              <div className="bg-amber-50 border border-amber-300 rounded p-2.5 text-[11px] text-amber-900 font-semibold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  {tr(
                    'সতর্কবার্তা (Warning): ডিলিট বা রিসেট করার আগে প্রয়োজনে উপরের বাটন থেকে ব্যাকআপ (JSON) ডাউনলোড করে রাখুন। একবার মুছে ফেললে ডাটা আর ফেরত পাওয়া যাবে না।',
                    'Warning: Download a JSON backup before deleting or resetting if needed. Once deleted, data cannot be recovered.'
                  )}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  disabled={isDataBusy}
                  onClick={() =>
                    setDeleteConfirmModal({
                      isOpen: false,
                      action: null,
                      title: '',
                      targetSummary: '',
                      description: '',
                    })
                  }
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-semibold cursor-pointer transition"
                >
                  {tr('বাতিল করুন', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={isDataBusy}
                  onClick={executeConfirmedDelete}
                  className="px-4 py-2 bg-rose-700 hover:bg-rose-600 disabled:opacity-50 text-white rounded font-bold cursor-pointer transition flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {isDataBusy
                    ? tr('প্রসেস হচ্ছে...', 'Processing...')
                    : deleteConfirmModal.confirmBtnText || tr('হ্যাঁ, আমি নিশ্চিত — স্থায়ীভাবে মুছে ফেলুন', 'Yes, I am sure — Permanently Delete')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Single Pending Challan Delete Confirmation Modal */}
      {pendingChallanDeleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-rose-300 overflow-hidden text-xs">
            <div className="bg-rose-900 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-300" />
                <h3 className="font-bold text-sm">{tr('পেন্ডিং চালান ডিলিট নিশ্চিতকরণ', 'Confirm Pending Challan Delete')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingChallanDeleteTarget(null)}
                className="text-rose-200 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-slate-700 leading-relaxed font-medium">
                {tr('আপনি কি নিশ্চিতভাবে পেন্ডিং চালান', 'Are you sure you want to permanently delete pending challan')}{' '}
                <strong>#{pendingChallanDeleteTarget.no}</strong> ({tr('গ্রাহক:', 'Customer:')}{' '}
                <strong>{pendingChallanDeleteTarget.custName}</strong>) {tr('স্থায়ীভাবে মুছে ফেলতে চান?', '?')}
              </p>
              <div className="bg-amber-50 border border-amber-200 rounded p-2.5 text-[11px] text-amber-900">
                {tr(
                  'সতর্কতা: এটি ডিলিট করলে সংশ্লিষ্ট চালান এবং এর সাথে যুক্ত পেন্ডিং ডেলিভারি রেকর্ড স্থায়ীভাবে মুছে যাবে।',
                  'Warning: Deleting this will permanently remove the invoice and its pending delivery records.'
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setPendingChallanDeleteTarget(null)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-semibold cursor-pointer transition"
                >
                  {tr('বাতিল করুন', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => executeDeleteSinglePendingChallan(pendingChallanDeleteTarget)}
                  className="px-4 py-2 bg-rose-700 hover:bg-rose-600 text-white rounded font-bold cursor-pointer transition flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {tr('হ্যাঁ, স্থায়ীভাবে মুছে ফেলুন', 'Yes, Delete Permanently')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Single Delivery Challan History Delete Confirmation Modal */}
      {deliveryHistoryDeleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-rose-300 overflow-hidden text-xs">
            <div className="bg-rose-900 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-300" />
                <h3 className="font-bold text-sm">{tr('ডেলিভারি চালান ইতিহাস ডিলিট নিশ্চিতকরণ', 'Confirm Delivery History Delete')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDeliveryHistoryDeleteTarget(null)}
                className="text-rose-200 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-slate-700 leading-relaxed font-medium">
                {tr('আপনি কি নিশ্চিতভাবে ডেলিভারি চালান', 'Are you sure you want to permanently delete delivery challan')}{' '}
                <strong>{deliveryHistoryDeleteTarget.challanNo}</strong> ({tr('ইনভয়েস', 'Invoice')}{' '}
                <strong>#{deliveryHistoryDeleteTarget.invoiceNo}</strong>, {tr('গ্রাহক:', 'Customer:')}{' '}
                <strong>{deliveryHistoryDeleteTarget.custName}</strong>){' '}
                {tr('ইতিহাস থেকে স্থায়ীভাবে মুছে ফেলতে চান?', 'from history?')}
              </p>
              <div className="bg-amber-50 border border-amber-200 rounded p-2.5 text-[11px] text-amber-900">
                {tr(
                  'সতর্কতা: এটি মুছে ফেললে এই চালানের ডেলিভারি করা পণ্যের স্টক পুনরায় গোডাউন স্টকে যোগ হবে এবং ইনভয়েসের ডেলিভারি স্ট্যাটাস আপডেট হবে।',
                  'Warning: Deleting this restores the dispatched quantities back to inventory stock and updates the invoice delivery status.'
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setDeliveryHistoryDeleteTarget(null)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-semibold cursor-pointer transition"
                >
                  {tr('বাতিল করুন', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => executeDeleteSingleDeliveryHistory(deliveryHistoryDeleteTarget)}
                  className="px-4 py-2 bg-rose-700 hover:bg-rose-600 text-white rounded font-bold cursor-pointer transition flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {tr('হ্যাঁ, স্থায়ীভাবে মুছে ফেলুন', 'Yes, Delete Permanently')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Batch Deal Rename Modal */}
      {renameModalOpen && targetDealForRename && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-300 overflow-hidden text-xs">
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-amber-400" />
                <h3 className="font-bold text-sm">{tr('ডিল একযোগে রিনেম করুন', 'Batch Rename Deal')}</h3>
              </div>
              <button
                onClick={() => setRenameModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-slate-600">
                {tr('আপনি', 'You are about to rename')}{' '}
                <strong>"{targetDealForRename.name}"</strong>{' '}
                {tr(
                  'ডিলটির নাম পরিবর্তন করতে যাচ্ছেন। এর ফলে সমস্ত পূর্বের চালানে স্বয়ংক্রিয়ভাবে নতুন নামটি বসে যাবে।',
                  '. All previous invoices with this deal will automatically update to the new name.'
                )}
              </p>

              <div>
                <label className="block text-slate-700 font-bold mb-1">{tr('নতুন ডিলের নাম:', 'New Deal Name:')}</label>
                <input
                  type="text"
                  value={newDealBatchName}
                  onChange={(e) => setNewDealBatchName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded px-3 py-2 text-slate-900 font-bold text-sm"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRenameModalOpen(false)}
                  className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-semibold transition"
                >
                  {tr('বাতিল', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={executeBatchRename}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded font-bold transition shadow-xs flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  {tr('সকল চালানে পরিবর্তন প্রয়োগ করুন', 'Apply Changes to All Invoices')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
