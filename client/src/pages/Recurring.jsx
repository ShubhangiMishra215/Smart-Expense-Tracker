import React, { useEffect, useState } from "react";
import api from "../utils/api";
import { toast } from "react-toastify";
import { Plus, Trash } from "lucide-react";
import RecurringFormModal from "../components/RecurringFormModal";

// Helpers (plain functions, no state)
const monthlyEquivalent = (rule) => {
  if (rule.frequency === "Weekly") return (rule.amount * 52) / 12;
  if (rule.frequency === "Yearly") return rule.amount / 12;
  return rule.amount;
};

const formatRupees = (n) =>
  `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const formatDueDate = (iso) => {
  const due = new Date(iso);
  if (due.toDateString() === new Date().toDateString()) return "Today";
  return due.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const AddButton = ({ onClick, className = "" }) => (
  <button
    onClick={onClick}
    className={`inline-flex h-11 items-center gap-2 rounded-xl bg-[#8B7CFF] px-5 text-sm font-bold text-[#100D25] ${className}`}
  >
    <Plus size={16} strokeWidth={2.4} />
    Add recurring
  </button>
);

// One row. Gets everything it needs through props.
const RecurringRow = ({
  rule,
  busy,
  confirming,
  onPause,
  onResume,
  onAskDelete,
  onCancelDelete,
  onDelete,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-white/5">
    <div>
      <p className="font-semibold">{rule.description}</p>
      <p className="text-sm text-gray-400">
        {rule.category} · {rule.frequency} ·{" "}
        {rule.isActive ? `Next: ${formatDueDate(rule.nextDueDate)}` : "Paused"}
      </p>
    </div>

    <div className="flex items-center gap-4">
      <div className="text-right">
        <p className="font-bold">{formatRupees(rule.amount)}</p>
        <p className="text-xs text-gray-400">
          {rule.isActive ? "Active" : "Paused"}
        </p>
      </div>

      {confirming ? (
        <div className="flex items-center gap-2">
          <span className="text-sm text-red-300">Delete this rule?</span>
          <button
            onClick={onCancelDelete}
            disabled={busy}
            className="px-4 py-2 rounded-xl border border-white/10 text-sm"
          >
            Cancel
          </button>
          <button
            onClick={onDelete}
            disabled={busy}
            className="px-4 py-2 rounded-xl bg-red-500/20 text-red-300 text-sm font-semibold"
          >
            Delete
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          <button
            onClick={rule.isActive ? onPause : onResume}
            disabled={busy}
            className="px-4 py-2 rounded-xl border border-white/10 text-sm font-semibold disabled:opacity-50"
          >
            {rule.isActive ? "Pause" : "Resume"}
          </button>
          <button
            onClick={onAskDelete}
            disabled={busy}
            aria-label={`Delete ${rule.description}`}
            className="p-2 text-red-300 disabled:opacity-50"
          >
            <Trash size={18} />
          </button>
        </div>
      )}
    </div>
  </div>
);

const Recurring = () => {
  const [loading, setLoading] = useState(true); // only for the initial list load
  const [error, setError] = useState(false);
  const [recurringExpenses, setRecurringExpenses] = useState([]);
  const [busyId, setBusyId] = useState(null); // which row is mid-request
  const [confirmId, setConfirmId] = useState(null); // which row shows "Delete this rule?"
  const [showForm, setShowForm] = useState(false); // is the add modal open?

  const getRecurringExpenses = async () => {
    try {
      setLoading(true);
      setError(false);
      const { data } = await api.get("/recurring?status=all");
      setRecurringExpenses(data.recurringExpenses);
    } catch (err) {
      setError(true);
      toast.error(
        err.response?.data?.message || "Failed to fetch recurring expenses",
      );
    } finally {
      setLoading(false);
    }
  };

  // pause/resume return the full updated rule under `expense`
  const replaceRule = (updated) =>
    setRecurringExpenses((prev) =>
      prev.map((r) => (r._id === updated._id ? updated : r)),
    );

  const pauseRecurringExpense = async (id) => {
    try {
      setBusyId(id);
      const { data } = await api.patch(`/recurring/${id}/pause`);
      replaceRule(data.expense);
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to pause recurring expense",
      );
    } finally {
      setBusyId(null);
    }
  };

  const resumeRecurringExpense = async (id) => {
    try {
      setBusyId(id);
      const { data } = await api.patch(`/recurring/${id}/resume`);
      replaceRule(data.expense);
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to resume recurring expense",
      );
    } finally {
      setBusyId(null);
    }
  };

  // delete returns 204 with no body, so nothing to read from the response
  const deleteRecurringExpense = async (id) => {
    try {
      setBusyId(id);
      await api.delete(`/recurring/${id}`);
      setRecurringExpenses((prev) => prev.filter((r) => r._id !== id));
      toast.success("Recurring expense deleted");
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to delete recurring expense",
      );
    } finally {
      setBusyId(null);
      setConfirmId(null);
    }
  };

  useEffect(() => {
    getRecurringExpenses();
  }, []);

  // ---- Everything below is calculated on every render, no extra state ----
  const byDueDate = (a, b) => new Date(a.nextDueDate) - new Date(b.nextDueDate);
  const activeRules = recurringExpenses.filter((r) => r.isActive).sort(byDueDate);
  const pausedRules = recurringExpenses.filter((r) => !r.isActive);

  const monthlyTotal = Math.round(
    activeRules.reduce((sum, r) => sum + monthlyEquivalent(r), 0),
  );

  // "Next 7 days": active rules due before the end of the 7th day from today
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const windowEnd = new Date(startOfToday);
  windowEnd.setDate(windowEnd.getDate() + 8);
  const dueSoon = activeRules.filter((r) => new Date(r.nextDueDate) < windowEnd);
  const dueSoonTotal = dueSoon.reduce((sum, r) => sum + r.amount, 0);

  const countBy = (freq) => activeRules.filter((r) => r.frequency === freq).length;

  const renderRow = (rule) => (
    <RecurringRow
      key={rule._id}
      rule={rule}
      busy={busyId === rule._id}
      confirming={confirmId === rule._id}
      onPause={() => pauseRecurringExpense(rule._id)}
      onResume={() => resumeRecurringExpense(rule._id)}
      onAskDelete={() => setConfirmId(rule._id)}
      onCancelDelete={() => setConfirmId(null)}
      onDelete={() => deleteRecurringExpense(rule._id)}
    />
  );

  // First matching case wins: loading, then error, then empty, then the list
  let content;
  if (loading) {
    content = <p className="p-6 text-gray-400">Loading…</p>;
  } else if (error) {
    content = (
      <div className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-semibold">Couldn't load your recurring expenses</p>
          <p className="text-sm text-gray-400">
            Check your connection and try again.
          </p>
        </div>
        <button
          onClick={getRecurringExpenses}
          className="px-4 py-2 rounded-xl border border-white/10 text-sm font-semibold"
        >
          Try again
        </button>
      </div>
    );
  } else if (recurringExpenses.length === 0) {
    content = (
      <div className="p-10 text-center">
        <p className="text-lg font-bold">No recurring expenses yet</p>
        <p className="text-sm text-gray-400 mt-1">
          Add subscriptions, rent or bills once and Moneta logs them on every
          due date.
        </p>
        <AddButton onClick={() => setShowForm(true)} className="mt-4" />
      </div>
    );
  } else {
    content = (
      <>
        {activeRules.map(renderRow)}
        {pausedRules.length > 0 && (
          <>
            <p className="px-5 py-2 text-xs font-semibold text-gray-400 bg-white/5">
              PAUSED · {pausedRules.length}
            </p>
            {pausedRules.map(renderRow)}
          </>
        )}
      </>
    );
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-[13px] text-gray-400 mb-1">
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          <h1 className="text-3xl font-bold tracking-tight">Recurring</h1>
          <p className="text-gray-400 mt-5 text-sm">
            Subscriptions and repeat payments, logged automatically on their due
            date.
          </p>
        </div>

        <AddButton onClick={() => setShowForm(true)} />
      </div>

      <div className="flex flex-wrap gap-4 mb-6">
        <div className="flex-1 min-w-[200px] bg-[#131320] border border-white/10 rounded-2xl p-5">
          <p className="text-sm text-gray-400">Monthly recurring total</p>
          <p className="text-3xl font-bold mt-2">{formatRupees(monthlyTotal)}</p>
          <p className="text-sm text-gray-400 mt-1">
            Weekly and yearly converted to monthly
          </p>
        </div>

        <div className="flex-1 min-w-[200px] bg-[#131320] border border-white/10 rounded-2xl p-5">
          <p className="text-sm text-gray-400">Next 7 days</p>
          <p className="text-3xl font-bold mt-2">{formatRupees(dueSoonTotal)}</p>
          <p className="text-sm text-gray-400 mt-1">
            {dueSoon.length} upcoming {dueSoon.length === 1 ? "payment" : "payments"}
          </p>
        </div>

        <div className="flex-1 min-w-[200px] bg-[#131320] border border-white/10 rounded-2xl p-5">
          <p className="text-sm text-gray-400">Active schedules</p>
          <p className="text-3xl font-bold mt-2">{activeRules.length}</p>
          <p className="text-sm text-gray-400 mt-1">
            {countBy("Monthly")} monthly · {countBy("Weekly")} weekly ·{" "}
            {countBy("Yearly")} yearly
          </p>
        </div>

        <div className="flex-1 min-w-[200px] bg-[#131320] border border-white/10 rounded-2xl p-5">
          <p className="text-sm text-gray-400">Paused</p>
          <p className="text-3xl font-bold mt-2">{pausedRules.length}</p>
          <p className="text-sm text-gray-400 mt-1">Resume anytime</p>
        </div>
      </div>

      <section className="bg-[#131320] border border-white/10 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10">
          <h2 className="text-lg font-bold">Your recurring expenses</h2>
          <p className="text-sm text-gray-400">Sorted by next due date.</p>
        </div>
        {content}
      </section>

      {showForm && (
        <RecurringFormModal
          onClose={() => setShowForm(false)}
          onCreated={(rule) => setRecurringExpenses((prev) => [...prev, rule])}
        />
      )}
    </div>
  );
};

export default Recurring;