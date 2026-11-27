import { useEffect, useState } from "react";
import api from "../utils/api";
import { CATEGORY_NAMES } from "../constants/categories";

const today = () => {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
};

export default function GroupExpenseModal({
  groups,
  currentUserId,
  onClose,
  onAdd,
}) {
  const [groupId, setGroupId] = useState(
    groups.length === 1 ? groups[0].id : "",
  );
  const [loaded, setLoaded] = useState({
    groupId: null,
    members: [],
    error: "",
  });
  const [payer, setPayer] = useState("");
  const [excluded, setExcluded] = useState([]);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(today);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!groupId) return;
    let ignore = false;

    const loadMembers = async () => {
      try {
        const { data } = await api.get(`/groups/${groupId}/balances`);
        if (ignore) return;
        const me = data.balances.find((m) => m.user === currentUserId);
        setPayer(me ? me.user : data.balances[0]?.user || "");
        setExcluded([]);
        setLoaded({ groupId, members: data.balances, error: "" });
      } catch (err) {
        if (ignore) return;
        setLoaded({
          groupId,
          members: [],
          error: err.response?.data?.message || "Failed to load members",
        });
      }
    };

    loadMembers();
    return () => {
      ignore = true;
    };
  }, [groupId, currentUserId]);

  const ready = Boolean(groupId) && loaded.groupId === groupId;
  const members = ready ? loaded.members : [];
  const participantIds = members
    .filter((m) => m.user === payer || !excluded.includes(m.user))
    .map((m) => m.user);

  const totalPaise = Math.round(Number(amount) * 100);
  const count = participantIds.length;
  const basePaise = count ? Math.floor(totalPaise / count) : 0;
  const payerPaise = count ? basePaise + (totalPaise % count) : 0;

  const toggleMember = (id) => {
    setExcluded((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!ready || !payer) {
      setError("Select a group and a payer");
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || totalPaise <= 0) {
      setError("Enter a valid amount with up to 2 decimals");
      return;
    }
    if (totalPaise < count) {
      setError("Amount is too small to split");
      return;
    }
    if (!description.trim()) {
      setError("Description is required");
      return;
    }

    const body = {
      payer,
      amount: Number(amount),
      category,
      description: description.trim(),
      splitType: "equal",
      participantIds,
    };
    if (date) body.date = date;

    setError("");
    setSaving(true);
    const success = await onAdd(groupId, body);
    setSaving(false);
    if (success) onClose();
  };

  const inputClass =
    "h-11 w-full rounded-xl border border-line bg-input px-3 text-ink outline-none focus:border-accent [color-scheme:dark]";
  const labelClass =
    "flex flex-col gap-1 text-sm font-semibold text-nav-active-ink";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex max-h-[90vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-2xl border border-line bg-card p-6 text-ink"
      >
        <h2 className="text-lg font-bold">Add group expense</h2>

        <label className={labelClass}>
          Group
          <select
            value={groupId}
            onChange={(e) => {
              setGroupId(e.target.value);
              setError("");
            }}
            disabled={saving}
            className={inputClass}
          >
            <option value="">Select a group</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>

        <label className={labelClass}>
          Amount (₹)
          <input
            type="number"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={inputClass}
          />
        </label>

        <label className={labelClass}>
          Description
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputClass}
          />
        </label>

        <label className={labelClass}>
          Category
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={inputClass}
          >
            {CATEGORY_NAMES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <label className={labelClass}>
          Date
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass}
          />
        </label>

        {groupId && !ready && (
          <p className="text-sm text-gray-400">Loading members...</p>
        )}
        {ready && loaded.error && (
          <p className="text-sm text-danger">{loaded.error}</p>
        )}

        {members.length > 0 && (
          <>
            <label className={labelClass}>
              Paid by
              <select
                value={payer}
                onChange={(e) => setPayer(e.target.value)}
                className={inputClass}
              >
                {members.map((m) => (
                  <option key={m.user} value={m.user}>
                    {m.user === currentUserId ? `${m.name} (you)` : m.name}
                  </option>
                ))}
              </select>
            </label>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-semibold text-nav-active-ink">
                Split equally between
              </legend>
              {members.map((m) => (
                <label key={m.user} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={participantIds.includes(m.user)}
                    disabled={m.user === payer}
                    onChange={() => toggleMember(m.user)}
                  />
                  {m.name}
                  {m.user === payer && " (payer)"}
                </label>
              ))}
            </fieldset>

            {totalPaise >= count && count > 0 && (
              <p className="text-sm text-gray-400">
                Payer's share: ₹{(payerPaise / 100).toFixed(2)}
                {count > 1 &&
                  ` · Others: ₹${(basePaise / 100).toFixed(2)} each`}
              </p>
            )}
          </>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-11 rounded-xl border border-line px-5 font-semibold text-ink hover:bg-hover disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || members.length === 0}
            className="h-11 rounded-xl bg-accent px-5 font-bold text-accent-ink disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}