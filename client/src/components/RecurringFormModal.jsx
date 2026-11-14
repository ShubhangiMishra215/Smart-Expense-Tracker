import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "react-toastify";
import api from "../utils/api";
import { CATEGORY_NAMES } from "../constants/categories"; // adjust path

const FREQUENCIES = ["Weekly", "Monthly", "Yearly"];

const initialForm = {
  description: "",
  amount: "",
  category: CATEGORY_NAMES[0],
  frequency: "Monthly",
  nextDueDate: "",
};

const fieldClass =
  "w-full h-11 px-3.5 rounded-xl border border-[#2E2E46] bg-[#141421] text-sm font-normal text-[#F4F3FC] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8274EB] [color-scheme:dark]";
const labelClass =
  "flex flex-col gap-1.5 text-[13px] font-semibold text-[#C9C8DC]";

const RecurringFormModal = ({ onClose, onCreated }) => {
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);

  // Text inputs and selects share one handler: `name` picks the state key
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  // Close on Escape; the cleanup removes the listener when the modal unmounts
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    // The design uses a text input for amount ("1,200"), so strip commas first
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
      console.log(data)
      onCreated(data.recurringExpense)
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
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/70 p-4"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="recurring-modal-title"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[476px] flex flex-col gap-[18px] rounded-2xl border border-[#2A2A40] bg-[#131320] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.5)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <h2
            id="recurring-modal-title"
            className="text-lg font-bold tracking-tight"
          >
            Add recurring expense
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-m-2 flex h-11 w-11 items-center justify-center rounded-[10px] text-[#A9A8C0] hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {/* Description */}
        <label className={labelClass}>
          Description
          <input
            type="text"
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder="Gym membership"
            className={fieldClass}
          />
        </label>

        {/* Amount + Category */}
        <div className="flex gap-3">
          <label className={`${labelClass} flex-1 min-w-0`}>
            Amount (₹)
            <input
              type="text"
              inputMode="decimal"
              name="amount"
              value={form.amount}
              onChange={handleChange}
              placeholder="1,200"
              className={fieldClass}
            />
          </label>

          <label className={`${labelClass} flex-1 min-w-0`}>
            Category
            <select
              name="category"
              value={form.category}
              onChange={handleChange}
              className={fieldClass}
            >
              {CATEGORY_NAMES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Frequency: segmented buttons instead of a select */}
        <div className="flex flex-col gap-1.5">
          <div id="freq-label" className="text-[13px] font-semibold text-[#C9C8DC]">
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
                      ? "border-[#8B7CFF] bg-[#25213F] text-[#D5CFFF]"
                      : "border-[#2E2E46] bg-[#141421] text-[#C9C8DC] hover:border-[#3A3560]"
                  }`}
                >
                  {f}
                </button>
              );
            })}
          </div>
        </div>

        {/* First due date */}
        <div className="flex flex-col gap-1.5">
          <label className={labelClass}>
            First due date
            <input
              type="date"
              name="nextDueDate"
              value={form.nextDueDate}
              onChange={handleChange}
              aria-describedby="due-help"
              className={fieldClass}
            />
          </label>
          <p id="due-help" className="text-[13px] text-[#A9A8C0]">
            A past date logs the missed payments for you.
          </p>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-11 rounded-xl border border-[#2E2E46] bg-[#141421] px-5 text-sm font-semibold text-[#E4E0FF] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-11 rounded-xl bg-[#8B7CFF] px-5 text-sm font-bold text-[#100D25] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? "Saving…" : "Save recurring"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default RecurringFormModal;