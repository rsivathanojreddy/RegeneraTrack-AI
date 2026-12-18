import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar, { BrandMark } from "./Sidebar";
import { Menu } from "lucide-react";

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#F4F7F9] dark:bg-[#09131F] text-slate-900 dark:text-slate-100 transition-colors">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Drawer Trigger Bar */}
        <header className="md:hidden min-h-14 safe-pt bg-[#0B1F33] text-white px-4 flex items-center justify-between sticky top-0 z-20 shadow-sm">
          <div className="flex items-center gap-2.5 py-2">
            <BrandMark />
            <span className="font-bold text-sm">RegeneraTrack</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg text-slate-200 hover:bg-white/10"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 px-4 py-4 sm:px-6 sm:py-6 md:px-9 md:py-7 safe-pb max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
