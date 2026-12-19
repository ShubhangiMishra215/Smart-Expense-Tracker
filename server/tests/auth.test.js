import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import app from "../app.js";

let mongoServer;

const user = {
  name: "Test User",
  email: "test@example.com",
  password: "password123",
};

const registerUser = (overrides = {}) =>
  request(app)
    .post("/api/auth/register")
    .send({ ...user, ...overrides });

const login = (password) =>
  request(app).post("/api/auth/login").send({ email: user.email, password });

const searchUser = (token, email) =>
  request(app)
    .get(`/api/auth/search?email=${email}`)
    .set("Authorization", `Bearer ${token}`);

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: { version: "7.0.14" },
  });
  await mongoose.connect(mongoServer.getUri());
}, 300000);

afterEach(async () => {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

describe("POST /api/auth/register", () => {
  it("creates a new user without exposing the password", async () => {
    const res = await registerUser();

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user).not.toHaveProperty("password");
  });

  it("rejects a duplicate email", async () => {
    await registerUser();
    const res = await registerUser();

    expect(res.status).toBe(409);
  });

  it("rejects a missing email", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "X", password: "password123" });

    expect(res.status).toBe(400);
  });

  it("never includes the password anywhere in the response", async () => {
    const res = await registerUser();

    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });
});

describe("POST /api/auth/login", () => {
  it("returns a token for the right password", async () => {
    await registerUser();
    const res = await login(user.password);

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  it("rejects a wrong password", async () => {
    await registerUser();
    const res = await login("wrongpassword");

    expect(res.status).toBe(401);
    expect(res.body.token).toBeUndefined();
  });

  it("rejects an email that does not exist", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "ghost@example.com", password: "password123" });

    expect(res.status).toBe(401);
  });
});

describe("GET /api/auth/search", () => {
  it("returns 401 without a token", async () => {
    const res = await request(app).get("/api/auth/search?email=a@example.com");

    expect(res.status).toBe(401);
  });

  it("finds a registered user by email", async () => {
    const a = await registerUser();
    await registerUser({ name: "User B", email: "b@example.com" });

    const res = await searchUser(a.body.token, "b@example.com");

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      name: "User B",
      email: "b@example.com",
    });
    expect(res.body.user.id).toBeDefined();
  });

  it("never exposes the password", async () => {
    const a = await registerUser();
    await registerUser({ name: "User B", email: "b@example.com" });

    const res = await searchUser(a.body.token, "b@example.com");

    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });

  it("returns 404 when nobody matches", async () => {
    const a = await registerUser();

    const res = await searchUser(a.body.token, "nobody@example.com");

    expect(res.status).toBe(404);
  });

  it("does not return the searching user themselves", async () => {
    const a = await registerUser();

    const res = await searchUser(a.body.token, user.email);

    expect(res.status).toBe(404);
  });

  it("returns 400 for a blank email", async () => {
    const a = await registerUser();

    const res = await request(app)
      .get("/api/auth/search?email=%20%20")
      .set("Authorization", `Bearer ${a.body.token}`);

    expect(res.status).toBe(400);
  });

  it("search is case-insensitive", async () => {
    const a = await registerUser();
    await registerUser({ name: "User B", email: "b@example.com" });

    const res = await searchUser(a.body.token, "B@Example.com");

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe("b@example.com");
  });
});

describe("Auth middleware", () => {
  it("rejects a garbage token", async () => {
    const res = await request(app)
      .get("/api/expenses")
      .set("Authorization", "Bearer abc");

    expect(res.status).toBe(401);
  });

  it("rejects a token without the Bearer prefix", async () => {
    const a = await registerUser();

    const res = await request(app)
      .get("/api/expenses")
      .set("Authorization", a.body.token);

    expect(res.status).toBe(401);
  });
});