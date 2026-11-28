import { useContext } from "react";
import { NavLink } from "react-router-dom";
import {
  ArrowLeftRight,
  LayoutDashboard,
  Repeat,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { AuthContext } from "../context/AuthContext";

const links = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/budgets", label: "Budgets", icon: Wallet },
  { to: "/recurring", label: "Recurring", icon: Repeat },
  { to: "/groups", label: "Groups & splits", icon: Users },
  { to: "/summary", label: "AI insights", icon: Sparkles },
];

const getInitials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout } = useContext(AuthContext);

  return (
    <>
      {/* Dark overlay behind the open menu on phones */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-[248px] shrink-0 flex-col overflow-y-auto border-r border-line-soft bg-sidebar px-4 pb-4 pt-6 transition-all duration-200 md:visible md:sticky md:top-0 md:w-[218px] md:translate-x-0 xl:w-[248px] ${
          isOpen ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between pb-6 pl-3">
          <div className="flex items-center gap-2.5 text-[19px] font-bold tracking-tight">
            <span className="grid h-[34px] w-[34px] place-items-center rounded-[11px] bg-linear-to-br from-[#a69bff] to-[#6c5ce7] text-accent-ink shadow-lg shadow-accent/25">
              <TrendingUp size={20} strokeWidth={2.4} />
            </span>
            <span>
              moneta<span className="text-accent">.</span>
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="p-2 text-muted md:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <p className="px-3 pb-2.5 text-[10px] font-bold tracking-[1.4px] text-muted/60">
          WORKSPACE
        </p>

        <nav className="grid gap-1.5">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13px] transition ${
                  isActive
                    ? "bg-nav-active font-semibold text-nav-active-ink shadow-[inset_2px_0_var(--color-accent)]"
                    : "font-medium text-muted hover:bg-hover hover:text-ink"
                }`
              }
            >
              <Icon size={17} strokeWidth={1.8} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex items-center gap-2.5 border-t border-line-soft px-2 pt-4">
          <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-linear-to-br from-[#e7b8a5] to-[#986c82] text-[11px] font-extrabold text-[#21141b]">
            {getInitials(user?.name)}
          </span>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold">{user?.name}</div>
            <button
              onClick={logout}
              className="text-xs text-muted hover:text-ink"
            >
              Log out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
export default Sidebar;
