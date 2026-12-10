import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { QuestionPreview } from "@/components/question-preview";
import type { Question } from "@/lib/validation/questions";

const question: Question = {
	id: "q1",
	name: "Photosynthesis",
	description: "How plants make food",
	choiceA: "Sunlight",
	choiceB: "Gravity",
	choiceC: "Sound",
	choiceD: "Magnetism",
	correctChoice: "A",
	createdAt: "2026-12-10 12:00:00",
	updatedAt: "2026-12-10 12:00:00",
};

describe("question preview", () => {
	it("shows the name, description, choices, and the correct answer", () => {
		render(<QuestionPreview question={question} />);

		expect(screen.getByRole("heading", { name: "Photosynthesis" }).textContent).toBe(
			"Photosynthesis",
		);
		expect(screen.getByText("How plants make food").textContent).toBe("How plants make food");
		const sunlight = screen.getByText("Sunlight").closest("li");
		expect(sunlight?.textContent).toContain("Sunlight");
		expect(sunlight?.textContent).toContain("Correct");
	});
});
