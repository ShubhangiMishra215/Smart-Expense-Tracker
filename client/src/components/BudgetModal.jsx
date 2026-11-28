import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "react-toastify";

import api from "../utils/api";
import { CATEGORIES } from "../constants/categories";

const labelCls = "mb-2 block text-sm font-semibold text-nav-active-ink";

export default function BudgetModal({
  isOpen,
  onClose,
  onSaved,
  budgetToEdit, // null = create mode
  existingBudgets, // the statuses array
}) {
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState("");
  const [saving, setSaving] = useState(false);

  // Reset the form every time the modal opens
  useEffect(() => {
    if (!isOpen) return;
    setCategory(budgetToEdit ? budgetToEdit.category : "");
    setLimit(budgetToEdit ? String(budgetToEdit.limit) : "");
  }, [isOpen, budgetToEdit]);

  if (!isOpen) return null;

  const isEdit = Boolean(budgetToEdit);
  const existing = existingBudgets.find((b) => b.category === category);
  const isUpdate = isEdit || Boolean(existing);

  const handleCategoryChange = (value) => {
    setCategory(value);
    // Picking a category that already has a budget prefills its limit
    const found = existingBudgets.find((b) => b.category === value);
    setLimit(found ? String(found.limit) : "");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!category) {
      toast.error("Please select a category");
      return;
    }
    if (!limit || Number(limit) <= 0) {
      toast.error("Please enter a limit greater than 0");
      return;
    }

    try {
      setSaving(true);
      await api.post("/budgets", { category, limit: Number(limit) });
      toast.success(isUpdate ? "Budget updated" : "Budget created");
      onSaved();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save budget");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="panel max-h-[90vh] w-full max-w-md overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">
              {isEdit ? "Edit budget" : "Create category budget"}
            </h2>
            <p className="mt-1 text-sm text-muted">
              Set a monthly spending limit for a category.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-muted transition hover:bg-hover hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="budget-category" className={labelCls}>
              Category
            </label>
            <select
              id="budget-category"
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value)}
              disabled={isEdit}
              className="field"
            >
              <option value="" disabled>
                Select a category
              </option>
              {CATEGORIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            {!isEdit && existing && (
              <p className="mt-2 text-xs text-warning">
                This category already has a budget. Saving will update its limit.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="budget-limit" className={labelCls}>
              Monthly limit (₹)
            </label>
            <input
              id="budget-limit"
              type="number"
              min="1"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              placeholder="e.g. 5000"
              className="field"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? "Saving..." : isUpdate ? "Update budget" : "Save budget"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}