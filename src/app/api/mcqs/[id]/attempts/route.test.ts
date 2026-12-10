import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAttempt } from "@/lib/services/mcqs";

import { POST } from "./route";

vi.mock("@opennextjs/cloudflare", () => ({
	getCloudflareContext: vi.fn(() => ({
		env: { DB: { binding: "DB" } },
	})),
}));

vi.mock("@/lib/services/mcqs", () => ({
	createAttempt: vi.fn(),
}));

const attempt = {
	id: "a1",
	mcqId: "q1",
	choiceId: "c2",
	isCorrect: false,
	createdAt: "2026-12-10 13:00:00",
};

function context(id: string) {
	return { params: Promise.resolve({ id }) };
}

function post(id: string, body: unknown) {
	return POST(
		new Request(`http://localhost/api/mcqs/${id}/attempts`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(body),
		}),
		context(id),
	);
}

describe("POST /api/mcqs/:id/attempts", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(createAttempt).mockReset();
	});

	it("returns 201 and the recorded attempt", async () => {
		vi.mocked(createAttempt).mockResolvedValue(attempt);
		const response = await post("q1", { choiceId: "c2" });

		expect(response.status).toBe(201);
		expect(await response.json()).toEqual({ attempt });
		expect(createAttempt).toHaveBeenCalledWith({ binding: "DB" }, "q1", "c2");
	});

	it("returns 400 when no choice is submitted", async () => {
		const response = await post("q1", { choiceId: " " });

		expect(response.status).toBe(400);
		expect(createAttempt).not.toHaveBeenCalled();
	});

	it("returns 404 when the choice is not on that question", async () => {
		vi.mocked(createAttempt).mockResolvedValue(null);
		const response = await post("q1", { choiceId: "missing" });

		expect(response.status).toBe(404);
		expect(await response.json()).toEqual({ error: "Question not found" });
	});
});
