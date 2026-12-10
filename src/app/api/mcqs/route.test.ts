import { beforeEach, describe, expect, it, vi } from "vitest";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createMcq } from "@/lib/services/mcqs";

import { POST } from "./route";

vi.mock("@opennextjs/cloudflare", () => ({
	getCloudflareContext: vi.fn(() => ({
		env: { DB: { binding: "DB" } },
	})),
}));

vi.mock("@/lib/services/mcqs", () => ({
	createMcq: vi.fn(),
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
	name: input.name,
	description: input.description,
	createdAt: "2026-12-10 12:00:00",
	updatedAt: "2026-12-10 12:00:00",
	choices: [
		{ id: "c1", text: "Sunlight", isCorrect: true, position: 1 },
		{ id: "c2", text: "Gravity", isCorrect: false, position: 2 },
	],
};

function post(body: unknown) {
	return new Request("http://localhost/api/mcqs", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
}

describe("POST /api/mcqs", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(createMcq).mockReset();
	});

	it("returns 201 and the saved question", async () => {
		vi.mocked(createMcq).mockResolvedValue(question);
		const response = await POST(post(input));
		const body = await response.json();
		const { env } = getCloudflareContext();

		expect(response.status).toBe(201);
		expect(body).toEqual({ question });
		expect(createMcq).toHaveBeenCalledWith(env.DB, input);
	});

	it("returns 400 and does not save when there are fewer than two choices", async () => {
		const response = await POST(post({ ...input, choices: [input.choices[0]] }));
		const body = await response.json();

		expect(response.status).toBe(400);
		expect(body.error).toBe("Validation failed");
		expect(createMcq).not.toHaveBeenCalled();
	});

	it("returns 500 when saving fails", async () => {
		vi.mocked(createMcq).mockRejectedValue(new Error("db down"));
		const response = await POST(post(input));

		expect(response.status).toBe(500);
		expect(await response.json()).toEqual({ error: "Unable to save question" });
	});
});
