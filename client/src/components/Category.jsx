import React, { useEffect, useState } from "react";
import api from "../utils/api";
import { getCategoryColor } from "../constants/categories";

const card = "bg-[#131320] border border-white/10 rounded-2xl p-6";

const formatRupees = (n) =>
  `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const CategoryBreakdown = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expense, setExpense] = useState([]);

  const getExpenseByCategory = async () => {
    try {
      setLoading(true);
      setError("");
      const { data } = await api.get("/dashboard/category");
      setExpense(data.report.breakdown);
    } catch (error) {
      setError(error.response?.data?.message || "Failed to fetch categories");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getExpenseByCategory();
  }, []);

  const month = new Date().toLocaleDateString("en-IN", { month: "long" });

  let content;
  if (loading) {
    content = <p className="py-6 text-gray-400">Loading…</p>;
  } else if (error) {
    content = (
      <div className="py-6">
        <p className="text-sm text-red-300">{error}</p>
        <button
          onClick={getExpenseByCategory}
          className="mt-3 px-4 py-2 rounded-xl border border-white/10 text-sm font-semibold"
        >
          Try again
        </button>
      </div>
    );
  } else if (expense.length === 0) {
    content = <p className="py-6 text-gray-400">No spending this month.</p>;
  } else {
    content = (
      <div className="mt-6 space-y-5">
        {expense.map((item) => (
          <div key={item.category}>
            <div className="flex items-center justify-between gap-4 text-sm">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: getCategoryColor(item.category) }}
                />
                <span className="font-semibold">{item.category}</span>
              </div>
              <span className="font-bold">{formatRupees(item.amount)}</span>
            </div>

            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${item.percentage}%`,
                  backgroundColor: getCategoryColor(item.category),
                }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <section className={card}>
      <h2 className="text-lg font-bold">Spending by category</h2>
      <p className="text-sm text-gray-400">{month} so far</p>
      {content}
    </section>
  );
};

export default CategoryBreakdown;