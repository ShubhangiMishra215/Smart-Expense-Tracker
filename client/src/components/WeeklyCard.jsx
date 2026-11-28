import React, { useEffect, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import api from "../utils/api";

const card = "bg-[#131320] border border-white/10 rounded-2xl p-6";

const formatRupees = (n) =>
  `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const WeeklyChange = ({ percent }) => {
  if (percent === null) {
    return (
      <p className="text-sm text-gray-400">
        No spending in the previous 7 days to compare
      </p>
    );
  }
  if (percent === 0) {
    return <p className="text-sm text-gray-400">No change</p>;
  }

  const increased = percent > 0;
  const Icon = increased ? ArrowUp : ArrowDown;

  return (
    <p className="flex items-center gap-1 text-sm">
      <span
        className={`flex items-center gap-1 font-bold ${
          increased ? "text-red-300" : "text-emerald-300"
        }`}
      >
        <Icon size={14} />
        {Math.abs(percent)}%
      </span>
      <span className="text-gray-400">
        {increased ? "higher" : "lower"} than the previous 7 days
      </span>
    </p>
  );
};

const WeeklyCard = ({ className = "" }) => {
  const [weekly, setWeekly] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const getWeeklyComparison = async () => {
    try {
      setLoading(true);
      setError("");
      const { data } = await api.get("/dashboard/weekly");
      setWeekly(data.report);
    } catch (error) {
      setError(
        error.response?.data?.message || "Failed to fetch weekly report",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getWeeklyComparison();
  }, []);

  // The bar shows this week against the larger of the two weeks
  const currentTotal = weekly?.currentTotal ?? 0;
  const previousTotal = weekly?.previousTotal ?? 0;
  const largest = Math.max(currentTotal, previousTotal);
  const barWidth = largest > 0 ? (currentTotal / largest) * 100 : 0;

  let content;
  if (loading) {
    content = <p className="py-6 text-gray-400">Loading…</p>;
  } else if (error || !weekly) {
    content = (
      <div className="py-6">
        <p className="text-sm text-red-300">
          {error || "No weekly data found"}
        </p>
        <button
          onClick={getWeeklyComparison}
          className="mt-3 px-4 py-2 rounded-xl border border-white/10 text-sm font-semibold"
        >
          Try again
        </button>
      </div>
    );
  } else {
    content = (
      <>
        <p className="mt-6 text-3xl font-bold">{formatRupees(currentTotal)}</p>
        <div className="mt-2">
          <WeeklyChange percent={weekly.percentChange} />
        </div>

        <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-[#8B7CFF] transition-all duration-500"
            style={{ width: `${barWidth}%` }}
          />
        </div>

        <div className="mt-3 flex justify-between gap-3 text-xs text-gray-400">
          <span>Previous 7 days · {formatRupees(previousTotal)}</span>
          <span className="text-right">
            Last 7 days · {formatRupees(currentTotal)}
          </span>
        </div>
      </>
    );
  }

  return (
    <section className={`${card} ${className}`}>
      <h2 className="text-lg font-bold">Weekly comparison</h2>
      <p className="text-sm text-gray-400">
        Last 7 days vs previous 7 days, excluding today
      </p>
      {content}
    </section>
  );
};

export default WeeklyCard;