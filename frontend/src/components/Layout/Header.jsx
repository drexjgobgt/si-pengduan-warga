import React, { useEffect, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import NotificationBell from "../Common/NotificationBell";

const ROLE = { admin: "Admin", supervisor: "Supervisor", petugas: "Petugas", warga: "Warga" };

export const Header = ({ onNavigate, currentView }) => {
  const { user, logout, isAuthenticated } = useAuth();
  const [menu, setMenu] = useState(""); // "account" atau "mobile"
  const role = isAuthenticated ? user?.role : null;
  const isManager = ["admin", "supervisor"].includes(role);

  const links = [
    ["home", "Laporan"],
    role === "petugas" && ["my_tasks", "Tugas saya"],
    isManager && ["operational", "Operasional"],
    ["stats", "Statistik"],
    (isManager || role === "petugas") && ["heatmap", "Peta sebaran"],
  ].filter(Boolean);

  useEffect(() => {
    if (!menu) return undefined;
    const close = (e) => e.key === "Escape" && setMenu("");
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);

  const go = (view) => {
    setMenu("");
    onNavigate(view);
  };
  const leave = () => {
    setMenu("");
    logout();
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-300 text-slate-900">
      <div className="wrap flex items-center gap-3 sm:gap-6 h-[72px]">
        <button type="button" onClick={() => go("home")} aria-label="SIPW, ke beranda" className="flex items-center gap-3 min-h-[44px]">
          <span className="plate text-[17px]">SIPW</span>
          <span className="hidden sm:block text-[15px] font-semibold">Pengaduan Warga</span>
        </button>

        <nav aria-label="Navigasi utama" className="hidden lg:flex items-stretch gap-1 h-full ml-4">
          {links.map(([view, label]) => (
            <button
              key={view}
              type="button"
              onClick={() => go(view)}
              aria-current={currentView === view ? "page" : undefined}
              className={`px-3 text-[15px] font-semibold border-b-[3px] border-t-[3px] border-t-transparent ${
                currentView === view ? "border-b-sky-700 text-sky-700" : "border-b-transparent hover:border-b-slate-300"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {isAuthenticated && <NotificationBell />}
          {isAuthenticated ? (
            <div className="relative hidden lg:block">
              <button
                type="button"
                aria-expanded={menu === "account"}
                onClick={() => setMenu(menu === "account" ? "" : "account")}
                className="flex items-center gap-2 min-h-[44px] px-2 text-[15px] font-semibold text-left"
              >
                <span className="max-w-[140px] truncate">{user.name}</span>
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </button>
              {menu === "account" && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setMenu("")} />
                  <div className="absolute right-0 mt-1 w-64 bg-white rounded-md shadow-lg border border-slate-300 z-30 p-4 grid gap-3">
                    <p className="text-sm break-words">
                      <strong className="block">{ROLE[role] || role}</strong>
                      {user.email}
                    </p>
                    <button type="button" onClick={leave} className="btn alt wide">Keluar</button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button type="button" onClick={() => go("auth")} className="hidden lg:inline-flex items-center px-3 min-h-[44px] text-[15px] font-semibold hover:underline underline-offset-4">
              Masuk
            </button>
          )}
          {currentView !== "new" && (
            <button type="button" onClick={() => go("new")} className={`btn small ${isAuthenticated ? "!hidden sm:!inline-flex" : ""}`}>
              Buat laporan
            </button>
          )}
          <button
            type="button"
            onClick={() => setMenu(menu === "mobile" ? "" : "mobile")}
            aria-expanded={menu === "mobile"}
            aria-label={menu === "mobile" ? "Tutup menu" : "Buka menu"}
            className="lg:hidden w-11 h-11 grid place-items-center"
          >
            {menu === "mobile" ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {menu === "mobile" && (
        <nav aria-label="Menu" className="lg:hidden absolute inset-x-0 top-full bg-white border-b border-slate-300 shadow-lg">
          <ul className="wrap py-3">
            {isAuthenticated && currentView !== "new" && (
              <li className="sm:hidden pt-1 pb-3"><button type="button" onClick={() => go("new")} className="btn wide">Buat laporan</button></li>
            )}
            {links.map(([view, label]) => (
              <li key={view}>
                <button
                  type="button"
                  onClick={() => go(view)}
                  aria-current={currentView === view ? "page" : undefined}
                  className={`w-full min-h-[48px] text-left text-lg font-semibold ${currentView === view ? "text-sky-700" : ""}`}
                >
                  {label}
                </button>
              </li>
            ))}
            <li className="pt-3 mt-2 border-t border-slate-300">
              {isAuthenticated ? (
                <>
                  <p className="text-sm mb-3">{user.name}, {ROLE[role] || role}</p>
                  <button type="button" onClick={leave} className="btn alt wide">Keluar</button>
                </>
              ) : (
                <button type="button" onClick={() => go("auth")} className="btn alt wide">Masuk atau daftar</button>
              )}
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
};

export default Header;
