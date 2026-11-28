import { useRef, useState } from "react";
import api from "../utils/api";

const labelClass =
  "flex flex-col gap-1 text-sm font-semibold text-nav-active-ink";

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="panel flex max-h-[90vh] w-full max-w-md flex-col gap-4 overflow-y-auto">
        <h2 className="text-lg font-bold">Create group</h2>

        <form id="create-group-form" onSubmit={handleCreate}>
          <label className={labelClass}>
            Group name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="field"
            />
          </label>
        </form>

        <form onSubmit={handleSearch} noValidate className="flex items-end gap-2">
          <label className={`${labelClass} min-w-0 flex-1`}>
            Member email
            <input
              type="email"
              value={email}
              onChange={handleEmailChange}
              disabled={saving}
              className="field"
            />
          </label>
          <button
            type="submit"
            disabled={searching || saving}
            className="btn-secondary shrink-0"
          >
            {searching ? "Searching..." : "Search"}
          </button>
        </form>

        {error && <p className="text-sm text-danger">{error}</p>}

        {foundUser && (
          <div className="flex items-center justify-between gap-3 rounded-[10px] border border-line-soft p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{foundUser.name}</p>
              <p className="truncate text-xs text-muted">{foundUser.email}</p>
            </div>
            <button
              type="button"
              onClick={handleAddMember}
              disabled={saving}
              className="btn-secondary shrink-0"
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
            <p className="mt-2 text-sm text-muted">No other members added yet.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-2">
              {members.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-[10px] border border-line-soft px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{m.name}</p>
                    <p className="truncate text-xs text-muted">{m.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveMember(m.id)}
                    disabled={saving}
                    className="shrink-0 text-sm font-semibold text-danger disabled:opacity-60"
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
            className="btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="create-group-form"
            disabled={saving}
            className="btn-primary"
          >
            {saving ? "Creating..." : "Create group"}
          </button>
        </div>
      </div>
    </div>
  );
}