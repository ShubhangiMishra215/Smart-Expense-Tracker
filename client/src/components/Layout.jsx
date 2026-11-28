import { useState } from "react";
import { Outlet } from "react-router-dom";
import { Menu, TrendingUp } from "lucide-react";
import Sidebar from "./Sidebar";

const Layout = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <div className="min-h-screen md:flex">
      {/* Top bar: phones only */}
      <div className="flex items-center gap-3 border-b border-line-soft bg-sidebar px-4 py-3 md:hidden">
        <button
          onClick={() => setIsMenuOpen(true)}
          aria-label="Open menu"
          className="grid h-10 w-10 place-items-center rounded-[10px] border border-line text-muted"
        >
          <Menu size={18} />
        </button>
        <span className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <TrendingUp size={18} className="text-accent" />
          moneta
        </span>
      </div>

      <Sidebar isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

      <main className="mx-auto w-full min-w-0 max-w-[1600px] flex-1 px-4 pb-8 pt-5 md:p-6 lg:px-[34px] lg:pb-10 lg:pt-7">
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;