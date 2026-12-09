import { describe, expect, it } from "vitest";

import { loginSchema, registerSchema } from "@/lib/validation/auth";

const passwordHash =
	"5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8";

const validRegister = {
	firstName: "Ada",
	lastName: "Lovelace",
	username: "ada",
	email: "ada@example.com",
	passwordHash,
};

describe("registerSchema", () => {
	it("parses a valid body and keeps the hash without a plaintext password", () => {
		const parsed = registerSchema.safeParse({
			...validRegister,
			password: "password",
		});

		expect(parsed.success).toBe(true);
		if (!parsed.success) {
			return;
		}

		expect(parsed.data.passwordHash).toBe(passwordHash);
		expect(parsed.data).not.toHaveProperty("password");
	});

	it("rejects blank names, a short or spaced username, an email without @, a bad hash, and a missing field", () => {
		expect(registerSchema.safeParse({ ...validRegister, firstName: " " }).success).toBe(
			false,
		);
		expect(registerSchema.safeParse({ ...validRegister, lastName: "" }).success).toBe(
			false,
		);
		expect(registerSchema.safeParse({ ...validRegister, username: "ad" }).success).toBe(
			false,
		);
		expect(
			registerSchema.safeParse({ ...validRegister, username: "ada lovelace" }).success,
		).toBe(false);
		expect(
			registerSchema.safeParse({ ...validRegister, email: "ada.example.com" }).success,
		).toBe(false);
		expect(
			registerSchema.safeParse({
				...validRegister,
				passwordHash: "ABCDEF",
			}).success,
		).toBe(false);
		expect(
			registerSchema.safeParse({
				...validRegister,
				passwordHash: passwordHash.toUpperCase(),
			}).success,
		).toBe(false);

		const { firstName, lastName, username, passwordHash: hash } = validRegister;
		expect(
			registerSchema.safeParse({ firstName, lastName, username, passwordHash: hash }).success,
		).toBe(false);
	});
});

describe("loginSchema", () => {
	it("parses a valid body and rejects a bad username or hash", () => {
		const parsed = loginSchema.safeParse({
			username: "ada",
			passwordHash,
		});

		expect(parsed.success).toBe(true);
		if (parsed.success) {
			expect(parsed.data).toEqual({ username: "ada", passwordHash });
		}

		expect(loginSchema.safeParse({ username: "ad", passwordHash }).success).toBe(false);
		expect(
			loginSchema.safeParse({ username: "ada lovelace", passwordHash }).success,
		).toBe(false);
		expect(loginSchema.safeParse({ username: "ada", passwordHash: "nope" }).success).toBe(
			false,
		);
		expect(loginSchema.safeParse({ username: "ada" }).success).toBe(false);
	});
});
