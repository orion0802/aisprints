import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { QuestionAttempt } from "@/components/question-attempt";

const question = {
	id: "q1",
	name: "Photosynthesis",
	question: "How plants make food",
	choices: [
		{ id: "c1", text: "Sunlight" },
		{ id: "c2", text: "Gravity" },
	],
};

describe("question attempt", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal("fetch", vi.fn());
	});

	it("records the selected choice and shows the result", async () => {
		const user = userEvent.setup();
		vi.mocked(fetch).mockResolvedValue(
			new Response(
				JSON.stringify({
					attempt: { id: "a1", mcqId: "q1", choiceId: "c2", isCorrect: false, createdAt: "now" },
				}),
				{ status: 201 },
			),
		);
		render(<QuestionAttempt question={question} />);
		expect(screen.getByText("How plants make food").textContent).toBe("How plants make food");

		await user.click(screen.getByRole("radio", { name: "2. Gravity" }));
		await user.click(screen.getByRole("button", { name: "Submit answer" }));

		const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
		expect(url).toBe("/api/mcqs/q1/attempts");
		expect(init).toMatchObject({ method: "POST" });
		expect(JSON.parse(String(init?.body))).toEqual({ choiceId: "c2" });
		expect(screen.getByText("Incorrect.").textContent).toBe("Incorrect.");
	});
});
