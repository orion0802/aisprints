import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { QuestionForm } from "@/components/question-form";
import type { Question } from "@/lib/validation/questions";

const push = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push }),
}));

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

async function fillNewQuestion(user: ReturnType<typeof userEvent.setup>) {
	await user.type(screen.getByRole("textbox", { name: "Name" }), "Photosynthesis");
	await user.type(screen.getByRole("textbox", { name: "Description" }), "How plants make food");
	await user.type(screen.getByRole("textbox", { name: "Choice A" }), "Sunlight");
	await user.type(screen.getByRole("textbox", { name: "Choice B" }), "Gravity");
	await user.type(screen.getByRole("textbox", { name: "Choice C" }), "Sound");
	await user.type(screen.getByRole("textbox", { name: "Choice D" }), "Magnetism");
	await user.click(screen.getByRole("radio", { name: "A" }));
}

describe("question form", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal("fetch", vi.fn());
	});

	it("shows save and cancel for a new question", () => {
		render(<QuestionForm question={null} />);

		expect(screen.getByRole("heading", { name: "New question" }).textContent).toBe(
			"New question",
		);
		expect(screen.getByRole("button", { name: "Save" }).textContent).toBe("Save");
		expect(screen.getByRole("button", { name: "Cancel" }).textContent).toBe("Cancel");
	});

	it("stays on the form when the name is blank and does not save", async () => {
		const user = userEvent.setup();
		render(<QuestionForm question={null} />);

		await user.click(screen.getByRole("button", { name: "Save" }));

		expect(screen.getByText("Enter a name.").textContent).toBe("Enter a name.");
		expect(fetch).not.toHaveBeenCalled();
		expect(push).not.toHaveBeenCalled();
	});

	it("saves a new question and returns to the list", async () => {
		const user = userEvent.setup();
		vi.mocked(fetch).mockResolvedValue(
			new Response(JSON.stringify({ question }), { status: 201 }),
		);
		render(<QuestionForm question={null} />);

		await fillNewQuestion(user);
		await user.click(screen.getByRole("button", { name: "Save" }));

		expect(fetch).toHaveBeenCalledTimes(1);
		const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
		expect(url).toBe("/api/questions");
		expect(init).toMatchObject({ method: "POST" });
		expect(JSON.parse(String(init?.body))).toEqual({
			name: "Photosynthesis",
			description: "How plants make food",
			choiceA: "Sunlight",
			choiceB: "Gravity",
			choiceC: "Sound",
			choiceD: "Magnetism",
			correctChoice: "A",
		});
		expect(push).toHaveBeenCalledWith("/questions");
	});

	it("updates an existing question", async () => {
		const user = userEvent.setup();
		vi.mocked(fetch).mockResolvedValue(
			new Response(JSON.stringify({ question }), { status: 200 }),
		);
		render(<QuestionForm question={question} />);

		expect(screen.getByRole("heading", { name: "Edit question" }).textContent).toBe(
			"Edit question",
		);
		await user.clear(screen.getByRole("textbox", { name: "Name" }));
		await user.type(screen.getByRole("textbox", { name: "Name" }), "Plant energy");
		await user.click(screen.getByRole("button", { name: "Save" }));

		const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
		expect(url).toBe("/api/questions/q1");
		expect(init).toMatchObject({ method: "PUT" });
		expect(JSON.parse(String(init?.body)).name).toBe("Plant energy");
		expect(push).toHaveBeenCalledWith("/questions");
	});

	it("cancels without saving", async () => {
		const user = userEvent.setup();
		render(<QuestionForm question={null} />);

		await user.type(screen.getByRole("textbox", { name: "Name" }), "Draft");
		await user.click(screen.getByRole("button", { name: "Cancel" }));

		expect(fetch).not.toHaveBeenCalled();
		expect(push).toHaveBeenCalledWith("/questions");
	});
});
