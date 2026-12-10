import { beforeEach, describe, expect, it, vi } from "vitest";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { deleteQuestion, updateQuestion } from "@/lib/services/questions";

import { DELETE, PUT } from "./route";

vi.mock("@opennextjs/cloudflare", () => ({
	getCloudflareContext: vi.fn(() => ({
		env: { DB: { binding: "DB" } },
	})),
}));

vi.mock("@/lib/services/questions", () => ({
	updateQuestion: vi.fn(),
	deleteQuestion: vi.fn(),
}));

const input = {
	name: "Photosynthesis",
	description: "How plants make food",
	choiceA: "Sunlight",
	choiceB: "Gravity",
	choiceC: "Sound",
	choiceD: "Magnetism",
	correctChoice: "A",
};

const question = {
	id: "q1",
	...input,
	createdAt: "2026-12-10 12:00:00",
	updatedAt: "2026-12-10 13:00:00",
};

function context(id: string) {
	return { params: Promise.resolve({ id }) };
}

function put(id: string, body: unknown) {
	return PUT(
		new Request(`http://localhost/api/questions/${id}`, {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(body),
		}),
		context(id),
	);
}

describe("PUT and DELETE /api/questions/:id", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(updateQuestion).mockReset();
		vi.mocked(deleteQuestion).mockReset();
	});

	it("returns 200 and the updated question", async () => {
		vi.mocked(updateQuestion).mockResolvedValue(question);
		const response = await put("q1", input);
		const body = await response.json();
		const { env } = getCloudflareContext();

		expect(response.status).toBe(200);
		expect(body).toEqual({ question });
		expect(updateQuestion).toHaveBeenCalledWith(env.DB, "q1", input);
	});

	it("returns 404 when the question to update does not exist", async () => {
		vi.mocked(updateQuestion).mockResolvedValue(null);
		const response = await put("missing", input);
		const body = await response.json();

		expect(response.status).toBe(404);
		expect(body).toEqual({ error: "Question not found" });
	});

	it("returns 400 and does not update when the body is invalid", async () => {
		const response = await put("q1", { ...input, correctChoice: "E" });
		const body = await response.json();

		expect(response.status).toBe(400);
		expect(body.error).toBe("Validation failed");
		expect(updateQuestion).not.toHaveBeenCalled();
	});

	it("returns 200 when a question is deleted and 404 when it is already gone", async () => {
		vi.mocked(deleteQuestion).mockResolvedValueOnce({ deleted: true });
		const removed = await DELETE(new Request("http://localhost/api/questions/q1"), context("q1"));
		expect(removed.status).toBe(200);
		expect(await removed.json()).toEqual({ ok: true });

		vi.mocked(deleteQuestion).mockResolvedValueOnce({ deleted: false });
		const missing = await DELETE(
			new Request("http://localhost/api/questions/missing"),
			context("missing"),
		);
		expect(missing.status).toBe(404);
		expect(await missing.json()).toEqual({ error: "Question not found" });
	});

	it("returns 500 when deleting fails", async () => {
		vi.mocked(deleteQuestion).mockRejectedValue(new Error("db down"));
		const response = await DELETE(new Request("http://localhost/api/questions/q1"), context("q1"));
		const body = await response.json();

		expect(response.status).toBe(500);
		expect(body).toEqual({ error: "Unable to delete question" });
	});
});
