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
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

describe("Group creation", () => {
  it("create a group", async () => {
    const res = await request(app)
      .post("/api/groups")
      .send({
        name: "Manali",
        members: [b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(201);
  });
});

describe("creator auto added", () => {
  it("checks if the creator is added to members", async () => {
    const res = await request(app)
      .post("/api/groups")
      .send({
        name: "Manali",
        members: [b.body.user._id, d.body.user._id],
      })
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
});

describe("duplicated ids", () => {
  it("does not add it to the members", async () => {
    const res = await request(app)
      .post("/api/groups")
      .send({
        name: "Manali",
        members: [b.body.user._id, b.body.user._id, d.body.user._id],
      })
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
});

describe("an unknown user test", () => {
  it("returns an error", async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .post("/api/groups")
      .send({
        name: "Manali",
        members: [b.body.user._id, d.body.user._id, fakeId],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(400);
  });
});

describe("duplicate group name", () => {
  it("returns an error", async () => {
    const res = await request(app)
      .post("/api/groups")
      .send({
        name: "Manali",
        members: [b.body.user._id, b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res.status).toBe(201)
    const res2 = await request(app)
      .post("/api/groups")
      .send({
        name: "Manali",
        members: [b.body.user._id, b.body.user._id, d.body.user._id],
      })
      .set("Authorization", `Bearer ${a.body.token}`);
    expect(res2.status).toBe(409);
  });
});

describe("no token", () => {
  it("return an error", async () => {
    const res = await request(app)
      .post("/api/groups")
      .send({
        name: "Manali",
        members: [b.body.user._id, b.body.user._id, d.body.user._id],
      });
    expect(res.status).toBe(401);
  });
});
