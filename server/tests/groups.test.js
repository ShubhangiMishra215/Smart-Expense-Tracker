import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import app from "../app.js";

const user1 = {
  name: "Test User",
  email: "test@example.com",
  password: "password123",
};

const registerUser = (overrides = {}) =>
  request(app)
    .post("/api/auth/register")
    .send({ ...user1, ...overrides });

const balanceOf = (res, person) =>
  res.body.balances.find((x) => x.user === person.body.user._id).balance;

let mongoServer;
let a, b, d;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: { version: "7.0.14" },
  });
  await mongoose.connect(mongoServer.getUri());
}, 300000);

beforeEach(async () => {
  a = await registerUser();
  b = await registerUser({ name: "User B", email: "b@example.com" });
  d = await registerUser({ name: "User D", email: "d@example.com" });
});

afterEach(async () => {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((col) => col.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

describe("POST /api/groups", () => {
  it("creates a group", async () => {
    const res = await request(app)
      .post("/api/groups")
      .send({ name: "Manali", members: [b.body.user._id, d.body.user._id] })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(201);
  });

  it("adds the creator to members", async () => {
    const res = await request(app)
      .post("/api/groups")
      .send({ name: "Manali", members: [b.body.user._id, d.body.user._id] })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(201);
    expect(res.body.group.members).toHaveLength(3);
    expect(res.body.group.members).toEqual(
      expect.arrayContaining([
        a.body.user._id,
        b.body.user._id,
        d.body.user._id,
      ]),
    );
  });

  it("ignores duplicate member ids", async () => {
    const res = await request(app)
      .post("/api/groups")
      .send({
        name: "Manali",
        members: [b.body.user._id, b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(201);
    expect(res.body.group.members).toHaveLength(3);
  });

  it("rejects an unknown user", async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .post("/api/groups")
      .send({ name: "Manali", members: [b.body.user._id, fakeId] })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(400);
  });

  it("rejects a duplicate group name", async () => {
    const body = { name: "Manali", members: [b.body.user._id] };
    const res1 = await request(app)
      .post("/api/groups")
      .send(body)
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res1.status).toBe(201);

    const res2 = await request(app)
      .post("/api/groups")
      .send(body)
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res2.status).toBe(409);
  });

  it("rejects a request with no token", async () => {
    const res = await request(app)
      .post("/api/groups")
      .send({ name: "Manali", members: [b.body.user._id] });
    expect(res.status).toBe(401);
  });
});

describe("GET /api/groups", () => {
  const list = (person) =>
    request(app)
      .get("/api/groups")
      .set("Authorization", `Bearer ${person.body.token}`);

  beforeEach(async () => {
    const created = await request(app)
      .post("/api/groups")
      .send({ name: "Manali", members: [b.body.user._id, d.body.user._id] })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(created.status).toBe(201);
    groupId = created.body.group._id;

    const expense = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .send({
        category: "Leisure",
        payer: a.body.user._id,
        amount: 900,
        splitType: "equal",
        participantIds: [a.body.user._id, b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(expense.status).toBe(201);
  });

  it("returns counts and the user's own net balance", async () => {
    const resA = await list(a);
    expect(resA.status).toBe(200);
    expect(resA.body.groups).toHaveLength(1);
    expect(resA.body.groups[0]).toMatchObject({
      id: groupId,
      name: "Manali",
      memberCount: 3,
      expenseCount: 1,
      netBalance: 600,
    });

    const resB = await list(b);
    expect(resB.body.groups[0].netBalance).toBe(-300);
  });

  it("does not show groups to a non-member", async () => {
    const e = await registerUser({ name: "User E", email: "e@example.com" });
    const res = await list(e);
    expect(res.status).toBe(200);
    expect(res.body.groups).toEqual([]);
  });

  it("rejects no token", async () => {
    const res = await request(app).get("/api/groups");
    expect(res.status).toBe(401);
  });
});

let groupId;

describe("POST /api/groups/:id/expenses", () => {
  beforeEach(async () => {
    const body = {
      name: "Manali",
      members: [b.body.user._id, d.body.user._id],
    };
    const created = await request(app)
      .post("/api/groups")
      .send(body)
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(created.status).toBe(201);
    groupId = created.body.group._id;
  });

  it("splits Equally", async () => {
    const res = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .send({
        category: "Leisure",
        payer: a.body.user._id,
        amount: 900,
        splitType: "equal",
        participantIds: [a.body.user._id, b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${a.body.token}`);

    expect(res.status).toBe(201);
  });

  it("accepts custom shares that sum to the amount", async () => {
    const res = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .send({
        category: "Leisure",
        payer: a.body.user._id,
        amount: 900,
        shares: [
          { user: a.body.user._id, amount: 500 },
          { user: b.body.user._id, amount: 250 },
          { user: d.body.user._id, amount: 150 },
        ],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(201);
  });

  it("rejects custom shares that do not sum to the amount", async () => {
    const res = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .send({
        category: "Leisure",
        payer: a.body.user._id,
        amount: 900,
        shares: [
          { user: a.body.user._id, amount: 500 },
          { user: b.body.user._id, amount: 250 },
          { user: d.body.user._id, amount: 50 },
        ],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(400);
  });

  it("rejects non member requester", async () => {
    const e = await registerUser({ name: "User E", email: "e@example.com" });
    const res = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .send({
        category: "Leisure",
        payer: a.body.user._id,
        amount: 900,
        splitType: "equal",
        participantIds: [a.body.user._id, b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${e.body.token}`);
    expect(res.status).toBe(403);
  });

  it("rejects a payer who is not a member", async () => {
    const e = await registerUser({ name: "User E", email: "e@example.com" });
    const res = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .send({
        category: "Leisure",
        payer: e.body.user._id,
        amount: 900,
        splitType: "equal",
        participantIds: [a.body.user._id, b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(400);
  });

  it("rejects unknown group id", async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .post(`/api/groups/${fakeId}/expenses`)
      .send({
        category: "Leisure",
        payer: a.body.user._id,
        amount: 900,
        splitType: "equal",
        participantIds: [a.body.user._id, b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(404);
  });
});

describe("GET /api/groups/:id/balances", () => {
  beforeEach(async () => {
    const body = {
      name: "Manali",
      members: [b.body.user._id, d.body.user._id],
    };
    const created = await request(app)
      .post("/api/groups")
      .send(body)
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(created.status).toBe(201);
    groupId = created.body.group._id;
  });

  it("return no expenses", async () => {
    const res = await request(app)
      .get(`/api/groups/${groupId}/balances`)
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(balanceOf(res, a)).toBe(0);
    expect(balanceOf(res, b)).toBe(0);
    expect(balanceOf(res, d)).toBe(0);
  });

  it("split equally", async () => {
    const split = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .send({
        category: "Leisure",
        payer: a.body.user._id,
        amount: 900,
        splitType: "equal",
        participantIds: [a.body.user._id, b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(split.status).toBe(201);

    const res = await request(app)
      .get(`/api/groups/${groupId}/balances`)
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(200);
    expect(balanceOf(res, a)).toBe(600);
    expect(balanceOf(res, b)).toBe(-300);
    expect(balanceOf(res, d)).toBe(-300);
  });

  it("split equally with leftover paisa", async () => {
    const split = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .send({
        category: "Leisure",
        payer: a.body.user._id,
        amount: 100,
        splitType: "equal",
        participantIds: [a.body.user._id, b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(split.status).toBe(201);

    const res = await request(app)
      .get(`/api/groups/${groupId}/balances`)
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(200);
    expect(balanceOf(res, a)).toBe(66.66);
    expect(balanceOf(res, b)).toBe(-33.33);
    expect(balanceOf(res, d)).toBe(-33.33);
  });

  it("checks balance when there are two payers", async () => {
    const payer1 = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .send({
        category: "Leisure",
        payer: a.body.user._id,
        amount: 100,
        splitType: "equal",
        participantIds: [a.body.user._id, b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(payer1.status).toBe(201);

    const payer2 = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .send({
        category: "Leisure",
        payer: b.body.user._id,
        amount: 100,
        splitType: "equal",
        participantIds: [a.body.user._id, b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${b.body.token}`);
    expect(payer2.status).toBe(201);

    const res = await request(app)
      .get(`/api/groups/${groupId}/balances`)
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(200);
    expect(balanceOf(res, a)).toBe(33.33);
    expect(balanceOf(res, b)).toBe(33.33);
    expect(balanceOf(res, d)).toBe(-66.66);
  });

  it("rejects expense without token", async () => {
    const res = await request(app).get(`/api/groups/${groupId}/balances`);
    expect(res.status).toBe(401);
  });

  it("rejects a non-member", async () => {
    const e = await registerUser({ name: "User E", email: "e@example.com" });
    const res = await request(app)
      .get(`/api/groups/${groupId}/balances`)
      .set("Authorization", `Bearer ${e.body.token}`);
    expect(res.status).toBe(403);
  });

  it("rejects unknown group id", async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .get(`/api/groups/${fakeId}/balances`)
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(404);
  });
});

describe("POST /api/groups/:id/settlements", () => {
  beforeEach(async () => {
    const body = {
      name: "Manali",
      members: [b.body.user._id, d.body.user._id],
    };
    const created = await request(app)
      .post("/api/groups")
      .send(body)
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(created.status).toBe(201);
    groupId = created.body.group._id;

    const splitExpense = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .send({
        category: "Leisure",
        payer: a.body.user._id,
        amount: 900,
        splitType: "equal",
        participantIds: [a.body.user._id, b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(splitExpense.status).toBe(201);
  });

  it("checks partial payments", async () => {
    const res = await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .send({
        from: b.body.user._id,
        to: a.body.user._id,
        amount: 100,
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(201);

    const bal = await request(app)
      .get(`/api/groups/${groupId}/balances`)
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(bal.status).toBe(200);
    expect(balanceOf(bal, a)).toBe(500);
    expect(balanceOf(bal, b)).toBe(-200);
    expect(balanceOf(bal, d)).toBe(-300);
  });

  it("checks full payment", async () => {
    const res = await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .send({
        from: b.body.user._id,
        to: a.body.user._id,
        amount: 300,
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(201);

    const bal = await request(app)
      .get(`/api/groups/${groupId}/balances`)
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(bal.status).toBe(200);
    expect(balanceOf(bal, a)).toBe(300);
    expect(balanceOf(bal, b)).toBe(0);
    expect(balanceOf(bal, d)).toBe(-300);
  });

  it("checks over the limit", async () => {
    const res = await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .send({
        from: b.body.user._id,
        to: a.body.user._id,
        amount: 400,
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(400);
  });

  it("checks the wrong direction", async () => {
    const res = await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .send({
        from: a.body.user._id,
        to: b.body.user._id,
        amount: 400,
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(400);
  });

  it("rejects same sender and receiver", async () => {
    const res = await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .send({
        from: a.body.user._id,
        to: a.body.user._id,
        amount: 400,
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(400);
  });

  it("checks the bad amount", async () => {
    const res = await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .send({
        from: a.body.user._id,
        to: b.body.user._id,
        amount: 0,
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(400);
  });

  it("rejects a settlement with non-member request", async () => {
    const e = await registerUser({ name: "User E", email: "e@example.com" });
    const res = await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .send({
        from: e.body.user._id,
        to: a.body.user._id,
        amount: 400,
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(400);
  });

  it("rejects a request with no token", async () => {
    const res = await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .send({
        from: a.body.user._id,
        to: b.body.user._id,
        amount: 400,
      });
    expect(res.status).toBe(401);
  });

  it("rejects an request with unknown groupID", async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .post(`/api/groups/${fakeId}/settlements`)
      .send({
        from: a.body.user._id,
        to: b.body.user._id,
        amount: 400,
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(404);
  });

  it("rejects a non-member requester", async () => {
    const e = await registerUser({ name: "User E", email: "e@example.com" });
    const res = await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .send({ from: b.body.user._id, to: a.body.user._id, amount: 100 })
      .set("Authorization", `Bearer ${e.body.token}`);
    expect(res.status).toBe(403);
  });
});

describe("GET /api/groups/:id/settlements/suggestions", () => {
  const auth = () => ({ Authorization: `Bearer ${a.body.token}` });

  const addExpense = async (gid, payer, amount, people) => {
    const res = await request(app)
      .post(`/api/groups/${gid}/expenses`)
      .send({
        category: "Leisure",
        payer: payer.body.user._id,
        amount,
        splitType: "equal",
        participantIds: people.map((p) => p.body.user._id),
      })
      .set(auth());
    expect(res.status).toBe(201);
  };

  const settle = async (gid, from, to, amount) => {
    const res = await request(app)
      .post(`/api/groups/${gid}/settlements`)
      .send({ from, to, amount })
      .set(auth());
    expect(res.status).toBe(201);
  };

  const suggest = (gid) =>
    request(app).get(`/api/groups/${gid}/settlements/suggestions`).set(auth());

  beforeEach(async () => {
    const created = await request(app)
      .post("/api/groups")
      .send({ name: "Manali", members: [b.body.user._id, d.body.user._id] })
      .set(auth());
    expect(created.status).toBe(201);
    groupId = created.body.group._id;
  });

  it("returns an empty list when there are no expenses", async () => {
    const res = await suggest(groupId);
    expect(res.status).toBe(200);
    expect(res.body.result).toEqual([]);
  });

  it("suggests that both debtors pay the payer", async () => {
    await addExpense(groupId, a, 900, [a, b, d]);
    const res = await suggest(groupId);
    expect(res.status).toBe(200);
    expect(res.body.result).toHaveLength(2);
    expect(res.body.result).toEqual(
      expect.arrayContaining(
        [b, d].map((p) =>
          expect.objectContaining({
            from: p.body.user._id,
            to: a.body.user._id,
            amount: 300,
          }),
        ),
      ),
    );
  });

  it("drops a debtor who has settled, then empties", async () => {
    await addExpense(groupId, a, 900, [a, b, d]);

    await settle(groupId, b.body.user._id, a.body.user._id, 300);
    let res = await suggest(groupId);
    expect(res.body.result).toHaveLength(1);
    expect(res.body.result[0]).toMatchObject({
      from: d.body.user._id,
      to: a.body.user._id,
      amount: 300,
    });

    await settle(groupId, d.body.user._id, a.body.user._id, 300);
    res = await suggest(groupId);
    expect(res.body.result).toEqual([]);
  });

  it("handles two creditors", async () => {
    const e = await registerUser({ name: "User E", email: "e@example.com" });
    const created = await request(app)
      .post("/api/groups")
      .send({
        name: "Goa",
        members: [b.body.user._id, d.body.user._id, e.body.user._id],
      })
      .set(auth());
    expect(created.status).toBe(201);
    const gid = created.body.group._id;

    await addExpense(gid, a, 400, [a, b, d, e]);
    await addExpense(gid, b, 400, [a, b, d, e]);

    const res = await suggest(gid);
    expect(res.status).toBe(200);
    expect(res.body.result.length).toBeLessThanOrEqual(3);

    for (const { from, to, amount } of res.body.result) {
      await settle(gid, from, to, amount);
    }

    const after = await request(app)
      .get(`/api/groups/${gid}/balances`)
      .set(auth());
    for (const person of [a, b, d, e]) {
      expect(balanceOf(after, person)).toBe(0);
    }
  });

  it("rejects no token", async () => {
    const res = await request(app).get(
      `/api/groups/${groupId}/settlements/suggestions`,
    );
    expect(res.status).toBe(401);
  });

  it("rejects a non-member", async () => {
    const e = await registerUser({ name: "User E", email: "e@example.com" });
    const res = await request(app)
      .get(`/api/groups/${groupId}/settlements/suggestions`)
      .set("Authorization", `Bearer ${e.body.token}`);
    expect(res.status).toBe(403);
  });

  it("rejects an unknown group", async () => {
    const res = await suggest(new mongoose.Types.ObjectId().toString());
    expect(res.status).toBe(404);
  });
});
