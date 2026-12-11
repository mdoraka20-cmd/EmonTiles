import React, { useState } from 'react';
import { ActiveTab, AppUser, NoticeBanner, ShopConfig, StaffPermissions } from '../types';
import { useLanguage, LangToggleButton } from '../contexts/LanguageContext';
import {
  FileText,
  Users,
  Package,
  Receipt,
  AlertCircle,
  TrendingUp,
  BarChart3,
  Settings,
  Database,
  LayoutDashboard,
  Building2,
  Calendar,
  Truck,
  ShieldCheck,
  User,
  Lock,
  LogOut,
  Menu,
  X,
  Megaphone,
  MessageSquare,
} from 'lucide-react';

interface HeaderToolbarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  shop: ShopConfig;
  currentDateStr: string;
  currentUser: AppUser;
  onOpenLoginModal: () => void;
  onLogout?: () => void;
  permissions?: StaffPermissions;
  notice?: NoticeBanner;
}

interface NavItem {
  id: ActiveTab;
  label: string;
  bangla: string;
  icon: React.ComponentType<{ className?: string }>;
  highlight?: boolean;
  permissionKey?: keyof StaffPermissions;
  adminOnly?: boolean;
}

export const HeaderToolbar: React.FC<HeaderToolbarProps> = ({
  activeTab,
  onTabChange,
  shop,
  currentDateStr,
  currentUser,
  onOpenLoginModal,
  onLogout,
  permissions,
  notice,
}) => {
  const { lang, tr } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const allNavItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', bangla: 'ড্যাশবোর্ড', icon: LayoutDashboard },
    { id: 'order', label: 'Order / Invoice', bangla: 'নতুন বিল ও বিক্রয়', icon: FileText, highlight: true },
    { id: 'stock_inventory', label: 'Stock & Challan', bangla: 'স্টক ও চালান', icon: Truck, highlight: true, permissionKey: 'canAccessStock' },
    { id: 'customer', label: 'Customer', bangla: 'গ্রাহক তালিকা', icon: Users, permissionKey: 'canManageCustomers' },
    { id: 'products', label: 'Products', bangla: 'পণ্য ও স্টক', icon: Package, permissionKey: 'canManageProducts' },
    { id: 'payment', label: 'Pay Receipt', bangla: 'টাকা জমা', icon: Receipt, permissionKey: 'canRecordPayment' },
    { id: 'due_list', label: 'Due List', bangla: 'বাকির তালিকা', icon: AlertCircle },
    { id: 'income_expend', label: 'Income Expend', bangla: 'আয়-ব্যয়', icon: TrendingUp, permissionKey: 'canManageExpenses' },
    { id: 'sales_report', label: 'Sales Report', bangla: 'রিপোর্ট ইঞ্জিন', icon: BarChart3, permissionKey: 'canViewReports' },
    { id: 'sms_center', label: 'SMS Center', bangla: 'এসএমএস সেন্টার', icon: MessageSquare, highlight: true, permissionKey: 'canSendSms' },
    { id: 'admin_control', label: 'Admin Control', bangla: 'এডমিন প্যানেল', icon: ShieldCheck, highlight: true, adminOnly: true },
    { id: 'settings', label: 'Settings', bangla: 'দোকান সেটিং', icon: Settings, permissionKey: 'canAccessSettings' },
    { id: 'data_backup', label: 'Data Folder', bangla: 'ব্যাকআপ/ডাটা', icon: Database, adminOnly: true },
  ];

  // Filter based on role and admin-controlled permissions
  const navItems = allNavItems.filter((item) => {
    if (currentUser.role === 'admin') return true;
    if (item.adminOnly) return false;
    if (item.permissionKey && permissions && permissions[item.permissionKey] === false) {
      return false;
    }
    return true;
  });

  const activeNavItem = navItems.find((n) => n.id === activeTab) || navItems[0];
  const ActiveIcon = activeNavItem?.icon || LayoutDashboard;

  const handleSelectTab = (tab: ActiveTab) => {
    onTabChange(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-slate-900 border-b border-slate-800 text-white select-none shadow-md">
      {/* Row 1: Utility Top Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-950 text-slate-300 text-xs border-b border-slate-800/80">
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-2 min-w-0">
          {shop.logoUrl ? (
            <img
              src={shop.logoUrl}
              alt={shop.name}
              className="w-5 h-5 rounded object-cover border border-slate-700 shrink-0"
            />
          ) : (
            <Building2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <button
            type="button"
            onClick={() => handleSelectTab('dashboard')}
            className="font-bold text-white hover:text-emerald-300 tracking-wide truncate text-xs sm:text-sm cursor-pointer transition text-left"
            title={shop.name}
          >
            {shop.name}
          </button>
          <span className="hidden lg:inline text-slate-600">|</span>
          <span className="hidden lg:inline text-[11px] text-emerald-400 font-semibold truncate">
            {lang === 'bn' ? activeNavItem?.bangla : activeNavItem?.label}
          </span>
        </div>

        {/* Right: Language Toggle, User Profile, Logout, Date, Mobile Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <LangToggleButton variant="dark" />

          {/* User Profile / Role Badge */}
          <button
            type="button"
            onClick={onOpenLoginModal}
            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] font-bold cursor-pointer transition whitespace-nowrap ${
              currentUser.role === 'admin'
                ? 'bg-amber-950/80 border-amber-600/70 text-amber-300 hover:bg-amber-900/80'
                : 'bg-blue-950/80 border-blue-600/70 text-blue-300 hover:bg-blue-900/80'
            }`}
            title={tr('ইউজার পরিবর্তন বা সুইচ করুন', 'Switch User or Role')}
          >
            {currentUser.role === 'admin' ? (
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <User className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="max-w-[75px] sm:max-w-[130px] truncate">{currentUser.name}</span>
            <span className="hidden sm:inline text-[10px] uppercase opacity-80">
              ({currentUser.role === 'admin' ? tr('এডমিন', 'Admin') : tr('স্টাফ', 'Staff')})
            </span>
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded border bg-rose-950/80 border-rose-700/60 text-rose-300 hover:bg-rose-900 text-[11px] font-bold cursor-pointer transition whitespace-nowrap"
              title={tr('লগআউট করে আলাদা লগিন পেজে যান', 'Logout and return to Login page')}
            >
              <LogOut className="w-3 h-3 shrink-0" />
              <span>{tr('লগআউট', 'Logout')}</span>
            </button>
          )}

          {currentDateStr && (
            <div className="hidden xl:flex items-center gap-1.5 bg-slate-900 px-2 py-1 rounded border border-slate-800 text-[11px] text-slate-300 whitespace-nowrap">
              <Calendar className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>{currentDateStr}</span>
            </div>
          )}

          {/* Mobile Menu Toggle Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px] cursor-pointer transition whitespace-nowrap"
            aria-label={tr('মেনু খুলুন', 'Open Menu')}
          >
            {mobileMenuOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
            <span>{tr('মেনু', 'Menu')}</span>
          </button>
        </div>
      </div>

      {/* Mobile Compact Active Context Bar (< md) */}
      <div className="md:hidden flex items-center justify-between px-3 py-1.5 bg-slate-900 border-b border-slate-800 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <ActiveIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="font-bold text-white truncate">
            {lang === 'bn' ? activeNavItem?.bangla : activeNavItem?.label}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="text-emerald-400 hover:text-emerald-300 font-bold text-[11px] cursor-pointer whitespace-nowrap shrink-0"
        >
          {mobileMenuOpen ? tr('বন্ধ করুন', 'Close') : tr('সকল মেনু দেখুন', 'All Menus')}
        </button>
      </div>

      {/* Mobile Collapsible Drawer (< md) */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-slate-900 border-b border-slate-800 p-3 space-y-3 max-h-[78vh] overflow-y-auto shadow-xl">
          <div className="flex items-center justify-between text-[11px] text-slate-400 pb-2 border-b border-slate-800">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-400" />
              <span>{currentDateStr}</span>
            </div>
            <span className="font-mono uppercase font-bold text-amber-300">
              {currentUser.role === 'admin' ? tr('এডমিন', 'ADMIN') : tr('স্টাফ', 'STAFF')}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const primaryLabel = lang === 'bn' ? item.bangla : item.label;
              const secondaryLabel = lang === 'bn' ? item.label : item.bangla;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`flex items-center gap-2 p-2.5 rounded-lg text-left transition cursor-pointer min-h-[46px] border ${
                    isActive
                      ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-950/40'
                      : item.highlight
                      ? 'bg-slate-800 text-emerald-300 border-emerald-500/30 hover:bg-slate-700'
                      : 'bg-slate-800/70 text-slate-200 border-slate-700/70 hover:bg-slate-800'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-white' : item.highlight ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0 leading-tight">
                    <div className="text-xs font-bold truncate">{primaryLabel}</div>
                    <div className={`text-[10px] truncate ${isActive ? 'text-emerald-100' : 'text-slate-400'}`}>
                      {secondaryLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenLoginModal();
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs cursor-pointer min-h-[42px] transition"
            >
              <Lock className="w-4 h-4" />
              <span>{tr('লগিন প্যানেল', 'Login Panel')}</span>
            </button>

            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLogout();
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs cursor-pointer min-h-[42px] transition"
              >
                <LogOut className="w-4 h-4" />
                <span>{tr('লগআউট', 'Logout')}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Row 2: Desktop Dual-Line Toolstrip (>= md) */}
      <nav
        aria-label={tr('প্রধান নেভিগেশন', 'Main Navigation')}
        className="hidden md:flex bg-slate-900 overflow-x-auto scrollbar-none border-b border-slate-800 items-center justify-between gap-2 px-2 py-1.5"
      >
        <div className="flex items-center gap-1 min-w-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const primaryLabel = lang === 'bn' ? item.bangla : item.label;
            const secondaryLabel = lang === 'bn' ? item.label : item.bangla;

            return (
              <button
                key={item.id}
                type="button"
                title={`${item.bangla} (${item.label})`}
                onClick={() => onTabChange(item.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-left transition cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40'
                    : item.highlight
                    ? 'bg-slate-800 hover:bg-slate-700/90 text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-white' : item.highlight ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                />
                <div className="leading-tight">
                  <div className="text-[11px] font-bold">{primaryLabel}</div>
                  <div className={`text-[9px] ${isActive ? 'text-emerald-100' : 'text-slate-400'}`}>
                    {secondaryLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right-side prominent action buttons */}
        <div className="flex items-center gap-1.5 shrink-0 pl-2 border-l border-slate-800">
          <button
            type="button"
            onClick={onOpenLoginModal}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] cursor-pointer transition whitespace-nowrap shadow-xs"
            title={tr('ইউজার পরিবর্তন বা সুইচ করুন', 'Switch User Account')}
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('লগিন প্যানেল', 'Login Panel')}</span>
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-700 hover:bg-rose-600 text-white font-bold text-[11px] cursor-pointer transition whitespace-nowrap shadow-xs"
              title={tr('সিস্টেম থেকে লগআউট করুন', 'Logout from system')}
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{tr('লগআউট', 'Logout')}</span>
            </button>
          )}
        </div>
      </nav>

      {/* Live Scrolling Notice Line (Controlled by Admin Panel ON/OFF) */}
      {notice?.enabled && notice.message.trim() && (
        <div className="bg-amber-400 text-slate-950 border-t border-amber-500/80 flex items-center h-7 text-xs font-bold overflow-hidden">
          <div className="bg-rose-700 text-white px-2.5 h-full flex items-center gap-1 shrink-0 z-10 shadow-xs">
            <Megaphone className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('নোটিশ', 'NOTICE')}</span>
          </div>
          <div className="notice-marquee-wrapper flex-1 h-full flex items-center">
            <span className="notice-marquee-track px-4 tracking-wide">
              {notice.message}
            </span>
          </div>
        </div>
      )}
    </header>
  );
};
