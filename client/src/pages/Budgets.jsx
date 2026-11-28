import { useEffect, useState } from "react";
import { Pen, Trash, Plus } from "lucide-react";
import { toast } from "react-toastify";

import api from "../utils/api";
import AddExpenseModal from "../components/AddExpenseModal";
import BudgetModal from "../components/BudgetModal";
import PageHeader from "../components/PageHeader";
import { getCategoryColor } from "../constants/categories";

// Outside the component: created once, not on every render
const STATUS_STYLES = {
  ok: { bar: null, text: "text-muted", message: null },
  warning: {
    bar: "var(--color-warning)",
    text: "text-warning",
    message: "Almost at your limit",
  },
  exceeded: {
    bar: "var(--color-danger)",
    text: "text-danger",
    message: "Over budget",
  },
};

const formatINR = (value) => `₹${value.toLocaleString("en-IN")}`;

const iconBtn = "grid h-9 w-9 place-items-center rounded-[10px] text-muted transition";

const SummaryCard = ({ label, value, valueCls = "", children }) => (
  <section className="panel">
    <p className="text-sm text-muted">{label}</p>
    <p className={`mt-3 break-words text-2xl font-bold ${valueCls}`}>{value}</p>
    <p className="mt-2 text-xs text-muted">{children}</p>
  </section>
);

const Budgets = () => {
  const [loading, setLoading] = useState(true);
  const [statuses, setStatuses] = useState([]);

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [budgetToEdit, setBudgetToEdit] = useState(null);

  const getBudgetStatus = async () => {
    try {
      const { data } = await api.get("/budgets/status");
      setStatuses(data.statuses);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to fetch budgets");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getBudgetStatus();
  }, []);

  const handleExpenseSaved = () => {
    setIsExpenseModalOpen(false);
    getBudgetStatus();
  };

  const openCreate = () => {
    setBudgetToEdit(null);
    setIsBudgetModalOpen(true);
  };

  const openEdit = (item) => {
    setBudgetToEdit(item);
    setIsBudgetModalOpen(true);
  };

  const handleBudgetSaved = () => {
    setIsBudgetModalOpen(false);
    setBudgetToEdit(null);
    getBudgetStatus();
  };

  const deleteBudget = async (category) => {
    if (!window.confirm(`Delete the ${category} budget?`)) return;
    try {
      await api.delete(`/budgets/${encodeURIComponent(category)}`);
      toast.success("Budget deleted");
      getBudgetStatus();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete budget");
    }
  };

  const totalLimit = statuses.reduce((sum, item) => sum + item.limit, 0);
  const totalSpent = statuses.reduce((sum, item) => sum + item.spent, 0);
  const totalPercent =
    totalLimit === 0 ? 0 : Math.round((totalSpent / totalLimit) * 100);

  const today = new Date();
  const lastDate = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const remainingDays = lastDate.getDate() - today.getDate();

  const isOverTotal = totalSpent > totalLimit;
  const remainingTotal = Math.abs(totalLimit - totalSpent);

  const alertCount = statuses.filter(
    (item) => item.status === "warning" || item.status === "exceeded",
  ).length;

  return (
    <>
      <PageHeader
        title="Budgets & limits"
        intro="Set category-wise limits and catch overspending before it happens."
      >
        <button
          onClick={() => setIsExpenseModalOpen(true)}
          className="btn-primary"
        >
          <Plus size={16} strokeWidth={2.4} />
          Add expense
        </button>
      </PageHeader>

      {loading ? (
        <section className="panel">
          <p className="state-text">Loading…</p>
        </section>
      ) : statuses.length === 0 ? (
        <section className="panel text-center">
          <p className="state-text">
            No budgets yet. Set a monthly limit for a category to start tracking.
          </p>
          <button onClick={openCreate} className="btn-primary mb-4">
            <Plus size={16} strokeWidth={2.4} />
            Create category budget
          </button>
        </section>
      ) : (
        <>
          {/* Summary cards */}
          <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard label="Total monthly limit" value={formatINR(totalLimit)}>
              Across {statuses.length}{" "}
              {statuses.length === 1 ? "category" : "categories"}
            </SummaryCard>

            <SummaryCard label="Spent so far" value={formatINR(totalSpent)}>
              <span className="font-semibold text-success">{totalPercent}%</span>{" "}
              of total limit
            </SummaryCard>

            <SummaryCard
              label={isOverTotal ? "Over budget by" : "Remaining"}
              value={formatINR(remainingTotal)}
              valueCls={isOverTotal ? "text-danger" : ""}
            >
              {remainingDays} days left in month
            </SummaryCard>

            <SummaryCard label="Budget alerts" value={alertCount}>
              <span
                className={`font-semibold ${
                  alertCount > 0 ? "text-danger" : "text-success"
                }`}
              >
                {alertCount > 0 ? "Needs attention" : "All on track"}
              </span>
            </SummaryCard>
          </div>

          {/* Category cards */}
          <div className="mb-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {statuses.map((item) => {
              const isOver = item.spent > item.limit;
              const diff = Math.abs(item.limit - item.spent);
              const style = STATUS_STYLES[item.status] || STATUS_STYLES.ok;
              const color = getCategoryColor(item.category);
              const barWidth = Math.min(item.percentUsed, 100);

              return (
                <section key={item.category} className="panel">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold"
                        style={{ color, backgroundColor: `${color}20` }}
                      >
                        {item.category.charAt(0)}
                      </div>
                      <h2 className="panel-title truncate">{item.category}</h2>
                    </div>

                    <div className="flex shrink-0 gap-1">
                      <button
                        onClick={() => openEdit(item)}
                        title="Edit limit"
                        aria-label={`Edit ${item.category} budget`}
                        className={`${iconBtn} hover:bg-accent/10 hover:text-accent`}
                      >
                        <Pen size={16} />
                      </button>
                      <button
                        onClick={() => deleteBudget(item.category)}
                        title="Delete budget"
                        aria-label={`Delete ${item.category} budget`}
                        className={`${iconBtn} hover:bg-danger/10 hover:text-danger`}
                      >
                        <Trash size={16} />
                      </button>
                    </div>
                  </div>

                  <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
                    <span className="text-2xl font-bold">
                      {formatINR(item.spent)}
                    </span>
                    <span className="text-xs text-muted">
                      / {formatINR(item.limit)}
                    </span>
                  </p>

                  <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor: style.bar || color,
                      }}
                    />
                  </div>

                  <p className={`mt-3 text-xs ${style.text}`}>
                    {Math.round(item.percentUsed)}% used ·{" "}
                    {isOver
                      ? `${formatINR(diff)} over`
                      : style.message || `${formatINR(diff)} remaining`}
                  </p>
                </section>
              );
            })}
          </div>

          <button onClick={openCreate} className="btn-secondary">
            <Plus size={16} />
            Create category budget
          </button>
        </>
      )}

      <AddExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        onSaved={handleExpenseSaved}
      />

      <BudgetModal
        isOpen={isBudgetModalOpen}
        onClose={() => {
          setIsBudgetModalOpen(false);
          setBudgetToEdit(null);
        }}
        onSaved={handleBudgetSaved}
        budgetToEdit={budgetToEdit}
        existingBudgets={statuses}
      />
    </>
  );
};

export default Budgets;