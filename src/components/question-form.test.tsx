import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { QuestionForm } from "@/components/question-form";
import type { Mcq } from "@/lib/validation/mcqs";

const push = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push }),
}));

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

describe("question form", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal("fetch", vi.fn());
	});

	it("starts with two choices and can add a third", async () => {
		const user = userEvent.setup();
		render(<QuestionForm question={null} />);

		expect(screen.getAllByRole("textbox", { name: /choice /i })).toHaveLength(2);
		await user.click(screen.getByRole("button", { name: "Add choice" }));
		expect(screen.getAllByRole("textbox", { name: /choice /i })).toHaveLength(3);
	});

	it("saves a new question with the choices and the correct answer", async () => {
		const user = userEvent.setup();
		vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ question }), { status: 201 }));
		render(<QuestionForm question={null} />);

		await user.type(screen.getByRole("textbox", { name: "Name" }), "Photosynthesis");
		await user.type(screen.getByRole("textbox", { name: "Question" }), "How plants make food");
		await user.type(screen.getByRole("textbox", { name: "Choice 1" }), "Sunlight");
		await user.type(screen.getByRole("textbox", { name: "Choice 2" }), "Gravity");
		await user.click(screen.getByRole("radio", { name: "Choice 1" }));
		await user.click(screen.getByRole("button", { name: "Save" }));

		const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
		expect(url).toBe("/api/mcqs");
		expect(init).toMatchObject({ method: "POST" });
		expect(JSON.parse(String(init?.body))).toEqual({
			name: "Photosynthesis",
			question: "How plants make food",
			choices: [
				{ text: "Sunlight", isCorrect: true },
				{ text: "Gravity", isCorrect: false },
			],
		});
		expect(push).toHaveBeenCalledWith("/questions");
	});

	it("does not save when no correct answer is chosen", async () => {
		const user = userEvent.setup();
		render(<QuestionForm question={null} />);

		await user.type(screen.getByRole("textbox", { name: "Name" }), "Photosynthesis");
		await user.type(screen.getByRole("textbox", { name: "Question" }), "How plants make food");
		await user.type(screen.getByRole("textbox", { name: "Choice 1" }), "Sunlight");
		await user.type(screen.getByRole("textbox", { name: "Choice 2" }), "Gravity");
		await user.click(screen.getByRole("button", { name: "Save" }));

		expect(screen.getByText("Choose one correct answer.").textContent).toBe("Choose one correct answer.");
		expect(fetch).not.toHaveBeenCalled();
	});

	it("cancels without saving", async () => {
		const user = userEvent.setup();
		render(<QuestionForm question={null} />);

		await user.click(screen.getByRole("button", { name: "Cancel" }));

		expect(fetch).not.toHaveBeenCalled();
		expect(push).toHaveBeenCalledWith("/questions");
	});
});
