import { useRef, useState } from "react";
import api from "../utils/api";

export default function CreateGroupModal({
  isOpen,
  onClose,
  onCreate,
  currentUserId,
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [foundUser, setFoundUser] = useState(null);
  const [members, setMembers] = useState([]);
  const [error, setError] = useState("");
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const latestSearch = useRef(0);

  if (!isOpen) return null;

  // Clears the old result and ignores any search still in progress
  const clearSearch = () => {
    latestSearch.current += 1;
    setFoundUser(null);
    setError("");
    setSearching(false);
  };

  const handleEmailChange = (e) => {
    setEmail(e.target.value);
    clearSearch();
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    const query = email.trim();
    clearSearch();

    if (!query) {
      setError("Enter an email to search");
      return;
    }

    const searchId = latestSearch.current;

    try {
      setSearching(true);
      const { data } = await api.get("/auth/search", {
        params: { email: query },
      });
      if (searchId !== latestSearch.current) return;
      setFoundUser(data.user);
    } catch (err) {
      if (searchId !== latestSearch.current) return;
      setError(err.response?.data?.message || "Search failed");
    } finally {
      if (searchId === latestSearch.current) setSearching(false);
    }
  };

  const handleAddMember = () => {
    if (foundUser.id === currentUserId) {
      setError("You're added to the group automatically");
      return;
    }
    if (members.some((m) => m.id === foundUser.id)) {
      setError("This person is already added");
      return;
    }
    setMembers((prev) => [...prev, foundUser]);
    setEmail("");
    clearSearch();
  };

  const handleRemoveMember = (id) => {
    setMembers((prev) => prev.filter((m) => m.id !== id));
  };

  const handleClose = () => {
    setName("");
    setEmail("");
    setMembers([]);
    clearSearch();
    onClose();
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!name.trim()) {
      setError("Group name is required");
      return;
    }

    setError("");
    setSaving(true);
    const success = await onCreate({
      name: name.trim(),
      members: members.map((m) => m.id),
    });
    setSaving(false);

    if (success) handleClose();
  };

  const inputClass =
    "h-11 w-full rounded-xl border border-line bg-input px-3 text-ink outline-none focus:border-accent";

  const labelClass =
    "flex flex-col gap-1 text-sm font-semibold text-nav-active-ink";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-2xl border border-line bg-card p-6 text-ink">
        <h2 className="text-lg font-bold">Create group</h2>

        <form id="create-group-form" onSubmit={handleCreate}>
          <label className={labelClass}>
            Group name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </label>
        </form>

        <form onSubmit={handleSearch} noValidate className="flex items-end gap-3">
          <label className={`${labelClass} flex-1`}>
            Member email
            <input
              type="email"
              value={email}
              onChange={handleEmailChange}
              disabled={saving}
              className={inputClass}
            />
          </label>
          <button
            type="submit"
            disabled={searching || saving}
            className="h-11 rounded-xl bg-accent px-5 font-bold text-accent-ink disabled:opacity-60"
          >
            {searching ? "Searching..." : "Search"}
          </button>
        </form>

        {error && <p className="text-sm text-danger">{error}</p>}

        {foundUser && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
            <div className="min-w-0">
              <p className="font-semibold">{foundUser.name}</p>
              <p className="truncate text-sm text-gray-400">{foundUser.email}</p>
            </div>
            <button
              type="button"
              onClick={handleAddMember}
              disabled={saving}
              className="rounded-lg border border-line px-4 py-2 text-sm font-semibold hover:bg-hover disabled:opacity-60"
            >
              Add
            </button>
          </div>
        )}

        <div>
          <p className="text-sm font-semibold text-nav-active-ink">
            Members (you're included automatically)
          </p>
          {members.length === 0 ? (
            <p className="mt-2 text-sm text-gray-500">No other members added yet.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-2">
              {members.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{m.name}</p>
                    <p className="truncate text-xs text-gray-400">{m.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveMember(m.id)}
                    disabled={saving}
                    className="text-sm text-danger disabled:opacity-60"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={handleClose}
            disabled={saving}
            className="h-11 rounded-xl border border-line px-5 font-semibold text-ink hover:bg-hover disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="create-group-form"
            disabled={saving}
            className="h-11 rounded-xl bg-accent px-5 font-bold text-accent-ink disabled:opacity-60"
          >
            {saving ? "Creating..." : "Create group"}
          </button>
        </div>
      </div>
    </div>
  );
}