import React, { useEffect, useState } from "react";
import api from "../utils/api";
import { toast } from "react-toastify";
import { Plus, Trash } from "lucide-react";
import RecurringFormModal from "../components/RecurringFormModal";
import PageHeader from "../components/PageHeader";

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

const smallBtn =
  "h-9 rounded-xl border border-line px-4 text-sm font-semibold text-ink transition hover:bg-hover disabled:opacity-50";
const iconBtn =
  "grid h-9 w-9 place-items-center rounded-[10px] text-muted transition hover:bg-danger/10 hover:text-danger disabled:opacity-50";

const AddButton = ({ onClick, className = "" }) => (
  <button onClick={onClick} className={`btn-primary ${className}`}>
    <Plus size={16} strokeWidth={2.4} />
    Add recurring
  </button>
);

const SummaryCard = ({ label, value, children }) => (
  <section className="panel">
    <p className="text-sm text-muted">{label}</p>
    <p className="mt-3 break-words text-2xl font-bold">{value}</p>
    <p className="mt-2 text-xs text-muted">{children}</p>
  </section>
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
  <div className="flex flex-col gap-3 border-b border-line px-5 py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
      <p className="truncate font-semibold">{rule.description}</p>
      <p className="text-sm text-muted">
        {rule.category} · {rule.frequency} ·{" "}
        {rule.isActive ? `Next: ${formatDueDate(rule.nextDueDate)}` : "Paused"}
      </p>
    </div>

    <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
      <div className="sm:text-right">
        <p className="font-bold">{formatRupees(rule.amount)}</p>
        <p
          className={`text-xs ${rule.isActive ? "text-success" : "text-muted"}`}
        >
          {rule.isActive ? "Active" : "Paused"}
        </p>
      </div>

      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-danger">Delete this rule?</span>
          <button onClick={onCancelDelete} disabled={busy} className={smallBtn}>
            Cancel
          </button>
          <button
            onClick={onDelete}
            disabled={busy}
            className="h-9 rounded-xl bg-danger/10 px-4 text-sm font-semibold text-danger disabled:opacity-50"
          >
            Delete
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          <button
            onClick={rule.isActive ? onPause : onResume}
            disabled={busy}
            className={smallBtn}
          >
            {rule.isActive ? "Pause" : "Resume"}
          </button>
          <button
            onClick={onAskDelete}
            disabled={busy}
            aria-label={`Delete ${rule.description}`}
            className={iconBtn}
          >
            <Trash size={16} />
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
    content = <p className="p-6 text-muted">Loading…</p>;
  } else if (error) {
    content = (
      <div className="flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="font-semibold">Couldn't load your recurring expenses</p>
          <p className="text-sm text-muted">
            Check your connection and try again.
          </p>
        </div>
        <button onClick={getRecurringExpenses} className="btn-secondary">
          Try again
        </button>
      </div>
    );
  } else if (recurringExpenses.length === 0) {
    content = (
      <div className="p-10 text-center">
        <p className="text-lg font-bold">No recurring expenses yet</p>
        <p className="mt-1 text-sm text-muted">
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
            <p className="bg-white/5 px-5 py-2 text-xs font-semibold text-muted">
              PAUSED · {pausedRules.length}
            </p>
            {pausedRules.map(renderRow)}
          </>
        )}
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Recurring"
        intro="Subscriptions and repeat payments, logged automatically on their due date."
      >
        <AddButton onClick={() => setShowForm(true)} />
      </PageHeader>

      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Monthly recurring total" value={formatRupees(monthlyTotal)}>
          Weekly and yearly converted to monthly
        </SummaryCard>

        <SummaryCard label="Next 7 days" value={formatRupees(dueSoonTotal)}>
          {dueSoon.length} upcoming {dueSoon.length === 1 ? "payment" : "payments"}
        </SummaryCard>

        <SummaryCard label="Active schedules" value={activeRules.length}>
          {countBy("Monthly")} monthly · {countBy("Weekly")} weekly ·{" "}
          {countBy("Yearly")} yearly
        </SummaryCard>

        <SummaryCard label="Paused" value={pausedRules.length}>
          Resume anytime
        </SummaryCard>
      </div>

      <section className="panel overflow-hidden p-0!">
        <div className="border-b border-line px-5 py-4">
          <h2 className="panel-title">Your recurring expenses</h2>
          <p className="text-sm text-muted">Sorted by next due date.</p>
        </div>
        {content}
      </section>

      {showForm && (
        <RecurringFormModal
          onClose={() => setShowForm(false)}
          onCreated={(rule) => setRecurringExpenses((prev) => [...prev, rule])}
        />
      )}
    </>
  );
};

export default Recurring;