import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../utils/api";
import { getCategoryColor } from "../constants/categories";

const card = "bg-[#131320] border border-white/10 rounded-2xl p-6";
const MAX_ROWS = 4;

const STATUS_STYLES = {
  ok: { bar: null, text: "text-gray-400", message: null },
  warning: {
    bar: "#F59E5B",
    text: "text-orange-400",
    message: "Almost at your limit",
  },
  exceeded: { bar: "#F87171", text: "text-red-400", message: "Over budget" },
};

const formatRupees = (n) =>
  `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const BudgetsCard = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statuses, setStatuses] = useState([]);

  const getBudgetStatus = async () => {
    try {
      setLoading(true);
      setError("");
      const { data } = await api.get("/budgets/status");
      setStatuses(data.statuses || []);
    } catch (error) {
      setError(error.response?.data?.message || "Failed to fetch budgets");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getBudgetStatus();
  }, []);

  const month = new Date().toLocaleDateString("en-IN", { month: "long" });

  // Copy first, because sort changes the array it is called on
  const topBudgets = [...statuses]
    .sort((a, b) => b.percentUsed - a.percentUsed)
    .slice(0, MAX_ROWS);

  let content;
  if (loading) {
    content = <p className="py-6 text-gray-400">Loading…</p>;
  } else if (error) {
    content = (
      <div className="py-6">
        <p className="text-sm text-red-300">{error}</p>
        <button
          onClick={getBudgetStatus}
          className="mt-3 px-4 py-2 rounded-xl border border-white/10 text-sm font-semibold"
        >
          Try again
        </button>
      </div>
    );
  } else if (statuses.length === 0) {
    content = <p className="py-6 text-gray-400">No budgets set yet.</p>;
  } else {
    content = (
      <div className="mt-6 space-y-5">
        {topBudgets.map((item) => {
          const style = STATUS_STYLES[item.status] ?? STATUS_STYLES.ok;
          const barColor = style.bar ?? getCategoryColor(item.category);
          const barWidth = Math.min(item.percentUsed, 100);

          return (
            <div key={item.category}>
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="font-semibold">{item.category}</span>
                <span className="text-right text-gray-400">
                  {formatRupees(item.spent)} of {formatRupees(item.limit)}
                </span>
              </div>

              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${barWidth}%`, backgroundColor: barColor }}
                />
              </div>

              {style.message && (
                <p className={`mt-1 text-xs ${style.text}`}>{style.message}</p>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <section className={card}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Budgets</h2>
          <p className="text-sm text-gray-400">{month} so far</p>
        </div>
        <Link
          to="/budgets"
          className="shrink-0 text-sm text-[#9587FF] transition hover:text-white"
        >
          Manage
        </Link>
      </div>
      {content}
    </section>
  );
};

export default BudgetsCard;