import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@opennextjs/cloudflare", () => ({
	getCloudflareContext: vi.fn(),
}));

vi.mock("@/lib/services/questions", () => ({
	listQuestions: vi.fn(),
}));

vi.mock("@/components/question-list", () => ({
	QuestionList: ({ questions }: { questions: unknown[] }) => (
		<div>Question list ({questions.length})</div>
	),
}));

describe("questions page", () => {
	it("loads the bank and renders the list", async () => {
		const { getCloudflareContext } = await import("@opennextjs/cloudflare");
		const { listQuestions } = await import("@/lib/services/questions");
		vi.mocked(getCloudflareContext).mockReturnValue({
			env: { DB: { binding: "DB" } },
		} as unknown as ReturnType<typeof getCloudflareContext>);
		vi.mocked(listQuestions).mockResolvedValue([
			{
				id: "q1",
				name: "Photosynthesis",
				description: "",
				choiceA: "Sunlight",
				choiceB: "Gravity",
				choiceC: "Sound",
				choiceD: "Magnetism",
				correctChoice: "A",
				createdAt: "2026-12-10 12:00:00",
				updatedAt: "2026-12-10 12:00:00",
			},
		]);

		const { default: QuestionsPage } = await import("./page");
		render(await QuestionsPage());

		expect(screen.getByText("Question list (1)").textContent).toBe("Question list (1)");
		expect(listQuestions).toHaveBeenCalledWith({ binding: "DB" });
	});
});
