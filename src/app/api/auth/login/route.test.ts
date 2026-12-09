import { beforeEach, describe, expect, it, vi } from "vitest";

import { hashesEqual, sha256Hex } from "@/lib/password";
import { getUserByUsername } from "@/lib/services/users";

import { POST } from "./route";

vi.mock("@opennextjs/cloudflare", () => ({
	getCloudflareContext: vi.fn(() => ({
		env: { DB: { binding: "DB" } },
	})),
}));

vi.mock("@/lib/services/users", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/services/users")>();
	return {
		...actual,
		createUser: vi.fn(),
		getUserByUsername: vi.fn(),
		updateUser: vi.fn(),
		deleteUser: vi.fn(),
	};
});

vi.mock("@/lib/password", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/password")>();
	return {
		...actual,
		sha256Hex: vi.fn(actual.sha256Hex),
		hashesEqual: vi.fn(actual.hashesEqual),
	};
});

const passwordHash =
	"5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8";

const otherHash =
	"6e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8";

const storedUser = {
	id: "user-1",
	first_name: "Ada",
	last_name: "Lovelace",
	username: "ada",
	email: "ada@example.com",
	password_hash: passwordHash,
	created_at: "2026-12-08 15:00:00",
	updated_at: "2026-12-08 15:00:00",
};

const publicUser = {
	id: "user-1",
	firstName: "Ada",
	lastName: "Lovelace",
	username: "ada",
	email: "ada@example.com",
};

function post(body: unknown) {
	return new Request("http://localhost/api/auth/login", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
}

describe("POST /api/auth/login", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(getUserByUsername).mockReset();
	});

	it("returns 200 and the user without password_hash when the stored hash matches", async () => {
		vi.mocked(getUserByUsername).mockResolvedValue(storedUser);

		const response = await POST(post({ username: "ada", passwordHash }));
		const body = await response.json();

		expect(response.status).toBe(200);
		expect(body).toEqual({ user: publicUser });
		expect(body.user).not.toHaveProperty("password_hash");
	});

	it("returns the same 401 body for an unknown username and a mismatched hash", async () => {
		vi.mocked(getUserByUsername).mockResolvedValueOnce(null);
		const unknownResponse = await POST(post({ username: "ada", passwordHash }));

		vi.mocked(getUserByUsername).mockResolvedValueOnce({
			...storedUser,
			password_hash: otherHash,
		});
		const mismatchResponse = await POST(post({ username: "ada", passwordHash }));

		expect(unknownResponse.status).toBe(401);
		expect(mismatchResponse.status).toBe(401);
		const unknownBody = await unknownResponse.json();
		const mismatchBody = await mismatchResponse.json();
		expect(unknownBody).toEqual({ error: "Invalid username or password" });
		expect(unknownBody).toEqual(mismatchBody);
	});

	it("returns 400 and does not look up the user when the body is invalid", async () => {
		const response = await POST(post({ username: "a", passwordHash }));
		const body = await response.json();

		expect(response.status).toBe(400);
		expect(body).toEqual(
			expect.objectContaining({
				error: "Validation failed",
				fields: expect.objectContaining({ username: expect.any(String) }),
			}),
		);
		expect(getUserByUsername).not.toHaveBeenCalled();
	});

	it("returns 500 when the lookup fails unexpectedly", async () => {
		vi.mocked(getUserByUsername).mockRejectedValue(new Error("database unavailable"));

		const response = await POST(post({ username: "ada", passwordHash }));

		expect(response.status).toBe(500);
		expect(await response.json()).toEqual({ error: "Unable to log in" });
	});

	it("compares the submitted hash directly and does not pass it through sha256Hex", async () => {
		vi.mocked(getUserByUsername).mockResolvedValue(storedUser);

		const response = await POST(post({ username: "ada", passwordHash }));

		expect(response.status).toBe(200);
		expect(sha256Hex).not.toHaveBeenCalled();
		expect(hashesEqual).toHaveBeenCalledWith(passwordHash, passwordHash);
	});
});
