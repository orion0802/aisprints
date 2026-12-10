import { describe, expect, it } from "vitest";

import { questionSchema } from "@/lib/validation/questions";

const valid = {
	name: "Photosynthesis",
	description: "How plants make food",
	choiceA: "Sunlight",
	choiceB: "Gravity",
	choiceC: "Sound",
	choiceD: "Magnetism",
	correctChoice: "A",
};

describe("question schema", () => {
	it("parses a question with a name, description, four choices, and one correct answer", () => {
		expect(questionSchema.parse(valid)).toEqual(valid);
	});

	it("allows a blank description and trims the name", () => {
		expect(
			questionSchema.parse({ ...valid, name: "  Photosynthesis  ", description: "  " }),
		).toMatchObject({ name: "Photosynthesis", description: "" });
	});

	it("rejects a blank name, a blank choice, and a missing correct answer", () => {
		const missingName = questionSchema.safeParse({ ...valid, name: " " });
		const missingChoice = questionSchema.safeParse({ ...valid, choiceC: "" });
		const missingCorrect = questionSchema.safeParse({ ...valid, correctChoice: "" });

		expect(missingName.success).toBe(false);
		expect(missingChoice.success).toBe(false);
		expect(missingCorrect.success).toBe(false);
		if (!missingName.success) {
			expect(missingName.error.issues[0]?.message).toBe("Enter a name.");
		}
		if (!missingCorrect.success) {
			expect(missingCorrect.error.issues[0]?.message).toBe("Choose the correct answer.");
		}
	});
});
