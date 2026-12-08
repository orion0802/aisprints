import { beforeEach, describe, expect, it, vi } from "vitest";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
	createUser,
	deleteUser,
	getUserByUsername,
	updateUser,
} from "@/lib/services/users";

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

describe("POST /api/auth/logout", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("returns 200 and ok true", async () => {
		const response = await POST();

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ ok: true });
	});

	it("does not read Cloudflare context or call the user service", async () => {
		await POST();

		expect(getCloudflareContext).not.toHaveBeenCalled();
		expect(createUser).not.toHaveBeenCalled();
		expect(getUserByUsername).not.toHaveBeenCalled();
		expect(updateUser).not.toHaveBeenCalled();
		expect(deleteUser).not.toHaveBeenCalled();
	});
});
