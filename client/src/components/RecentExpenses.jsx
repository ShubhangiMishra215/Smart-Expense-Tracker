import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../utils/api";
import { getCategoryColor } from "../constants/categories";

const card = "bg-[#131320] border border-white/10 rounded-2xl p-6";

const formatRupees = (n) =>
  `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const formatDate = (date) => {
  if (!date) return "-";
  const d = new Date(date);
  if (d.toDateString() === new Date().toDateString()) return "Today";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const RecentExpenses = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expenses, setExpenses] = useState([]);

  const getRecentExpenses = async () => {
    try {
      setLoading(true);
      setError("");
      const { data } = await api.get("/expenses", {
        params: { page: 1, limit: 5 },
      });
      setExpenses(data.expenses || []);
    } catch (error) {
      setError(error.response?.data?.message || "Failed to fetch expenses");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getRecentExpenses();
  }, []);

  let content;
  if (loading) {
    content = <p className="py-6 text-gray-400">Loading…</p>;
  } else if (error) {
    content = (
      <div className="py-6">
        <p className="text-sm text-red-300">{error}</p>
        <button
          onClick={getRecentExpenses}
          className="mt-3 px-4 py-2 rounded-xl border border-white/10 text-sm font-semibold"
        >
          Try again
        </button>
      </div>
    );
  } else if (expenses.length === 0) {
    content = <p className="py-6 text-gray-400">No expenses yet.</p>;
  } else {
    content = expenses.map((item) => {
      const color = getCategoryColor(item.category);
      const title = item.description || item.category;

      return (
        <div
          key={item._id}
          className="flex items-center justify-between gap-4 border-b border-white/5 py-4 last:border-b-0"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold"
              style={{ color, backgroundColor: `${color}20` }}
            >
              {title.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold">{title}</p>
              <p className="text-sm text-gray-400">
                {item.category} · {formatDate(item.date)}
              </p>
            </div>
          </div>
          <p className="shrink-0 font-bold">−{formatRupees(item.amount)}</p>
        </div>
      );
    });
  }

  return (
    <section className={card}>
      <div className="mb-2 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Recent expenses</h2>
          <p className="text-sm text-gray-400">Your last 5 transactions</p>
        </div>
        <Link
          to="/transactions"
          className="shrink-0 text-sm text-[#9587FF] transition hover:text-white"
        >
          See all
        </Link>
      </div>
      {content}
    </section>
  );
};

export default RecentExpenses;