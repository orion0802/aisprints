import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { QuestionPreview } from "@/components/question-preview";
import type { Mcq } from "@/lib/validation/mcqs";

const question: Mcq = {
	id: "q1",
	name: "Photosynthesis",
	question: "How plants make food",
	createdAt: "2026-12-10 12:00:00",
	updatedAt: "2026-12-10 12:00:00",
	choices: [
		{ id: "c1", text: "Sunlight", isCorrect: true, position: 1 },
		{ id: "c2", text: "Gravity", isCorrect: false, position: 2 },
	],
};

describe("question preview", () => {
	it("shows each choice and marks the correct one", () => {
		render(<QuestionPreview question={question} />);

		expect(screen.getByRole("heading", { name: "Photosynthesis" }).textContent).toBe("Photosynthesis");
		expect(screen.getByText("How plants make food").textContent).toBe("How plants make food");
		const sunlight = screen.getByText("Sunlight").closest("li");
		expect(sunlight?.textContent).toContain("Sunlight");
		expect(sunlight?.textContent).toContain("Correct");
		expect(screen.getByText("Gravity").closest("li")?.textContent).not.toContain("Correct");
	});
});
