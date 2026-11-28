import { useEffect, useState } from "react";
import api from "../utils/api";

const money = (n) =>
  n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

export default function GroupDetailsModal({
  group,
  currentUserId,
  onClose,
  onSettle,
}) {
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState({
    version: null,
    balances: [],
    error: "",
  });
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let ignore = false;

    const loadBalances = async () => {
      try {
        const { data } = await api.get(`/groups/${group.id}/balances`);
        if (ignore) return;
        setLoaded({ version, balances: data.balances, error: "" });
      } catch (err) {
        if (ignore) return;
        setLoaded({
          version,
          balances: [],
          error: err.response?.data?.message || "Failed to load balances",
        });
      }
    };

    loadBalances();
    return () => {
      ignore = true;
    };
  }, [group.id, version]);

  const loading = loaded.version !== version;
  const balances = loading ? [] : loaded.balances;
  const debtors = balances.filter((m) => m.balance < 0);
  const creditors = balances.filter((m) => m.balance > 0);

  const sender = debtors.find((m) => m.user === from);
  const receiver = creditors.find((m) => m.user === to);
  const max =
    sender && receiver ? Math.min(-sender.balance, receiver.balance) : 0;

  const label = (m) =>
    m.user === currentUserId ? `${m.name} (you)` : m.name;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!sender || !receiver) {
      setError("Select who paid and who received");
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      setError("Enter a valid amount with up to 2 decimals");
      return;
    }
    if (Math.round(Number(amount) * 100) > Math.round(max * 100)) {
      setError(`Amount can't exceed ₹${money(max)}`);
      return;
    }

    setError("");
    setSaving(true);
    const success = await onSettle(group.id, {
      from,
      to,
      amount: Number(amount),
    });
    setSaving(false);

    if (success) {
      setFrom("");
      setTo("");
      setAmount("");
      setVersion((v) => v + 1);
    }
  };

    const labelClass =
    "flex flex-col gap-1 text-sm font-semibold text-nav-active-ink";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="panel flex max-h-[90vh] w-full max-w-md flex-col gap-4 overflow-y-auto">
        <h2 className="break-words text-lg font-bold">{group.name}</h2>

        {loading ? (
          <p className="state-text">Loading…</p>
        ) : loaded.error ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-danger">{loaded.error}</p>
            <button
              type="button"
              onClick={() => setVersion((v) => v + 1)}
              className="btn-secondary shrink-0"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {balances.map((m) => (
                <li
                  key={m.user}
                  className="flex flex-wrap justify-between gap-x-3 gap-y-1 rounded-[10px] border border-line-soft px-3 py-2.5 text-sm"
                >
                  <span className="font-semibold">{label(m)}</span>
                  <span
                    className={
                      m.balance > 0
                        ? "text-success"
                        : m.balance < 0
                          ? "text-warning"
                          : "text-muted"
                    }
                  >
                    {m.balance > 0
                      ? `Gets back ₹${money(m.balance)}`
                      : m.balance < 0
                        ? `Owes ₹${money(-m.balance)}`
                        : "Settled up"}
                  </span>
                </li>
              ))}
            </ul>

            {debtors.length > 0 && (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="flex flex-col gap-3 border-t border-line-soft pt-4"
              >
                <h3 className="panel-title">Record a payment</h3>

                <label className={labelClass}>
                  Who paid
                  <select
                    value={from}
                    onChange={(e) => {
                      setFrom(e.target.value);
                      setAmount("");
                      setError("");
                    }}
                    disabled={saving}
                    className="field"
                  >
                    <option value="">Select</option>
                    {debtors.map((m) => (
                      <option key={m.user} value={m.user}>
                        {label(m)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={labelClass}>
                  Who received
                  <select
                    value={to}
                    onChange={(e) => {
                      setTo(e.target.value);
                      setAmount("");
                      setError("");
                    }}
                    disabled={saving}
                    className="field"
                  >
                    <option value="">Select</option>
                    {creditors.map((m) => (
                      <option key={m.user} value={m.user}>
                        {label(m)}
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
                    disabled={saving}
                    className="field"
                  />
                </label>

                {max > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmount(max.toFixed(2))}
                    disabled={saving}
                    className="self-start text-sm font-semibold text-accent-soft hover:text-accent"
                  >
                    Use maximum: ₹{money(max)}
                  </button>
                )}

                {error && <p className="text-sm text-danger">{error}</p>}

                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? "Saving..." : "Record payment"}
                </button>
              </form>
            )}
          </>
        )}

        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className="btn-secondary shrink-0 self-end"
        >
          Close
        </button>
      </div>
    </div>
  );
}