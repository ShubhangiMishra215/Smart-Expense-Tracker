import React, { useContext, useState, useEffect } from "react";
import api from "../utils/api";
import { toast } from "react-toastify";
import { ArrowRight } from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import CreateGroupModal from "../components/CreateGroupModal";
import GroupExpenseModal from "../components/GroupExpenseModal";
import GroupDetailsModal from "../components/GroupDetailsModal";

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

  return (
    <div>
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-[13px] text-gray-400 mb-1">
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            Groups & shared expenses
          </h1>
          <p className="text-gray-400 mt-5 text-sm">
            Split shared expenses, keep balances fair and settle up with fewer
            payments.
          </p>
        </div>

        <button
          onClick={() => setIsExpenseOpen(true)}
          disabled={groups.length === 0}
          className="bg-[#9587FF] hover:bg-[#a69bff] px-5 py-3 rounded-xl text-sm font-semibold transition disabled:opacity-60"
        >
          + Add expense
        </button>
      </div>

      {/* Summary cards */}
      {!initialLoading && !loadFailed && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <div className="bg-[#151522] border border-white/5 rounded-2xl p-6">
            <p className="text-sm text-gray-400">You're owed</p>
            <p className="text-3xl font-bold text-emerald-400 mt-4">
              ₹{inr(totalOwed)}
            </p>
            <p className="text-xs text-gray-500 mt-2">
              From {owedGroups.length} groups
            </p>
          </div>

          <div className="bg-[#151522] border border-white/5 rounded-2xl p-6">
            <p className="text-sm text-gray-400">You owe</p>
            <p className="text-3xl font-bold text-orange-300 mt-4">
              ₹{inr(totalOwe)}
            </p>
            <p className="text-xs text-gray-500 mt-2">
              Across {oweGroups.length} groups
            </p>
          </div>

          <div className="bg-[#151522] border border-white/5 rounded-2xl p-6">
            <p className="text-sm text-gray-400">Net balance</p>
            <p className="text-3xl font-bold text-white mt-4">
              {netBalance > 0 ? "+" : netBalance < 0 ? "−" : ""}₹
              {inr(Math.abs(netBalance))}
            </p>
            <p
              className={`text-xs font-medium mt-2 ${
                netBalance > 0
                  ? "text-emerald-400"
                  : netBalance < 0
                    ? "text-orange-300"
                    : "text-gray-500"
              }`}
            >
              {netBalance > 0
                ? "You're owed more"
                : netBalance < 0
                  ? "You owe more"
                  : oweGroups.length > 0
                    ? "Evenly balanced"
                    : "All settled up"}
            </p>
          </div>

          <div className="bg-[#151522] border border-white/5 rounded-2xl p-6">
            <p className="text-sm text-gray-400">Active groups</p>
            <p className="text-3xl font-bold text-white mt-4">
              {groups.length}
            </p>
            <p className="text-xs text-gray-500 mt-2">
              {totalMembers} memberships total
            </p>
          </div>
        </div>
      )}

      {initialLoading ? (
        <div className="bg-[#151522] border border-white/5 rounded-2xl flex flex-col items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-[#9587FF] border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-500 text-sm mt-4">Loading groups...</p>
        </div>
      ) : loadFailed ? (
        <div className="bg-[#151522] border border-white/5 rounded-2xl py-20 px-4 text-center">
          <p className="text-gray-400 text-sm">{error}</p>
          <button
            onClick={listGroups}
            className="mt-5 bg-[#9587FF] hover:bg-[#a69bff] px-5 py-3 rounded-xl text-sm font-semibold transition"
          >
            Retry
          </button>
        </div>
      ) : groups.length === 0 ? (
        <div className="bg-[#151522] border border-white/5 rounded-2xl py-20 px-4 text-center">
          <h3 className="font-semibold text-lg">No groups yet</h3>
          <p className="text-gray-500 text-sm mt-2">
            Create your first group to start splitting expenses.
          </p>
          <button
            onClick={() => setIsCreateOpen(true)}
            className="mt-5 bg-[#9587FF] hover:bg-[#a69bff] px-5 py-3 rounded-xl text-sm font-semibold transition"
          >
            + Create group
          </button>
        </div>
      ) : (
        <>
          {/* Your groups */}
          <div className="bg-[#151522] border border-white/5 rounded-2xl overflow-hidden mb-6">
            <div className="flex items-center justify-between gap-4 px-6 py-5">
              <div>
                <h2 className="text-lg font-semibold">Your groups</h2>
                <p className="text-sm text-gray-400 mt-1">
                  Shared spending and member balances
                </p>
              </div>
              <button
                onClick={() => setIsCreateOpen(true)}
                className="bg-[#9587FF] hover:bg-[#a69bff] px-5 py-3 rounded-xl text-sm font-semibold transition"
              >
                + Create group
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left">
                <tbody>
                  {groups.map((group) => (
                    <tr
                      key={group.id}
                      className="border-t border-white/5 hover:bg-white/[0.02] transition"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 text-[#9587FF] bg-[#9587FF]/15">
                            {initials(group.name)}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-100">
                              {group.name}
                            </p>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {group.memberCount} members · {group.expenseCount}{" "}
                              expenses · Updated{" "}
                              {formatDate(group.lastActivity)}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-right">
                        {group.netBalance === 0 ? (
                          <p className="text-sm text-gray-400">Settled up</p>
                        ) : (
                          <>
                            <p
                              className={`font-bold ${
                                group.netBalance > 0
                                  ? "text-emerald-400"
                                  : "text-orange-300"
                              }`}
                            >
                              {group.netBalance > 0 ? "+" : "−"}₹
                              {inr(Math.abs(group.netBalance))}
                            </p>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {group.netBalance > 0 ? "You're owed" : "You owe"}
                            </p>
                          </>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => setSelectedGroup(group)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-white/10 text-sm text-gray-300 hover:bg-white/5 transition"
                        >
                          Open <ArrowRight size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Suggested settlements */}
          <div className="bg-[#151522] border border-white/5 rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-6 py-5">
              <div>
                <h2 className="text-lg font-semibold">Suggested settlements</h2>
                <p className="text-sm text-gray-400 mt-1">
                  Settle all group balances with fewer transfers
                </p>
              </div>
              <span className="px-3 py-1.5 rounded-full text-xs font-medium text-emerald-400 bg-emerald-400/10 border border-emerald-400/25">
                {suggestionsLoading || suggestionsError
                  ? "—"
                  : `Optimized · ${suggestions.length} transfers`}
              </span>
            </div>

            {suggestionsLoading ? (
              <div className="flex flex-col items-center justify-center py-12 border-t border-white/5">
                <div className="w-6 h-6 border-2 border-[#9587FF] border-t-transparent rounded-full animate-spin" />
                <p className="text-gray-500 text-sm mt-3">
                  Loading suggestions...
                </p>
              </div>
            ) : suggestionsError ? (
              <p className="py-12 px-4 text-center text-sm text-gray-400 border-t border-white/5">
                {suggestionsError}
              </p>
            ) : suggestions.length === 0 ? (
              <div className="py-12 px-4 text-center border-t border-white/5">
                <h3 className="font-semibold">All settled up</h3>
                <p className="text-gray-500 text-sm mt-1">
                  No payments needed between group members.
                </p>
              </div>
            ) : (
              suggestions.map((s) => (
                <div
                  key={`${s.groupId}-${s.from}-${s.to}`}
                  className="flex items-center justify-between gap-4 px-6 py-4 border-t border-white/5 hover:bg-white/[0.02] transition"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 text-orange-300 bg-orange-300/15">
                      {initials(s.fromName)}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-100">
                        {s.to === currentUserId
                          ? `${s.fromName} pays you`
                          : s.from === currentUserId
                            ? `You pay ${s.toName}`
                            : `${s.fromName} pays ${s.toName}`}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {s.groupName}
                      </p>
                    </div>
                  </div>
                  <span className="font-bold text-white">₹{inr(s.amount)}</span>
                </div>
              ))
            )}
          </div>
        </>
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
    </div>
  );
};

export default Groups;