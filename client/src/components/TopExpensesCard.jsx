import React, { useEffect, useState } from "react";
import api from "../utils/api";

const TOP_K = 5;
const card = "bg-[#131320] border border-white/10 rounded-2xl p-6";

const formatRupees = (n) =>
  `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const formatDate = (date) => {
  if (!date) return "-";
  const d = new Date(date);
  if (d.toDateString() === new Date().toDateString()) return "Today";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const TopExpensesCard = ({ className = "" }) => {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const getTopExpenses = async () => {
    try {
      setLoading(true);
      setError("");
      const now = new Date();
      const { data } = await api.get("/dashboard/topK", {
        params: {
          k: TOP_K,
          month: now.getMonth() + 1,
          year: now.getFullYear(),
        },
      });
      setExpenses(data.response || []);
    } catch (error) {
      setError(
        error.response?.data?.message || "Failed to fetch top expenses",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getTopExpenses();
  }, []);

  let content;
  if (loading) {
    content = <p className="py-6 text-gray-400">Loading…</p>;
  } else if (error) {
    content = (
      <div className="py-6">
        <p className="text-sm text-red-300">{error}</p>
        <button
          onClick={getTopExpenses}
          className="mt-3 px-4 py-2 rounded-xl border border-white/10 text-sm font-semibold"
        >
          Try again
        </button>
      </div>
    );
  } else if (expenses.length === 0) {
    content = (
      <p className="py-6 text-gray-400">No expenses recorded this month.</p>
    );
  } else {
    content = expenses.map((item, index) => (
      <div
        key={item._id}
        className="flex items-center justify-between gap-4 border-b border-white/5 py-4 last:border-b-0"
      >
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#8B7CFF]/15 text-sm font-bold text-[#B7ADFF]">
            {index + 1}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold">
              {item.description || item.category}
            </p>
            <p className="text-sm text-gray-400">
              {item.category} · {formatDate(item.date)}
            </p>
          </div>
        </div>
        <p className="shrink-0 text-lg font-bold">
          {formatRupees(item.amount)}
        </p>
      </div>
    ));
  }

  return (
    <section className={`${card} ${className}`}>
      <div className="mb-2 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Top expenses</h2>
          <p className="text-sm text-gray-400">
            Your highest individual transactions this month
          </p>
        </div>
        <span className="shrink-0 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-gray-400">
          Top {TOP_K}
        </span>
      </div>
      {content}
    </section>
  );
};

export default TopExpensesCard;