import { z } from "zod";

function requiredText(emptyMessage: string, max: number, longMessage: string) {
	return z.string().trim().min(1, emptyMessage).max(max, longMessage);
}

const choiceSchema = z.object({
	id: z.string().trim().min(1).optional(),
	text: requiredText("Enter a choice.", 200, "A choice must be 200 characters or fewer."),
	isCorrect: z.boolean(),
});

export const mcqSchema = z
	.object({
		name: requiredText("Enter a name.", 200, "Name must be 200 characters or fewer."),
		question: requiredText(
			"Enter a question.",
			500,
			"Question must be 500 characters or fewer.",
		),
		choices: z
			.array(choiceSchema)
			.min(2, "Add at least two choices.")
			.max(6, "A question can have at most six choices."),
	})
	.superRefine((value, ctx) => {
		const correctCount = value.choices.filter((choice) => choice.isCorrect).length;
		if (correctCount !== 1) {
			ctx.addIssue({
				code: "custom",
				message: "Choose one correct answer.",
				path: ["correctChoice"],
			});
		}
	});

export const attemptSchema = z.object({
	choiceId: z.string().trim().min(1, "Choose an answer."),
});

export type McqInput = z.infer<typeof mcqSchema>;
export type AttemptInput = z.infer<typeof attemptSchema>;

export type McqChoice = {
	id: string;
	text: string;
	isCorrect: boolean;
	position: number;
};

export type McqSummary = {
	id: string;
	name: string;
	question: string;
	createdAt: string;
	updatedAt: string;
};

export type Mcq = McqSummary & {
	choices: McqChoice[];
};

export type McqAttempt = {
	id: string;
	mcqId: string;
	choiceId: string;
	isCorrect: boolean;
	createdAt: string;
};

export function fieldErrors(error: z.ZodError): Record<string, string> {
	const fields: Record<string, string> = {};
	for (const issue of error.issues) {
		const key = issue.path.join(".");
		if (!key || fields[key]) {
			continue;
		}
		fields[key] = issue.message;
	}
	return fields;
}
