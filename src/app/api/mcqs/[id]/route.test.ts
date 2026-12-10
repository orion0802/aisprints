import { beforeEach, describe, expect, it, vi } from "vitest";

import { deleteMcq, updateMcq } from "@/lib/services/mcqs";

import { DELETE, PUT } from "./route";

vi.mock("@opennextjs/cloudflare", () => ({
	getCloudflareContext: vi.fn(() => ({
		env: { DB: { binding: "DB" } },
	})),
}));

vi.mock("@/lib/services/mcqs", () => ({
	updateMcq: vi.fn(),
	deleteMcq: vi.fn(),
}));

const input = {
	name: "Photosynthesis",
	description: "How plants make food",
	choices: [
		{ text: "Sunlight", isCorrect: true },
		{ text: "Gravity", isCorrect: false },
	],
};

const question = {
	id: "q1",
	...input,
	createdAt: "2026-12-10 12:00:00",
	updatedAt: "2026-12-10 13:00:00",
	choices: input.choices.map((choice, index) => ({
		id: `c${index + 1}`,
		...choice,
		position: index + 1,
	})),
};

function context(id: string) {
	return { params: Promise.resolve({ id }) };
}

describe("PUT and DELETE /api/mcqs/:id", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(updateMcq).mockReset();
		vi.mocked(deleteMcq).mockReset();
	});

	it("returns 200 and the updated question", async () => {
		vi.mocked(updateMcq).mockResolvedValue(question);
		const response = await PUT(
			new Request("http://localhost/api/mcqs/q1", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(input),
			}),
			context("q1"),
		);

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ question });
	});

	it("returns 404 when the question to update does not exist", async () => {
		vi.mocked(updateMcq).mockResolvedValue(null);
		const response = await PUT(
			new Request("http://localhost/api/mcqs/missing", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(input),
			}),
			context("missing"),
		);

		expect(response.status).toBe(404);
		expect(await response.json()).toEqual({ error: "Question not found" });
	});

	it("returns 200 when a question is deleted and 404 when it is already gone", async () => {
		vi.mocked(deleteMcq).mockResolvedValueOnce({ deleted: true });
		const removed = await DELETE(new Request("http://localhost/api/mcqs/q1"), context("q1"));
		expect(removed.status).toBe(200);

		vi.mocked(deleteMcq).mockResolvedValueOnce({ deleted: false });
		const missing = await DELETE(new Request("http://localhost/api/mcqs/missing"), context("missing"));
		expect(missing.status).toBe(404);
		expect(await missing.json()).toEqual({ error: "Question not found" });
	});
});
