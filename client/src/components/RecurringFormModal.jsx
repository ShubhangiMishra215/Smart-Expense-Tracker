import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "react-toastify";
import api from "../utils/api";
import { CATEGORY_NAMES } from "../constants/categories";

const FREQUENCIES = ["Weekly", "Monthly", "Yearly"];

const initialForm = {
  description: "",
  amount: "",
  category: CATEGORY_NAMES[0],
  frequency: "Monthly",
  nextDueDate: "",
};

const inputClass =
  "h-11 w-full rounded-xl border border-line bg-input px-3 text-ink outline-none focus:border-accent [color-scheme:dark]";
const labelClass =
  "flex flex-col gap-1 text-sm font-semibold text-nav-active-ink";

const RecurringFormModal = ({ onClose, onCreated }) => {
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const amount = Number(form.amount.replace(/,/g, ""));

    if (!form.description.trim()) return toast.error("Enter a description");
    if (!(amount > 0)) return toast.error("Amount must be above 0");
    if (!form.nextDueDate) return toast.error("Pick a first due date");

    try {
      setSubmitting(true);
      const { data } = await api.post("/recurring", {
        ...form,
        description: form.description.trim(),
        amount,
      });
      onCreated(data.recurringExpense);
      toast.success("Recurring expense added");
      onClose();
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to add recurring expense",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:items-center"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="recurring-modal-title"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-line bg-card p-6 text-ink"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="recurring-modal-title" className="text-lg font-bold">
            Add recurring expense
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-m-2 grid h-11 w-11 place-items-center rounded-[10px] text-muted hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        <label className={labelClass}>
          Description
          <input
            type="text"
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder="Gym membership"
            className={inputClass}
          />
        </label>

        <div className="flex flex-col gap-4 sm:flex-row">
          <label className={`${labelClass} min-w-0 flex-1`}>
            Amount (₹)
            <input
              type="text"
              inputMode="decimal"
              name="amount"
              value={form.amount}
              onChange={handleChange}
              placeholder="1,200"
              className={inputClass}
            />
          </label>

          <label className={`${labelClass} min-w-0 flex-1`}>
            Category
            <select
              name="category"
              value={form.category}
              onChange={handleChange}
              className={inputClass}
            >
              {CATEGORY_NAMES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-col gap-1">
          <div
            id="freq-label"
            className="text-sm font-semibold text-nav-active-ink"
          >
            Repeats
          </div>
          <div role="group" aria-labelledby="freq-label" className="flex gap-2">
            {FREQUENCIES.map((f) => {
              const selected = form.frequency === f;
              return (
                <button
                  key={f}
                  type="button" // otherwise it would submit the form
                  aria-pressed={selected}
                  onClick={() => setForm((prev) => ({ ...prev, frequency: f }))}
                  className={`h-11 flex-1 rounded-xl border text-sm font-semibold transition ${
                    selected
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-line bg-input text-ink hover:bg-hover"
                  }`}
                >
                  {f}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className={labelClass}>
            First due date
            <input
              type="date"
              name="nextDueDate"
              value={form.nextDueDate}
              onChange={handleChange}
              aria-describedby="due-help"
              className={inputClass}
            />
          </label>
          <p id="due-help" className="text-xs text-muted">
            A past date logs the missed payments for you.
          </p>
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-11 rounded-xl border border-line px-5 font-semibold text-ink hover:bg-hover disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-11 rounded-xl bg-accent px-5 font-bold text-accent-ink disabled:opacity-60"
          >
            {submitting ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default RecurringFormModal;
