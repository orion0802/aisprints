import { z } from "zod";

function requiredText(emptyMessage: string, max: number, longMessage: string) {
	return z.string().trim().min(1, emptyMessage).max(max, longMessage);
}

export const questionSchema = z.object({
	name: requiredText("Enter a name.", 200, "Name must be 200 characters or fewer."),
	description: z
		.string()
		.trim()
		.max(500, "Description must be 500 characters or fewer."),
	choiceA: requiredText(
		"Enter choice A.",
		200,
		"Choice A must be 200 characters or fewer.",
	),
	choiceB: requiredText(
		"Enter choice B.",
		200,
		"Choice B must be 200 characters or fewer.",
	),
	choiceC: requiredText(
		"Enter choice C.",
		200,
		"Choice C must be 200 characters or fewer.",
	),
	choiceD: requiredText(
		"Enter choice D.",
		200,
		"Choice D must be 200 characters or fewer.",
	),
	correctChoice: z.enum(["A", "B", "C", "D"], "Choose the correct answer."),
});

export type QuestionInput = z.infer<typeof questionSchema>;

export type Question = QuestionInput & {
	id: string;
	createdAt: string;
	updatedAt: string;
};

export { fieldErrors } from "@/lib/validation/auth";
