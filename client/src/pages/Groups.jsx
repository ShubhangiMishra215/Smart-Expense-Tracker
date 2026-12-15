import React, { useContext, useState, useEffect } from "react";
import api from "../utils/api";
import { toast } from "react-toastify";
import { ArrowRight, Plus } from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import CreateGroupModal from "../components/CreateGroupModal";
import GroupExpenseModal from "../components/GroupExpenseModal";
import GroupDetailsModal from "../components/GroupDetailsModal";
import PageHeader from "../components/PageHeader";
import ErrorMessage from "../components/ErrorMessage";

const round = (n) => Math.round(n * 100) / 100;
const inr = (n) => round(n).toLocaleString("en-IN");

const formatDate = (date) => {
  if (!date) return "-";
  const d = new Date(date);
  if (d.toDateString() === new Date().toDateString()) return "Today";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

const Groups = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [groups, setGroups] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsFor, setSuggestionsFor] = useState(null);
  const [suggestionsError, setSuggestionsError] = useState("");
  const { user } = useContext(AuthContext);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isExpenseOpen, setIsExpenseOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState(null);

  const currentUserId = user?.id ?? user?._id;

  // Derived: suggestions are loading until they match the current groups
  const suggestionsLoading = suggestionsFor !== groups;

  const listGroups = async () => {
    try {
      setLoading(true);
      setError("");
      const { data } = await api.get("/groups");
      setGroups(data.groups);
    } catch (error) {
      const message = error.response?.data?.message || "Failed to fetch groups";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const createGroups = async (body) => {
    try {
      const { data } = await api.post("/groups", body);
      toast.success(data.message);
      listGroups();
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to create group");
      return false;
    }
  };

  const addGroupExpense = async (id, body) => {
    try {
      const { data } = await api.post(`/groups/${id}/expenses`, body);
      toast.success(data.message);
      listGroups();
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to add expense");
      return false;
    }
  };

  const addSettlement = async (id, body) => {
    try {
      const { data } = await api.post(`/groups/${id}/settlements`, body);
      toast.success(data.message);
      listGroups();
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to add settlement");
      return false;
    }
  };

  useEffect(() => {
    listGroups();
  }, []);

  useEffect(() => {
    let ignore = false;

    const loadSuggestions = async () => {
      try {
        setSuggestionsError("");
        const responses = await Promise.all(
          groups.map((g) => api.get(`/groups/${g.id}/settlements/suggestions`)),
        );
        if (ignore) return;
        setSuggestions(
          responses.flatMap((res, i) =>
            res.data.result.map((s) => ({
              ...s,
              groupId: groups[i].id,
              groupName: groups[i].name,
            })),
          ),
        );
        setSuggestionsFor(groups);
      } catch (error) {
        if (ignore) return;
        setSuggestions([]);
        setSuggestionsError(
          error.response?.data?.message || "Failed to fetch suggestions",
        );
        setSuggestionsFor(groups);
      }
    };

    loadSuggestions();
    return () => {
      ignore = true;
    };
  }, [groups]);

  const owedGroups = groups.filter((g) => g.netBalance > 0);
  const oweGroups = groups.filter((g) => g.netBalance < 0);
  const totalOwed = owedGroups.reduce((sum, g) => sum + g.netBalance, 0);
  const totalOwe = oweGroups.reduce(
    (sum, g) => sum + Math.abs(g.netBalance),
    0,
  );
  const netBalance = round(totalOwed - totalOwe);
  const totalMembers = groups.reduce((sum, g) => sum + g.memberCount, 0);

  const loadFailed = error && groups.length === 0;
  const initialLoading = loading && groups.length === 0;

    const netText =
    netBalance > 0
      ? "You're owed more"
      : netBalance < 0
        ? "You owe more"
        : oweGroups.length > 0
          ? "Evenly balanced"
          : "All settled up";

  const summary = [
    {
      label: "You're owed",
      value: `₹${inr(totalOwed)}`,
      valueCls: "text-success",
      note: `From ${owedGroups.length} groups`,
    },
    {
      label: "You owe",
      value: `₹${inr(totalOwe)}`,
      valueCls: "text-warning",
      note: `Across ${oweGroups.length} groups`,
    },
    {
      label: "Net balance",
      value: `${netBalance > 0 ? "+" : netBalance < 0 ? "−" : ""}₹${inr(Math.abs(netBalance))}`,
      note: netText,
    },
    {
      label: "Active groups",
      value: groups.length,
      note: `${totalMembers} memberships total`,
    },
  ];

  return (
    <>
      <PageHeader
        title="Groups & shared expenses"
        intro="Split shared expenses, keep balances fair and settle up with fewer payments."
      >
        <button
          onClick={() => setIsExpenseOpen(true)}
          disabled={groups.length === 0}
          className="btn-primary"
        >
          <Plus size={16} strokeWidth={2.4} />
          Add expense
        </button>
      </PageHeader>

      {!initialLoading && !loadFailed && (
        <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summary.map((card) => (
            <section key={card.label} className="panel">
              <p className="text-sm text-muted">{card.label}</p>
              <p className={`mt-3 break-words text-2xl font-bold ${card.valueCls || ""}`}>
                {card.value}
              </p>
              <p className="mt-2 text-xs text-muted">{card.note}</p>
            </section>
          ))}
        </div>
      )}

      {initialLoading ? (
        <section className="panel">
          <p className="state-text">Loading…</p>
        </section>
      ) : loadFailed ? (
        <section className="panel text-center">
          <ErrorMessage message={error} onRetry={listGroups} />
        </section>
      ) : groups.length === 0 ? (
        <section className="panel text-center">
          <p className="state-text">
            No groups yet. Create your first group to start splitting expenses.
          </p>
          <button onClick={() => setIsCreateOpen(true)} className="btn-primary my-4">
            <Plus size={16} />
            Create group
          </button>
        </section>
      ) : (
        <div className="grid gap-4">
          {/* Your groups */}
          <section className="panel">
            <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="panel-title font-bold">Your groups</h2>
                <p className="panel-subtitle">Shared spending and member balances</p>
              </div>
              <button onClick={() => setIsCreateOpen(true)} className="btn-secondary">
                <Plus size={16} />
                Create group
              </button>
            </div>

            {groups.map((group) => (
              <div
                key={group.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft py-4 last:border-b-0 last:pb-0"
              >
                <div className="flex min-w-0 flex-1 basis-52 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-sm font-bold text-accent">
                    {initials(group.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{group.name}</p>
                    <p className="text-xs text-muted">
                      {group.memberCount} members · {group.expenseCount} expenses ·
                      Updated {formatDate(group.lastActivity)}
                    </p>
                  </div>
                </div>

                <div className="ml-auto flex items-center gap-4">
                  <div className="text-right">
                    {group.netBalance === 0 ? (
                      <p className="text-sm text-muted">Settled up</p>
                    ) : (
                      <>
                        <p
                          className={`font-bold ${
                            group.netBalance > 0 ? "text-success" : "text-warning"
                          }`}
                        >
                          {group.netBalance > 0 ? "+" : "−"}₹
                          {inr(Math.abs(group.netBalance))}
                        </p>
                        <p className="text-xs text-muted">
                          {group.netBalance > 0 ? "You're owed" : "You owe"}
                        </p>
                      </>
                    )}
                  </div>
                  <button onClick={() => setSelectedGroup(group)} className="btn-secondary">
                    Open <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            ))}
          </section>

          {/* Suggested settlements */}
          <section className="panel">
            <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="panel-title font-bold">Suggested settlements</h2>
                <p className="panel-subtitle">
                  Settle all group balances with fewer transfers
                </p>
              </div>
              {!suggestionsLoading && !suggestionsError && (
                <span className="rounded-full bg-success/10 px-3 py-1.5 text-xs font-medium text-success">
                  Optimized · {suggestions.length} transfers
                </span>
              )}
            </div>

            {suggestionsLoading ? (
              <p className="state-text">Loading…</p>
            ) : suggestionsError ? (
              <p className="py-8 text-center text-sm text-danger">{suggestionsError}</p>
            ) : suggestions.length === 0 ? (
              <p className="state-text">
                All settled up. No payments needed between group members.
              </p>
            ) : (
              suggestions.map((s) => (
                <div
                  key={`${s.groupId}-${s.from}-${s.to}`}
                  className="flex items-center justify-between gap-4 border-b border-line-soft py-4 last:border-b-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning/15 text-sm font-bold text-warning">
                      {initials(s.fromName)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {s.to === currentUserId
                          ? `${s.fromName} pays you`
                          : s.from === currentUserId
                            ? `You pay ${s.toName}`
                            : `${s.fromName} pays ${s.toName}`}
                      </p>
                      <p className="truncate text-xs text-muted">{s.groupName}</p>
                    </div>
                  </div>
                  <span className="shrink-0 font-bold">₹{inr(s.amount)}</span>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      <CreateGroupModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreate={createGroups}
        currentUserId={currentUserId}
      />

      {isExpenseOpen && (
        <GroupExpenseModal
          groups={groups}
          currentUserId={currentUserId}
          onClose={() => setIsExpenseOpen(false)}
          onAdd={addGroupExpense}
        />
      )}

      {selectedGroup && (
        <GroupDetailsModal
          group={selectedGroup}
          currentUserId={currentUserId}
          onClose={() => setSelectedGroup(null)}
          onSettle={addSettlement}
        />
      )}
    </>
  );
};

export default Groups;
