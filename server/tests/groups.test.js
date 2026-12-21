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
      console.log(res.body);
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
