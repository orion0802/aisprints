import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	UserConflictError,
	createUser,
	deleteUser,
	getUserByUsername,
	updateUser,
} from "@/lib/services/users";

const passwordHash =
	"5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8";

type Call = {
	sql: string;
	args: unknown[];
	method: "all" | "run";
};

type FakeOptions = {
	onAll?: (sql: string, args: unknown[]) => { results: unknown[] };
	onRun?: (sql: string, args: unknown[]) => { meta: { changes: number } };
};

function createFakeDb(options: FakeOptions = {}) {
	const calls: Call[] = [];
	const db = {
		prepare(sql: string) {
			return {
				bind(...args: unknown[]) {
					return {
						async all() {
							calls.push({ sql, args, method: "all" });
							if (options.onAll) {
								return options.onAll(sql, args);
							}
							return { results: [] };
						},
						async run() {
							calls.push({ sql, args, method: "run" });
							if (options.onRun) {
								return options.onRun(sql, args);
							}
							return { success: true, meta: { changes: 0 } };
						},
					};
				},
			};
		},
	};

	return { db: db as unknown as D1Database, calls };
}

const account = {
	firstName: "Ada",
	lastName: "Lovelace",
	username: "ada",
	email: "ada@example.com",
	passwordHash,
};

describe("users service", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("inserts with numbered placeholders and returns the account without the hash", async () => {
		const { db, calls } = createFakeDb({
			onAll(sql) {
				if (!/insert\s+into\s+users/i.test(sql)) {
					return { results: [] };
				}
				return {
					results: [
						{
							id: "user-1",
							first_name: account.firstName,
							last_name: account.lastName,
							username: account.username,
							email: account.email,
						},
					],
				};
			},
		});

		const user = await createUser(db, account);

		expect(calls).toHaveLength(1);
		expect(calls[0]?.method).toBe("all");
		expect(calls[0]?.sql).toMatch(/insert\s+into\s+users/i);
		expect(calls[0]?.sql).toContain("?1");
		expect(calls[0]?.sql).toContain("?2");
		expect(calls[0]?.sql).toContain("?3");
		expect(calls[0]?.sql).toContain("?4");
		expect(calls[0]?.sql).toContain("?5");
		expect(calls[0]?.args).toEqual([
			"Ada",
			"Lovelace",
			"ada",
			"ada@example.com",
			passwordHash,
		]);
		expect(user).toEqual({
			id: "user-1",
			firstName: "Ada",
			lastName: "Lovelace",
			username: "ada",
			email: "ada@example.com",
		});
		expect(user).not.toHaveProperty("password_hash");
		expect(Object.keys(user).sort()).toEqual([
			"email",
			"firstName",
			"id",
			"lastName",
			"username",
		]);
	});

	it("throws distinguishable conflicts that name the username and the email", async () => {
		const usernameDb = createFakeDb({
			onAll(sql) {
				if (/insert\s+into\s+users/i.test(sql)) {
					throw new Error("UNIQUE constraint failed: users.username");
				}
				return { results: [] };
			},
			onRun(sql) {
				if (/insert\s+into\s+users/i.test(sql)) {
					throw new Error("UNIQUE constraint failed: users.username");
				}
				return { meta: { changes: 0 } };
			},
		});
		const emailDb = createFakeDb({
			onAll(sql) {
				if (/insert\s+into\s+users/i.test(sql)) {
					throw new Error("UNIQUE constraint failed: users.email");
				}
				return { results: [] };
			},
			onRun(sql) {
				if (/insert\s+into\s+users/i.test(sql)) {
					throw new Error("UNIQUE constraint failed: users.email");
				}
				return { meta: { changes: 0 } };
			},
		});

		const usernameConflict = createUser(usernameDb.db, account);
		const emailConflict = createUser(emailDb.db, {
			...account,
			username: "ada2",
		});

		await expect(usernameConflict).rejects.toBeInstanceOf(UserConflictError);
		await expect(usernameConflict).rejects.toMatchObject({
			field: "username",
			value: "ada",
		});
		await expect(emailConflict).rejects.toMatchObject({
			field: "email",
			value: "ada@example.com",
		});

		const usernameError = await usernameConflict.catch((error: unknown) => error);
		const emailError = await emailConflict.catch((error: unknown) => error);
		expect(usernameError).not.toEqual(emailError);
	});

	it("accepts a username and email that are the same string", async () => {
		const shared = "ada_lovelace";
		const { db, calls } = createFakeDb({
			onAll() {
				return {
					results: [
						{
							id: "user-2",
							first_name: "Ada",
							last_name: "Lovelace",
							username: shared,
							email: shared,
						},
					],
				};
			},
		});

		const user = await createUser(db, {
			...account,
			username: shared,
			email: shared,
		});

		expect(calls[0]?.args).toEqual(["Ada", "Lovelace", shared, shared, passwordHash]);
		expect(user.username).toBe(shared);
		expect(user.email).toBe(shared);
	});

	it("returns the stored row including password_hash, or null when the username is missing", async () => {
		const stored = {
			id: "user-1",
			first_name: "Ada",
			last_name: "Lovelace",
			username: "ada",
			email: "ada@example.com",
			password_hash: passwordHash,
			created_at: "2026-12-08 15:00:00",
			updated_at: "2026-12-08 15:00:00",
		};
		const found = createFakeDb({
			onAll() {
				return { results: [stored] };
			},
		});

		await expect(getUserByUsername(found.db, "ada")).resolves.toEqual(stored);
		expect(found.calls[0]?.method).toBe("all");
		expect(found.calls[0]?.sql.toLowerCase()).toContain("password_hash");
		expect(found.calls[0]?.sql).toContain("?1");
		expect(found.calls[0]?.args).toEqual(["ada"]);

		const missing = createFakeDb({
			onAll() {
				return { results: [] };
			},
		});
		await expect(getUserByUsername(missing.db, "missing")).resolves.toBeNull();
	});

	it("updates the name, username, and email, sets updated_at, and omits the hash", async () => {
		const { db, calls } = createFakeDb({
			onAll(sql) {
				if (!/update\s+users/i.test(sql)) {
					return { results: [] };
				}
				return {
					results: [
						{
							id: "user-1",
							first_name: "Augusta",
							last_name: "King",
							username: "ada_k",
							email: "king@example.com",
						},
					],
				};
			},
		});

		const user = await updateUser(db, "user-1", {
			firstName: "Augusta",
			lastName: "King",
			username: "ada_k",
			email: "king@example.com",
		});

		expect(calls[0]?.method).toBe("all");
		expect(calls[0]?.sql).toMatch(/update\s+users/i);
		expect(calls[0]?.sql.toLowerCase()).toContain("first_name");
		expect(calls[0]?.sql.toLowerCase()).toContain("last_name");
		expect(calls[0]?.sql.toLowerCase()).toContain("username");
		expect(calls[0]?.sql.toLowerCase()).toContain("email");
		expect(calls[0]?.sql.toLowerCase()).toContain("updated_at");
		expect(calls[0]?.args).toEqual([
			"Augusta",
			"King",
			"ada_k",
			"king@example.com",
			"user-1",
		]);
		expect(user).toEqual({
			id: "user-1",
			firstName: "Augusta",
			lastName: "King",
			username: "ada_k",
			email: "king@example.com",
		});
		expect(user).not.toHaveProperty("password_hash");
	});

	it("deletes by id and reports whether a row was removed", async () => {
		const removed = createFakeDb({
			onRun() {
				return { meta: { changes: 1 } };
			},
		});

		await expect(deleteUser(removed.db, "user-1")).resolves.toEqual({ deleted: true });
		expect(removed.calls[0]?.method).toBe("run");
		expect(removed.calls[0]?.sql).toMatch(/delete\s+from\s+users/i);
		expect(removed.calls[0]?.sql).toContain("?1");
		expect(removed.calls[0]?.args).toEqual(["user-1"]);

		const absent = createFakeDb({
			onRun() {
				return { meta: { changes: 0 } };
			},
		});
		await expect(deleteUser(absent.db, "missing")).resolves.toEqual({ deleted: false });
	});
});
