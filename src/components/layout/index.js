"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  Menu,
  X,
  Home,
  User,
  BookOpen,
  FileText,
  BarChart3,
  LogOut,
  ChevronDown,
  Clock,
} from "lucide-react";

/**
 * CBT Application - Layout Components
 * Sidebar Navigation, TopBar, MainLayout
 */

// ============================================================================
// SIDEBAR NAVIGATION
// ============================================================================

export function Sidebar({ isOpen, onClose }) {
  const pathname = usePathname();
  const [expandedMenu, setExpandedMenu] = useState(null);
  const { data: session } = useSession();
  const role = session?.user?.role;

  // Menu items with nested structure
  const menuItems = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: Home,
      href: "/dashboard",
      roles: ["admin", "guru", "siswa"],
    },
    {
      id: "master-data",
      label: "Master Data",
      icon: FileText,
      roles: ["admin"],
      submenu: [
        { label: "Siswa", href: "/dashboard/siswa", roles: ["admin"] },
        { label: "Guru", href: "/dashboard/guru", roles: ["admin"] },
        {
          label: "Referensi",
          href: "/dashboard/referensi",
          roles: ["admin"],
        },
      ],
    },
    {
      id: "ujian",
      label: "Ujian",
      icon: BookOpen,
      roles: ["admin", "guru"],
      submenu: [
        {
          label: "Bank Soal",
          href: "/dashboard/bank-soal",
          roles: ["admin", "guru"],
        },
        {
          label: "Ujian",
          href: "/dashboard/ujian",
          roles: ["admin", "guru"],
        },
      ],
    },
    {
      id: "hasil",
      label: "Hasil",
      icon: BarChart3,
      roles: ["admin", "guru"],
      submenu: [
        {
          label: "Hasil Ujian",
          href: "/dashboard/hasil-ujian",
          roles: ["admin", "guru"],
        },
        {
          label: "Cetak Kartu",
          href: "/dashboard/cetak-kartu",
          roles: ["admin"],
        },
      ],
    },
    {
      id: "jadwal-ujian",
      label: "Jadwal Ujian",
      icon: Clock,
      href: "/dashboard/jadwal-ujian",
      roles: ["siswa"],
    },
  ];

  const visibleMenuItems = menuItems
    .filter((item) => item.roles.includes(role))
    .map((item) => ({
      ...item,
      submenu: item.submenu?.filter((submenu) => submenu.roles.includes(role)),
    }))
    .filter((item) => !item.submenu || item.submenu.length > 0);

  const toggleSubmenu = (id) => {
    setExpandedMenu((prev) => (prev === id ? null : id));
  };

  const isActive = (href) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname === href || pathname.startsWith(href + "/");
  };

  // Auto-expand submenu if current path is in that submenu
  React.useEffect(() => {
    const activeParent = visibleMenuItems.find((item) =>
      item.submenu?.some(
        (sub) => pathname === sub.href || pathname.startsWith(sub.href + "/"),
      ),
    );
    if (activeParent) {
      setExpandedMenu(activeParent.id);
    }
  }, [pathname]);

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 md:hidden transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200/80 shadow-xs flex flex-col transform transition-transform duration-300 ease-in-out md:translate-x-0 print:hidden ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-gray-100 shrink-0">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-xs shadow-emerald-500/20">
              <span className="text-white font-bold text-sm tracking-wide">CBT</span>
            </div>
            <div>
              <span className="text-base font-bold text-gray-900 block leading-tight">
                CBT System
              </span>
              <span className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider block">
                School Assessment
              </span>
            </div>
          </Link>
          <button
            onClick={onClose}
            className="md:hidden text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            aria-label="Tutup Menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Menu Items */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 no-scrollbar">
          {visibleMenuItems.map((item) => {
            const isParentActive = item.submenu?.some((sub) =>
              isActive(sub.href),
            );
            const isCurrentActive = isActive(item.href);

            return (
              <div key={item.id} className="space-y-0.5">
                {item.submenu ? (
                  // Menu with submenu
                  <>
                    <button
                      type="button"
                      onClick={() => toggleSubmenu(item.id)}
                      className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-sm font-medium transition-all ${
                        isParentActive
                          ? "bg-emerald-50/80 text-emerald-800 font-semibold"
                          : expandedMenu === item.id
                            ? "bg-gray-100/70 text-gray-900"
                            : "text-gray-600 hover:text-gray-900 hover:bg-gray-100/70"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <item.icon
                          size={19}
                          className={
                            isParentActive ? "text-emerald-600" : "text-gray-500"
                          }
                        />
                        <span>{item.label}</span>
                      </div>
                      <ChevronDown
                        size={16}
                        className={`text-gray-400 transition-transform duration-200 ${
                          expandedMenu === item.id ? "rotate-180 text-gray-600" : ""
                        }`}
                      />
                    </button>

                    {/* Submenu Items */}
                    {expandedMenu === item.id && (
                      <div className="ml-5 pl-3 border-l-2 border-emerald-100 space-y-1 py-1 my-1">
                        {item.submenu.map((submenu, idx) => {
                          const isSubActive = isActive(submenu.href);
                          return (
                            <Link
                              key={idx}
                              href={submenu.href}
                              onClick={onClose}
                              className={`block px-3 py-2 text-sm rounded-lg transition-all ${
                                isSubActive
                                  ? "bg-emerald-600 text-white font-medium shadow-xs shadow-emerald-600/30"
                                  : "text-gray-600 hover:text-gray-900 hover:bg-gray-100/70"
                              }`}
                            >
                              {submenu.label}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </>
                ) : (
                  // Menu without submenu
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      isCurrentActive
                        ? "bg-emerald-600 text-white font-semibold shadow-xs shadow-emerald-600/30"
                        : "text-gray-600 hover:text-gray-900 hover:bg-gray-100/70"
                    }`}
                  >
                    <item.icon
                      size={19}
                      className={isCurrentActive ? "text-white" : "text-gray-500"}
                    />
                    <span>{item.label}</span>
                  </Link>
                )}
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-gray-100 p-3 mt-auto shrink-0">
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 hover:text-red-700 rounded-xl transition-all"
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}

// ============================================================================
// TOP BAR / HEADER
// ============================================================================

export function TopBar({ onMenuClick, userName = "User", userRole }) {
  const [showDropdown, setShowDropdown] = useState(false);
  const [serverTime, setServerTime] = useState(new Date());
  const [isMounted, setIsMounted] = useState(false);

  React.useEffect(() => {
    setIsMounted(true);
    const timer = setInterval(() => setServerTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeString = isMounted ? serverTime.toLocaleTimeString("id-ID") : "";

  return (
    <header className="bg-white/90 backdrop-blur-md border-b border-gray-200/80 sticky top-0 z-30 transition-shadow print:hidden">
      <div className="flex items-center justify-between px-4 sm:px-6 h-16">
        {/* Left Side */}
        <div className="flex items-center gap-3">
          <button
            onClick={onMenuClick}
            className="md:hidden text-gray-600 hover:text-gray-900 p-2 rounded-lg hover:bg-gray-100 transition-colors"
            aria-label="Buka Menu"
          >
            <Menu size={22} />
          </button>
        </div>

        {/* Middle - Space */}
        <div className="flex-1" />

        {/* Right Side */}
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Server Time */}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-50 text-xs font-mono text-gray-600 border border-gray-200/70">
            <Clock size={14} className="text-emerald-500" />
            <span>{timeString}</span>
          </div>

          {/* User Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowDropdown(!showDropdown)}
              className="flex items-center gap-2.5 p-1 sm:px-3 sm:py-1.5 rounded-xl hover:bg-gray-100/80 transition-all border border-transparent hover:border-gray-200/60"
            >
              <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-xs">
                <User size={18} />
              </div>
              <div className="hidden sm:flex flex-col text-left">
                <span className="text-xs font-semibold text-gray-900 leading-tight max-w-[130px] truncate">
                  {userName}
                </span>
                <span className="text-[10px] uppercase font-bold text-emerald-600 tracking-wider">
                  {userRole || "Pengguna"}
                </span>
              </div>
              <ChevronDown size={14} className="text-gray-400 hidden sm:block" />
            </button>

            {/* Dropdown Menu */}
            {showDropdown && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowDropdown(false)}
                />
                <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-lg border border-gray-100 py-1.5 z-50">
                  <div className="border-b border-gray-100 px-4 py-2.5">
                    <p className="truncate text-xs font-bold text-gray-900">
                      {userName}
                    </p>
                    <p className="text-[11px] capitalize text-emerald-600 font-medium">
                      {userRole || "Pengguna"}
                    </p>
                  </div>
                  <Link
                    href="/dashboard/profile"
                    onClick={() => setShowDropdown(false)}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors"
                  >
                    <User size={15} className="text-gray-400" />
                    <span>Profil Akun</span>
                  </Link>
                  <div className="my-1 border-t border-gray-100" />
                  <button
                    onClick={() => signOut({ callbackUrl: "/login" })}
                    className="w-full flex items-center gap-2 text-left px-4 py-2 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <LogOut size={15} />
                    <span>Logout</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

// ============================================================================
// MAIN LAYOUT
// ============================================================================

export function DashboardLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { data: session } = useSession();

  return (
    <div className="min-h-screen bg-slate-50 text-gray-900">
      {/* Sidebar */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="md:pl-64 flex flex-col min-h-screen min-w-0 print:pl-0">
        {/* Top Bar */}
        <TopBar
          onMenuClick={() => setSidebarOpen(!sidebarOpen)}
          userName={session?.user?.name || session?.user?.email || "User"}
          userRole={session?.user?.role}
        />

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto print:p-0 print:max-w-none">
          {children}
        </main>

        {/* Minimal Clean Footer */}
        <footer className="mt-auto py-5 px-6 text-center text-xs text-gray-400 print:hidden border-t border-gray-200/50">
          <p>&copy; 2026 CBT System. All rights reserved.</p>
        </footer>
      </div>
    </div>
  );
}

// ============================================================================
// SIMPLE LAYOUT (For Auth Pages)
// ============================================================================

export function SimpleLayout({ children, title }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <div className="w-12 h-12 rounded-lg bg-emerald-500 flex items-center justify-center">
              <span className="text-white font-bold text-lg">CBT</span>
            </div>
          </div>
          {title && (
            <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
          )}
        </div>

        {/* Content */}
        <div className="bg-white rounded-lg shadow-lg p-8">{children}</div>

        {/* Footer */}
        <div className="text-center mt-6 text-sm text-gray-600">
          <p>&copy; 2026 CBT System. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
}

export default {
  Sidebar,
  TopBar,
  DashboardLayout,
  SimpleLayout,
};
