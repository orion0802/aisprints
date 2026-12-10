import { beforeEach, describe, expect, it, vi } from "vitest";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createQuestion } from "@/lib/services/questions";

import { POST } from "./route";

vi.mock("@opennextjs/cloudflare", () => ({
	getCloudflareContext: vi.fn(() => ({
		env: { DB: { binding: "DB" } },
	})),
}));

vi.mock("@/lib/services/questions", () => ({
	createQuestion: vi.fn(),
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
	updatedAt: "2026-12-10 12:00:00",
};

function post(body: unknown) {
	return new Request("http://localhost/api/questions", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
}

describe("POST /api/questions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(createQuestion).mockReset();
	});

	it("returns 201 and the saved question", async () => {
		vi.mocked(createQuestion).mockResolvedValue(question);
		const response = await POST(post(input));
		const body = await response.json();
		const { env } = getCloudflareContext();

		expect(response.status).toBe(201);
		expect(body).toEqual({ question });
		expect(createQuestion).toHaveBeenCalledWith(env.DB, input);
	});

	it("returns 400 and does not save when the body is invalid", async () => {
		const response = await POST(post({ ...input, name: " " }));
		const body = await response.json();

		expect(response.status).toBe(400);
		expect(body.error).toBe("Validation failed");
		expect(body.fields.name).toBe("Enter a name.");
		expect(createQuestion).not.toHaveBeenCalled();
	});

	it("returns 500 when saving fails", async () => {
		vi.mocked(createQuestion).mockRejectedValue(new Error("db down"));
		const response = await POST(post(input));
		const body = await response.json();

		expect(response.status).toBe(500);
		expect(body).toEqual({ error: "Unable to save question" });
	});
});
