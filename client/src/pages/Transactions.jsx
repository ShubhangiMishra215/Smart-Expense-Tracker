import { useEffect, useState } from "react";
import { Search, Pen, Trash, ChevronLeft, ChevronRight, X, Check, Plus } from "lucide-react";
import { toast } from "react-toastify";

import AddExpenseModal from "../components/AddExpenseModal";
import PageHeader from "../components/PageHeader";
import api from "../utils/api";
import { CATEGORIES, getCategoryColor } from "../constants/categories";

const emptyDraft = { amount: "", category: "", description: "", date: "" };

const iconBtn = "grid h-9 w-9 place-items-center rounded-[10px] text-muted transition";

export default function Transactions() {
  const [expenses, setExpenses] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(8);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(emptyDraft);

  const getExpenseHandler = async () => {
    try {
      setLoading(true);
      const { data } = await api.get(
        `/expenses?limit=${limit}&page=${page}&search=${encodeURIComponent(search)}`
      );
      setExpenses(data.expenses || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to fetch transactions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(getExpenseHandler, 400);
    return () => clearTimeout(timer);
  }, [page, limit, search]);

  const formatDate = (date) => {
    if (!date) return "-";
    const d = new Date(date);
    if (d.toDateString() === new Date().toDateString()) return "Today";
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  };

  const startEdit = (expense) => {
    setEditingId(expense._id);
    setDraft({
      amount: expense.amount,
      category: expense.category,
      description: expense.description || "",
      date: expense.date ? new Date(expense.date).toISOString().slice(0, 10) : "",
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft(emptyDraft);
  };

  const setField = (field, value) =>
    setDraft((prev) => ({ ...prev, [field]: value }));

  const saveEdit = async () => {
    try {
      if (!draft.amount || Number(draft.amount) <= 0) {
        toast.error("Please enter a valid amount");
        return;
      }
      await api.patch(`/expenses/${editingId}`, {
        ...draft,
        amount: Number(draft.amount),
      });
      toast.success("Expense updated successfully");
      cancelEdit();
      getExpenseHandler();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update expense");
    }
  };

  const deleteExpense = async (id) => {
    if (!window.confirm("Are you sure you want to delete this transaction?")) return;
    try {
      await api.delete(`/expenses/${id}`);
      toast.success("Transaction deleted successfully");
      if (expenses.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        getExpenseHandler();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete transaction");
    }
  };

  const handleSearch = (value) => {
    cancelEdit();
    setSearch(value);
    setPage(1);
  };

  const goToPage = (newPage) => {
    cancelEdit();
    setPage(newPage);
  };

  const handleSaved = () => {
    setIsModalOpen(false);
    if (page !== 1) setPage(1);
    else getExpenseHandler();
  };

  const rangeStart = total === 0 ? 0 : (page - 1) * limit + 1;
  const rangeEnd = Math.min(page * limit, total);

  return (
    <>
      <PageHeader
        title="Transactions"
        intro="All your spending in one place. Search, review and manage it."
      >
        <button onClick={() => setIsModalOpen(true)} className="btn-primary">
          <Plus size={16} strokeWidth={2.4} />
          Add manually
        </button>
      </PageHeader>

      {/* Search */}
      <div className="relative mb-4 w-full sm:max-w-sm">
        <Search
          size={17}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          type="text"
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="Search by description"
          aria-label="Search by description"
          className="field pl-11 pr-10"
        />
        {search && (
          <button
            onClick={() => handleSearch("")}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Table card */}
      <section className="panel">
        {loading ? (
          <p className="state-text">Loading…</p>
        ) : expenses.length === 0 ? (
          <p className="state-text">
            {search
              ? "No transactions match that description."
              : "No expenses yet. Add your first one to get started."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead>
                <tr className="border-b border-line-soft text-xs text-muted">
                  <th className="px-3 pb-3 font-medium">Description</th>
                  <th className="px-3 pb-3 font-medium">Category</th>
                  <th className="px-3 pb-3 font-medium">Date</th>
                  <th className="px-3 pb-3 text-right font-medium">Amount</th>
                  <th className="px-3 pb-3 text-right font-medium">Actions</th>
                </tr>
              </thead>

              <tbody>
                {expenses.map((expense) => {
                  const isEditing = editingId === expense._id;
                  const color = getCategoryColor(
                    isEditing ? draft.category : expense.category
                  );
                  const title = expense.description || "No description";

                  return (
                    <tr
                      key={expense._id}
                      className="border-b border-line-soft transition last:border-b-0 hover:bg-hover/50"
                    >
                      <td className="px-3 py-3.5">
                        {isEditing ? (
                          <input
                            value={draft.description}
                            onChange={(e) => setField("description", e.target.value)}
                            aria-label="Description"
                            className="field min-w-[160px]"
                          />
                        ) : (
                          <div className="flex items-center gap-3">
                            <div
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold"
                              style={{ color, backgroundColor: `${color}20` }}
                            >
                              {(expense.description || expense.category).charAt(0).toUpperCase()}
                            </div>
                            <span className="max-w-[260px] truncate font-semibold">{title}</span>
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3.5">
                        {isEditing ? (
                          <select
                            value={draft.category}
                            onChange={(e) => setField("category", e.target.value)}
                            aria-label="Category"
                            className="field w-36"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c.name} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium"
                            style={{ color, backgroundColor: `${color}20` }}
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            {expense.category}
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-3.5">
                        {isEditing ? (
                          <input
                            type="date"
                            value={draft.date}
                            onChange={(e) => setField("date", e.target.value)}
                            aria-label="Date"
                            className="field w-40"
                          />
                        ) : (
                          <span className="whitespace-nowrap text-sm text-muted">
                            {formatDate(expense.date)}
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-3.5 text-right">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            value={draft.amount}
                            onChange={(e) => setField("amount", e.target.value)}
                            aria-label="Amount"
                            className="field w-28 text-right"
                          />
                        ) : (
                          <span className="whitespace-nowrap font-bold">
                            −₹{Number(expense.amount).toLocaleString("en-IN")}
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          {isEditing ? (
                            <>
                              <button
                                onClick={saveEdit}
                                title="Save"
                                aria-label="Save"
                                className={`${iconBtn} text-success hover:bg-success/10`}
                              >
                                <Check size={17} />
                              </button>
                              <button
                                onClick={cancelEdit}
                                title="Cancel"
                                aria-label="Cancel"
                                className={`${iconBtn} hover:bg-hover hover:text-ink`}
                              >
                                <X size={17} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => startEdit(expense)}
                                title="Edit"
                                aria-label="Edit"
                                className={`${iconBtn} hover:bg-accent/10 hover:text-accent`}
                              >
                                <Pen size={16} />
                              </button>
                              <button
                                onClick={() => deleteExpense(expense._id)}
                                title="Delete"
                                aria-label="Delete"
                                className={`${iconBtn} hover:bg-danger/10 hover:text-danger`}
                              >
                                <Trash size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer */}
        {!loading && expenses.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-line-soft pt-4 sm:flex-row">
            <p className="text-sm text-muted">
              Showing {rangeStart}–{rangeEnd} of {total}
            </p>

            <div className="flex items-center gap-3">
              <button
                disabled={page <= 1}
                onClick={() => goToPage(Math.max(1, page - 1))}
                aria-label="Previous page"
                className="btn-secondary"
              >
                <ChevronLeft size={16} />
                <span className="hidden sm:inline">Previous</span>
              </button>

              <span className="text-sm text-muted">
                Page {page} of {totalPages}
              </span>

              <button
                disabled={page >= totalPages}
                onClick={() => goToPage(Math.min(totalPages, page + 1))}
                aria-label="Next page"
                className="btn-secondary"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </section>

      <AddExpenseModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={handleSaved}
      />
    </>
  );
}