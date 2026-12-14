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
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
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
  isSidebarOpen?: boolean;
  onToggleSidebar?: () => void;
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

const ALL_NAV_ITEMS: NavItem[] = [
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

function getVisibleNavItems(currentUser: AppUser, permissions?: StaffPermissions): NavItem[] {
  return ALL_NAV_ITEMS.filter((item) => {
    if (currentUser.role === 'admin') return true;
    if (item.adminOnly) return false;
    if (item.permissionKey && permissions && permissions[item.permissionKey] === false) {
      return false;
    }
    return true;
  });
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
  isSidebarOpen = true,
  onToggleSidebar,
}) => {
  const { lang, tr } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = getVisibleNavItems(currentUser, permissions);
  const activeNavItem = navItems.find((n) => n.id === activeTab) || navItems[0];
  const ActiveIcon = activeNavItem?.icon || LayoutDashboard;

  const handleSelectTab = (tab: ActiveTab) => {
    onTabChange(tab);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* ================= DESKTOP LEFT DARK SIDEBAR (>= md) ================= */}
      <aside
        aria-label={tr('প্রধান নেভিগেশন', 'Main Navigation')}
        aria-hidden={!isSidebarOpen}
        className={`hidden md:flex shrink-0 bg-[#111322] text-slate-300 select-none overflow-hidden transition-all duration-200 ease-out ${
          isSidebarOpen
            ? 'md:w-[252px] lg:w-[260px] border-r border-slate-800/80 opacity-100'
            : 'md:w-0 border-r-0 opacity-0 pointer-events-none'
        }`}
      >
        <div className="w-[252px] lg:w-[260px] h-full flex flex-col justify-between shrink-0">
          {/* Top Brand Identity */}
          <div className="px-4 pt-4 pb-3.5 border-b border-white/[0.07] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleSelectTab('dashboard')}
              className="flex items-center gap-3 text-left group cursor-pointer min-w-0 flex-1"
              title={shop.name}
            >
              <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0 overflow-hidden">
                {shop.logoUrl ? (
                  <img src={shop.logoUrl} alt={shop.name} className="w-full h-full object-cover" />
                ) : (
                  <Building2 className="w-4.5 h-4.5 text-teal-400" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white group-hover:text-teal-300 transition-colors truncate tracking-tight">
                  {shop.name}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {tr('স্টোর ম্যানেজমেন্ট', 'Store Management')}
                </div>
              </div>
            </button>

            {onToggleSidebar && (
              <button
                type="button"
                onClick={onToggleSidebar}
                title={tr('সাইডবার লুকান', 'Hide Sidebar')}
                aria-label={tr('সাইডবার লুকান', 'Hide Sidebar')}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors shrink-0"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )}
          </div>

        {/* Vertical Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const primaryLabel = lang === 'bn' ? item.bangla : item.label;

            return (
              <button
                key={item.id}
                type="button"
                title={`${item.bangla} (${item.label})`}
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-full text-left text-xs transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#22253A] text-white font-semibold shadow-xs'
                    : 'text-slate-300/90 hover:bg-white/[0.06] hover:text-white font-medium'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-teal-400' : item.highlight ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{primaryLabel}</span>
                </span>
                <ChevronRight
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-slate-300' : 'text-slate-600'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Bottom User Profile & Session Controls */}
        <div className="p-3.5 border-t border-white/[0.08] bg-[#0D0F1C] space-y-2.5">
          <button
            type="button"
            onClick={onOpenLoginModal}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-left cursor-pointer transition-colors"
            title={tr('ইউজার পরিবর্তন বা সুইচ করুন', 'Switch User or Role')}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-teal-500/15 border border-teal-400/30 text-teal-300 flex items-center justify-center shrink-0">
                {currentUser.role === 'admin' ? (
                  <ShieldCheck className="w-4 h-4" />
                ) : (
                  <User className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{currentUser.name}</div>
                <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                  {currentUser.role === 'admin' ? tr('এডমিন', 'Admin') : tr('স্টাফ', 'Staff')}
                </div>
              </div>
            </div>
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          <div className="flex items-center justify-between gap-2">
            <LangToggleButton variant="dark" />
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-700/50 text-rose-200 text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                title={tr('সিস্টেম থেকে লগআউট করুন', 'Logout from system')}
              >
                <LogOut className="w-3 h-3 shrink-0" />
                <span>{tr('লগআউট', 'Logout')}</span>
              </button>
            )}
          </div>
        </div>
        </div>
      </aside>

      {/* ================= MOBILE HEADER & DRAWER (< md) ================= */}
      <header className="md:hidden sticky top-0 z-40 bg-[#111322] border-b border-slate-800 text-white select-none shadow-md">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            {shop.logoUrl ? (
              <img src={shop.logoUrl} alt={shop.name} className="w-6 h-6 rounded object-cover border border-slate-700 shrink-0" />
            ) : (
              <Building2 className="w-4 h-4 text-teal-400 shrink-0" />
            )}
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => handleSelectTab('dashboard')}
                className="font-bold text-white truncate text-xs block text-left"
              >
                {shop.name}
              </button>
              <div className="flex items-center gap-1 text-[10px] text-teal-300 truncate">
                <ActiveIcon className="w-3 h-3 shrink-0" />
                <span>{lang === 'bn' ? activeNavItem?.bangla : activeNavItem?.label}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <LangToggleButton variant="dark" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#22253A] hover:bg-slate-800 text-white font-bold text-[11px] cursor-pointer transition whitespace-nowrap border border-white/10"
              aria-label={tr('মেনু খুলুন', 'Open Menu')}
            >
              {mobileMenuOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
              <span>{tr('মেনু', 'Menu')}</span>
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="bg-[#111322] border-t border-slate-800 p-3 space-y-3 max-h-[78vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between text-[11px] text-slate-400 pb-2 border-b border-slate-800">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-teal-400" />
                <span>{currentDateStr}</span>
              </div>
              <span className="font-mono uppercase font-bold text-teal-300">
                {currentUser.name} ({currentUser.role === 'admin' ? tr('এডমিন', 'ADMIN') : tr('স্টাফ', 'STAFF')})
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
                    className={`flex items-center gap-2 p-2.5 rounded-xl text-left transition cursor-pointer min-h-[46px] border ${
                      isActive
                        ? 'bg-[#22253A] text-white border-teal-500/50 shadow-sm'
                        : 'bg-white/[0.04] text-slate-200 border-white/10 hover:bg-white/[0.08]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-teal-400' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0 leading-tight">
                      <div className="text-xs font-bold truncate">{primaryLabel}</div>
                      <div className="text-[10px] truncate text-slate-400">{secondaryLabel}</div>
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
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#357A78] hover:bg-[#2B6664] text-white font-bold text-xs cursor-pointer min-h-[42px] transition"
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

        {/* Mobile Notice Banner */}
        {notice?.enabled && notice.message.trim() && (
          <div className="bg-amber-400 text-slate-950 border-t border-amber-500/80 flex items-center h-7 text-xs font-bold overflow-hidden">
            <div className="bg-rose-700 text-white px-2.5 h-full flex items-center gap-1 shrink-0 z-10 shadow-xs">
              <Megaphone className="w-3.5 h-3.5 shrink-0" />
              <span>{tr('নোটিশ', 'NOTICE')}</span>
            </div>
            <div className="notice-marquee-wrapper flex-1 h-full flex items-center">
              <span className="notice-marquee-track px-4 tracking-wide">{notice.message}</span>
            </div>
          </div>
        )}
      </header>
    </>
  );
};

interface TopOverviewBarProps {
  activeTab: ActiveTab;
  currentDateStr: string;
  currentUser: AppUser;
  onOpenLoginModal: () => void;
  onLogout?: () => void;
  permissions?: StaffPermissions;
  notice?: NoticeBanner;
  isSidebarOpen?: boolean;
  onToggleSidebar?: () => void;
}

export const TopOverviewBar: React.FC<TopOverviewBarProps> = ({
  activeTab,
  currentDateStr,
  currentUser,
  onOpenLoginModal,
  onLogout,
  permissions,
  notice,
  isSidebarOpen = true,
  onToggleSidebar,
}) => {
  const { lang, tr } = useLanguage();
  const navItems = getVisibleNavItems(currentUser, permissions);
  const activeItem = navItems.find((n) => n.id === activeTab) || navItems[0];

  const pageTitle =
    activeTab === 'dashboard'
      ? tr('ড্যাশবোর্ড ওভারভিউ', 'Dashboard Overview')
      : lang === 'bn'
      ? activeItem?.bangla
      : activeItem?.label;

  return (
    <div className="hidden md:block shrink-0 bg-white border-b border-slate-200/80">
      <div className="px-6 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              title={
                isSidebarOpen
                  ? tr('সাইডবার লুকান', 'Hide Sidebar')
                  : tr('সাইডবার দেখান', 'Show Sidebar')
              }
              aria-label={
                isSidebarOpen
                  ? tr('সাইডবার লুকান', 'Hide Sidebar')
                  : tr('সাইডবার দেখান', 'Show Sidebar')
              }
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer transition-colors shrink-0"
            >
              {isSidebarOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>
          )}
          <h1 className="text-lg font-bold text-slate-900 tracking-tight truncate">
            {pageTitle}
          </h1>
          {activeTab !== 'dashboard' && activeItem && (
            <span className="text-xs text-slate-400 font-medium whitespace-nowrap">
              · {lang === 'bn' ? activeItem.label : activeItem.bangla}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {currentDateStr && (
            <div className="hidden lg:flex items-center gap-1.5 text-xs text-slate-500 font-medium whitespace-nowrap mr-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{currentDateStr}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenLoginModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-semibold text-xs cursor-pointer transition-colors whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5 text-[#357A78] shrink-0" />
            <span>{tr('লগিন প্যানেল', 'Login Panel')}</span>
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs cursor-pointer transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{tr('লগআউট', 'Logout')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Desktop Notice Marquee */}
      {notice?.enabled && notice.message.trim() && (
        <div className="bg-amber-400 text-slate-950 border-t border-amber-500/80 flex items-center h-7 text-xs font-bold overflow-hidden">
          <div className="bg-rose-700 text-white px-3 h-full flex items-center gap-1 shrink-0 z-10 shadow-xs">
            <Megaphone className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('নোটিশ', 'NOTICE')}</span>
          </div>
          <div className="notice-marquee-wrapper flex-1 h-full flex items-center">
            <span className="notice-marquee-track px-4 tracking-wide">{notice.message}</span>
          </div>
        </div>
      )}
    </div>
  );
};
