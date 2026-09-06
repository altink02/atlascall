import { describe, expect, it } from "vitest";
import { CreateUserSchema } from "./dto/users.dto.js";

describe("CreateUserSchema", () => {
  it("requires password when not inviteByEmail", () => {
    const r = CreateUserSchema.safeParse({
      email: "a@example.com",
      name: "Agent One",
      role: "AGENT",
    });
    expect(r.success).toBe(false);
  });

  it("allows omit password when inviteByEmail", () => {
    const r = CreateUserSchema.safeParse({
      email: "a@example.com",
      name: "Agent One",
      role: "AGENT",
      inviteByEmail: true,
    });
    expect(r.success).toBe(true);
  });

  it("accepts password create without invite flag", () => {
    const r = CreateUserSchema.safeParse({
      email: "a@example.com",
      name: "Agent One",
      role: "AGENT",
      password: "x".repeat(8) + "A1",
    });
    expect(r.success).toBe(true);
  });
});
