import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import app from "../app.js";

let mongoServer;

const user = { name: "Test User", email: "test@example.com", password: "password123" };
const register = () => request(app).post("/api/auth/register").send(user);
const login = (password) =>
  request(app).post("/api/auth/login").send({ email: user.email, password });

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({ binary: { version: "7.0.14" } });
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
    const res = await register();

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user).not.toHaveProperty("password");
  });

  it("rejects a duplicate email", async () => {
    await register();
    const res = await register();

    expect(res.status).toBe(409);
  });
});

describe("POST /api/auth/login", () => {
  it("returns a token for the right password", async () => {
    await register();
    const res = await login(user.password);

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  it("rejects a wrong password", async () => {
    await register();
    const res = await login("wrongpassword");

    expect(res.status).toBe(401);
    expect(res.body.token).toBeUndefined();
  });
});