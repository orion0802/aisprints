import { describe, expect, it } from "vitest";

import { mcqSchema } from "@/lib/validation/mcqs";

const valid = {
	name: "Photosynthesis",
	question: "How plants make food",
	choices: [
		{ text: "Sunlight", isCorrect: true },
		{ text: "Gravity", isCorrect: false },
	],
};

describe("mcq schema", () => {
	it("parses a question with two choices and one correct answer", () => {
		expect(mcqSchema.parse(valid)).toEqual(valid);
	});

	it("rejects a blank question", () => {
		const parsed = mcqSchema.safeParse({ ...valid, question: "   " });
		expect(parsed.success).toBe(false);
		if (!parsed.success) {
			expect(parsed.error.issues.some((issue) => issue.message === "Enter a question.")).toBe(true);
		}
	});

	it("accepts up to six choices", () => {
		const choices = Array.from({ length: 6 }, (_, index) => ({
			text: `Choice ${index + 1}`,
			isCorrect: index === 0,
		}));
		expect(mcqSchema.parse({ ...valid, choices }).choices).toHaveLength(6);
	});

	it("rejects one choice, seven choices, and a question with no single correct answer", () => {
		expect(mcqSchema.safeParse({ ...valid, choices: [valid.choices[0]] }).success).toBe(false);
		expect(
			mcqSchema.safeParse({
				...valid,
				choices: Array.from({ length: 7 }, () => ({ text: "Choice", isCorrect: false })),
			}).success,
		).toBe(false);

		const noneCorrect = mcqSchema.safeParse({
			...valid,
			choices: valid.choices.map((choice) => ({ ...choice, isCorrect: false })),
		});
		expect(noneCorrect.success).toBe(false);
		if (!noneCorrect.success) {
			expect(noneCorrect.error.issues.some((issue) => issue.message === "Choose one correct answer.")).toBe(
				true,
			);
		}
	});
});
