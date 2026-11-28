import { ArrowDown, ArrowUp, Plus, RefreshCcw, Sparkle } from "lucide-react";
import React, { useEffect, useState } from "react";
import api from "../utils/api";
import AddExpenseModal from "../components/AddExpenseModal";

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

const ErrorMessage = ({ message, onRetry }) => (
  <div className="py-6">
    <p className="text-sm text-red-300">{message}</p>
    <button
      onClick={onRetry}
      className="mt-3 px-4 py-2 rounded-xl border border-white/10 text-sm font-semibold"
    >
      Try again
    </button>
  </div>
);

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

const AIInsights = () => {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);

  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState("");

  const [weekly, setWeekly] = useState(null);
  const [weeklyLoading, setWeeklyLoading] = useState(true);
  const [weeklyError, setWeeklyError] = useState("");

  const [topK, setTopK] = useState([]);
  const [topKLoading, setTopKLoading] = useState(true);
  const [topKError, setTopKError] = useState("");

  const getSummary = async () => {
    try {
      setSummaryLoading(true);
      setSummaryError("");
      const { data } = await api.get(
        `/dashboard/summary?month=${month}&year=${year}`,
      );
      setSummary(data.response);
    } catch (error) {
      setSummaryError(
        error.response?.data?.message || "Failed to fetch summary",
      );
    } finally {
      setSummaryLoading(false);
    }
  };

  const getWeeklyComparison = async () => {
    try {
      setWeeklyLoading(true);
      setWeeklyError("");
      const { data } = await api.get("/dashboard/weekly");
      setWeekly(data.report);
    } catch (error) {
      setWeeklyError(
        error.response?.data?.message || "Failed to fetch weekly report",
      );
    } finally {
      setWeeklyLoading(false);
    }
  };

  const getTopKExpenses = async () => {
    try {
      setTopKLoading(true);
      setTopKError("");
      const { data } = await api.get(
        `/dashboard/topK?k=${TOP_K}&month=${month}&year=${year}`,
      );
      setTopK(data.response);
    } catch (error) {
      setTopKError(
        error.response?.data?.message || "Failed to fetch top expenses",
      );
    } finally {
      setTopKLoading(false);
    }
  };

  useEffect(() => {
    getSummary();
    getWeeklyComparison();
    getTopKExpenses();
  }, []);

  // The larger week fills the bar; the other is compared against it
  const currentTotal = weekly?.currentTotal ?? 0;
  const previousTotal = weekly?.previousTotal ?? 0;
  const largest = Math.max(currentTotal, previousTotal);
  const barWidth = largest > 0 ? (currentTotal / largest) * 100 : 0;

  const monthName = now.toLocaleDateString("en-IN", { month: "long" });

  let summaryContent;
  if (summaryLoading) {
    summaryContent = <p className="py-6 text-gray-400">Generating…</p>;
  } else if (summaryError) {
    summaryContent = (
      <ErrorMessage message={summaryError} onRetry={getSummary} />
    );
  } else {
    summaryContent = (
      <>
        <p className="mt-6 leading-7 text-gray-200">{summary?.summary}</p>

        {summary?.tips?.length > 0 && (
          <div className="mt-5 flex gap-4 rounded-xl border border-[#8B7CFF]/20 bg-[#8B7CFF]/5 p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#8B7CFF]/15 text-[#B7ADFF]">
              <Sparkle size={16} />
            </div>
            <div>
              <p className="text-sm font-bold">Your next best moves</p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-gray-400">
                {summary.tips.map((tip, index) => (
                  <li key={index}>{tip}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </>
    );
  }

  let weeklyContent;
  if (weeklyLoading) {
    weeklyContent = <p className="py-6 text-gray-400">Loading…</p>;
  } else if (weeklyError || !weekly) {
    weeklyContent = (
      <ErrorMessage
        message={weeklyError || "No weekly data found"}
        onRetry={getWeeklyComparison}
      />
    );
  } else {
    weeklyContent = (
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

  let topContent;
  if (topKLoading) {
    topContent = <p className="py-6 text-gray-400">Loading…</p>;
  } else if (topKError) {
    topContent = (
      <ErrorMessage message={topKError} onRetry={getTopKExpenses} />
    );
  } else if (topK.length === 0) {
    topContent = (
      <p className="py-6 text-gray-400">No expenses recorded this month.</p>
    );
  } else {
    topContent = topK.map((item, index) => (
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
    <div>
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-[13px] text-gray-400 mb-1">
            {now.toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            Your AI insights
          </h1>
          <p className="text-gray-400 mt-5 text-sm">
            A clearer picture of your habits, powered by your spending history.
          </p>
        </div>

        <button
          onClick={() => setIsExpenseModalOpen(true)}
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-[#8B7CFF] px-5 text-sm font-bold text-[#100D25]"
        >
          <Plus size={16} strokeWidth={2.4} />
          Add expense
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Summary */}
        <section className={`${card} lg:col-span-3`}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold">{monthName} money snapshot</h2>
              <p className="text-sm text-gray-400">
                AI-generated monthly summary
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8B7CFF]/15 text-[#B7ADFF]">
              <Sparkle size={18} />
            </div>
          </div>

          {summaryContent}

          <button
            onClick={getSummary}
            disabled={summaryLoading}
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-[#8B7CFF] px-5 text-sm font-bold text-[#100D25] disabled:opacity-50"
          >
            <RefreshCcw
              size={16}
              className={summaryLoading ? "animate-spin" : ""}
            />
            {summaryLoading ? "Generating..." : "Refresh AI summary"}
          </button>
        </section>

        {/* Weekly comparison */}
        <section className={`${card} lg:col-span-2`}>
          <h2 className="text-lg font-bold">Weekly comparison</h2>
          <p className="text-sm text-gray-400">
            Last 7 days vs previous 7 days, excluding today
          </p>
          {weeklyContent}
        </section>

        {/* Top expenses */}
        <section className={`${card} lg:col-span-5`}>
          <div className="flex items-start justify-between gap-4 mb-2">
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
          {topContent}
        </section>
      </div>

      <AddExpenseModal
              isOpen={isExpenseModalOpen}
              onClose={() => setIsExpenseModalOpen(false)}
              
            />
      
    </div>
  );
};

export default AIInsights;