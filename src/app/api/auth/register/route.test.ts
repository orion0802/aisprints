import { beforeEach, describe, expect, it, vi } from "vitest";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { UserConflictError, createUser } from "@/lib/services/users";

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

const passwordHash =
	"5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8";

const registerBody = {
	firstName: "Ada",
	lastName: "Lovelace",
	username: "ada",
	email: "ada@example.com",
	passwordHash,
};

const publicUser = {
	id: "user-1",
	firstName: "Ada",
	lastName: "Lovelace",
	username: "ada",
	email: "ada@example.com",
};

function post(body: unknown) {
	return new Request("http://localhost/api/auth/register", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
}

describe("POST /api/auth/register", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(createUser).mockReset();
	});

	it("returns 201 and the user without password_hash, passing the hash through unchanged", async () => {
		vi.mocked(createUser).mockResolvedValue({
			...publicUser,
			password_hash: passwordHash,
		} as unknown as Awaited<ReturnType<typeof createUser>>);

		const response = await POST(post(registerBody));
		const body = await response.json();
		const { env } = getCloudflareContext();

		expect(response.status).toBe(201);
		expect(body).toEqual({ user: publicUser });
		expect(body.user).not.toHaveProperty("password_hash");
		expect(createUser).toHaveBeenCalledWith(env.DB, registerBody);
	});

	it("returns 400 and does not create a user when the body is invalid", async () => {
		const response = await POST(post({ ...registerBody, username: "a" }));
		const body = await response.json();

		expect(response.status).toBe(400);
		expect(body.error).toBe("Validation failed");
		expect(body.fields).toEqual(
			expect.objectContaining({ username: expect.any(String) }),
		);
		expect(createUser).not.toHaveBeenCalled();
	});

	it("returns 409 for a username conflict and a distinct 409 for an email conflict", async () => {
		vi.mocked(createUser).mockRejectedValueOnce(
			new UserConflictError("username", "ada"),
		);
		const usernameResponse = await POST(post(registerBody));

		vi.mocked(createUser).mockRejectedValueOnce(
			new UserConflictError("email", "ada@example.com"),
		);
		const emailResponse = await POST(post(registerBody));

		expect(usernameResponse.status).toBe(409);
		expect(await usernameResponse.json()).toEqual({ error: "Username already taken" });
		expect(emailResponse.status).toBe(409);
		expect(await emailResponse.json()).toEqual({ error: "Email already taken" });
	});

	it("returns 500 when account creation fails unexpectedly", async () => {
		vi.mocked(createUser).mockRejectedValue(new Error("database unavailable"));

		const response = await POST(post(registerBody));

		expect(response.status).toBe(500);
		expect(await response.json()).toEqual({ error: "Unable to create account" });
	});
});
