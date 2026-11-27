import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import Group from "../models/Group.js";
import GroupExpense from "../models/GroupExpense.js";
import { isMember } from "../utils/isMember.js";
import Settlement from "../models/Settlement.js";
import { rupeeToPaise, PaiseToRupee } from "../utils/rupeeConversion.js";
import { splitEqually } from "../utils/splitEqually.js";

export const addGroup = async (name, creatorId, memberIds = []) => {
  const combined = [creatorId, ...memberIds];
  const set = new Set(combined.map((id) => id.toString()));
  const memberArray = [...set];

  const users = await User.find({ _id: { $in: memberArray } });
  if (users.length !== set.size) throw new AppError("Wrong IDs", 400);

  const newGroup = new Group({
    name: name,
    creator: creatorId,
    members: memberArray,
  });

  const group = await newGroup.save();
  return group;
};

export const addGroupExpense = async (userId, groupId, data) => {
  const group = await Group.findById(groupId);
  if (!group) throw new AppError("Group not found", 404);

  if (!isMember(userId, group.members)) {
    throw new AppError("You are not a member of this group", 403);
  }

  const { payer, amount, splitType, participantIds } = data;

  if (!payer || !isMember(payer, group.members)) {
    throw new AppError("Payer is not a member of this group", 400);
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError("Amount must be a positive number", 400);
  }

  if (splitType !== undefined && splitType !== "equal") {
    throw new AppError("Invalid split type", 400);
  }

  let shares = data.shares;

  if (splitType === "equal") {
    if (!Array.isArray(participantIds) || participantIds.length === 0) {
      throw new AppError("Participants are required", 400);
    }

    if (new Set(participantIds.map(String)).size !== participantIds.length) {
      throw new AppError("A participant appears more than once", 400);
    }

    if (!participantIds.every((id) => id && isMember(id, group.members))) {
      throw new AppError("All participants must be group members", 400);
    }

    if (rupeeToPaise(amount) < participantIds.length) {
      throw new AppError("Amount is too small to split", 400);
    }

    shares = splitEqually(amount, participantIds, payer);
  }

  if (!Array.isArray(shares) || shares.length === 0) {
    throw new AppError("Shares are required", 400);
  }

  if (!shares.every((share) => share?.user)) {
    throw new AppError("Every share needs a user", 400);
  }

  const shareIds = shares.map((share) => String(share.user));
  if (new Set(shareIds).size !== shareIds.length) {
    throw new AppError("A user appears more than once in shares", 400);
  }

  if (!shares.every((share) => isMember(share.user, group.members))) {
    throw new AppError("Everyone in shares must be a group member", 400);
  }

  const expense = new GroupExpense({
    group: groupId,
    payer,
    description: data.description,
    category: data.category,
    amount,
    shares,
    date: data.date,
  });

  return await expense.save();
};

const computeBalances = async (group) => {
  // net balance per member in paise: positive = is owed, negative = owes
  const balances = new Map(group.members.map((m) => [String(m), 0]));

  const expenses = await GroupExpense.find({ group: group._id });
  for (const expense of expenses) {
    const payer = String(expense.payer);
    for (const share of expense.shares) {
      const user = String(share.user);
      if (user === payer) continue; // payer's own share is skipped
      const paise = rupeeToPaise(share.amount);
      balances.set(user, balances.get(user) - paise);
      balances.set(payer, balances.get(payer) + paise);
    }
  }

  const settlements = await Settlement.find({ group: group._id });
  for (const s of settlements) {
    const paise = rupeeToPaise(s.amount);
    balances.set(String(s.from), balances.get(String(s.from)) + paise);
    balances.set(String(s.to), balances.get(String(s.to)) - paise);
  }

  const total = [...balances.values()].reduce((sum, b) => sum + b, 0);
  if (total !== 0) throw new AppError("Balances do not sum to zero", 500);

  return balances;
};

const getNameMap = async (ids) => {
  const users = await User.find({ _id: { $in: ids } }).select("name");
  return new Map(users.map((u) => [String(u._id), u.name]));
};

export const getGroupBalances = async (groupId, requesterId) => {
  const group = await Group.findById(groupId);
  if (!group) throw new AppError("Group not found", 404);

  if (!isMember(requesterId, group.members)) {
    throw new AppError("You are not a member of this group", 403);
  }

  const balances = await computeBalances(group);
  const names = await getNameMap([...balances.keys()]);

  return [...balances.entries()].map(([user, paise]) => ({
    user,
    name: names.get(user),
    balance: PaiseToRupee(paise),
  }));
};

export const addSettlement = async (userId, groupId, data) => {
  const group = await Group.findById(groupId);
  if (!group) throw new AppError("Group not found", 404);

  if (!isMember(userId, group.members)) {
    throw new AppError("You are not a member of this group", 403);
  }

  const { from, to, amount } = data;

  if (!isMember(from, group.members)) {
    throw new AppError("Sender is not a member of this group", 400);
  }

  if (!isMember(to, group.members)) {
    throw new AppError("Receiver is not a member of this group", 400);
  }

  if (String(from) === String(to)) {
    throw new AppError("Sender and receiver cannot be the same", 400);
  }

  if (typeof amount !== "number" || !(amount > 0)) {
    throw new AppError("Amount must be a positive number", 400);
  }

  const total = rupeeToPaise(amount);

  const balances = await computeBalances(group);
  const fromBalance = balances.get(String(from));
  const toBalance = balances.get(String(to));

  if (fromBalance >= 0) {
    throw new AppError("Sender does not owe anything", 400);
  }
  if (toBalance <= 0) {
    throw new AppError("Receiver is not owed anything", 400);
  }

  const cap = Math.min(-fromBalance, toBalance);
  if (total > cap) {
    throw new AppError(
      `Settlement exceeds the allowed amount of ₹${PaiseToRupee(cap)}`,
      400,
    );
  }

  const newSettlement = new Settlement({
    group: group._id,
    from,
    to,
    amount,
    date: Date.now(),
  });

  return await newSettlement.save();
};

export const getSettlementSuggestions = async (groupId, requesterId) => {
  const group = await Group.findById(groupId);
  if (!group) throw new AppError("Group not found", 404);

  if (!isMember(requesterId, group.members)) {
    throw new AppError("You are not a member of this group", 403);
  }

  const balance = await computeBalances(group);
  let debtor = [];
  let creditor = [];
  balance.forEach((amount, user) => {
    if (amount > 0) creditor.push({ user, amount });
    if (amount < 0) debtor.push({ user, amount: -amount });
  });

  creditor.sort((a, b) => b.amount - a.amount);
  debtor.sort((a, b) => b.amount - a.amount);

  let result = [];

  while (creditor.length > 0 && debtor.length > 0) {
    let payment = Math.min(creditor[0].amount, debtor[0].amount);

    result.push({
      from: debtor[0].user,
      to: creditor[0].user,
      amount: PaiseToRupee(payment),
    });
    creditor[0].amount -= payment;
    debtor[0].amount -= payment;

    if (creditor[0].amount === 0) creditor.shift();
    if (debtor[0].amount == 0) debtor.shift();

    creditor.sort((a, b) => b.amount - a.amount);
    debtor.sort((a, b) => b.amount - a.amount);
  }

  const ids = [...new Set(result.flatMap((r) => [r.from, r.to]))];
  const names = await getNameMap(ids);

  return result.map((r) => ({
    ...r,
    fromName: names.get(r.from),
    toName: names.get(r.to),
  }));
};

export const getUserGroups = async (userId) => {
  const groups = await Group.find({ members: userId });
  const groupIds = groups.map((g) => g._id);

  const [expenseStats, settlementStats] = await Promise.all([
    GroupExpense.aggregate([
      { $match: { group: { $in: groupIds } } },
      {
        $group: {
          _id: "$group",
          count: { $sum: 1 },
          last: { $max: "$createdAt" },
        },
      },
    ]),
    Settlement.aggregate([
      { $match: { group: { $in: groupIds } } },
      { $group: { _id: "$group", last: { $max: "$createdAt" } } },
    ]),
  ]);

  const expenseMap = new Map(expenseStats.map((s) => [String(s._id), s]));
  const settlementMap = new Map(settlementStats.map((s) => [String(s._id), s]));

  const result = await Promise.all(
    groups.map(async (group) => {
      const key = String(group._id);
      const balances = await computeBalances(group);
      const paise = balances.get(String(userId)) ?? 0;

      const dates = [
        expenseMap.get(key)?.last,
        settlementMap.get(key)?.last,
        group.createdAt,
      ].filter(Boolean);
      const lastActivity = new Date(Math.max(...dates.map((d) => d.getTime())));

      return {
        id: group._id,
        name: group.name,
        memberCount: group.members.length,
        expenseCount: expenseMap.get(key)?.count ?? 0,
        lastActivity,
        netBalance: PaiseToRupee(paise),
      };
    }),
  );

  return result.sort((a, b) => b.lastActivity - a.lastActivity);
};