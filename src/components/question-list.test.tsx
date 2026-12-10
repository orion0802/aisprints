import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { QuestionList } from "@/components/question-list";
import type { McqSummary } from "@/lib/validation/mcqs";

const push = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push, refresh }),
}));

vi.mock("next/link", () => ({
	default: ({
		href,
		children,
		...props
	}: {
		href: string;
		children: React.ReactNode;
	}) => (
		<a href={href} {...props}>
			{children}
		</a>
	),
}));

const question: McqSummary = {
	id: "q1",
	name: "Photosynthesis",
	question: "How plants make food",
	createdAt: "2026-12-10 12:00:00",
	updatedAt: "2026-12-10 12:00:00",
};

describe("question list", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal("fetch", vi.fn());
	});

	it("lists the name and question and links to a new question", () => {
		render(<QuestionList questions={[question]} />);

		expect(screen.getByRole("columnheader", { name: "Question" }).textContent).toBe("Question");
		expect(screen.getByRole("cell", { name: "Photosynthesis" }).textContent).toBe(
			"Photosynthesis",
		);
		expect(screen.getByRole("cell", { name: "How plants make food" }).textContent).toBe(
			"How plants make food",
		);
		expect(screen.getByRole("link", { name: "Create question" }).getAttribute("href")).toBe(
			"/questions/new",
		);
	});

	it("shows an empty bank when there are no questions", () => {
		render(<QuestionList questions={[]} />);

		expect(screen.getByText("No questions yet.").textContent).toBe("No questions yet.");
		expect(screen.queryByRole("button", { name: /actions for/i })).toBeNull();
	});

	it("opens edit and preview from the actions menu", async () => {
		const user = userEvent.setup();
		render(<QuestionList questions={[question]} />);

		await user.click(screen.getByRole("button", { name: "Actions for Photosynthesis" }));
		if (!screen.queryByRole("menuitem", { name: "Edit" })) {
			await user.keyboard("{ArrowDown}");
		}

		expect(screen.getByRole("menuitem", { name: "Edit" }).getAttribute("href")).toBe(
			"/questions/q1/edit",
		);
		expect(screen.getByRole("menuitem", { name: "Preview" }).getAttribute("href")).toBe(
			"/questions/q1",
		);
		expect(screen.getByRole("menuitem", { name: "Try" }).getAttribute("href")).toBe(
			"/questions/q1/try",
		);
		expect(screen.getByRole("menuitem", { name: "Delete" }).textContent).toBe("Delete");
	});

	it("deletes a question after confirmation", async () => {
		const user = userEvent.setup();
		vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
		render(<QuestionList questions={[question]} />);

		await user.click(screen.getByRole("button", { name: "Actions for Photosynthesis" }));
		if (!screen.queryByRole("menuitem", { name: "Delete" })) {
			await user.keyboard("{ArrowDown}");
		}
		await user.click(screen.getByRole("menuitem", { name: "Delete" }));
		await user.click(screen.getByRole("button", { name: "Delete" }));

		expect(fetch).toHaveBeenCalledTimes(1);
		const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
		expect(url).toBe("/api/mcqs/q1");
		expect(init).toMatchObject({ method: "DELETE" });
		expect(refresh).toHaveBeenCalledTimes(1);
	});

	it("logs out and navigates to login", async () => {
		const user = userEvent.setup();
		vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
		render(<QuestionList questions={[]} />);

		await user.click(screen.getByRole("button", { name: "Log out" }));

		expect(fetch).toHaveBeenCalledTimes(1);
		const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
		expect(url).toBe("/api/auth/logout");
		expect(init).toMatchObject({ method: "POST" });
		expect(push).toHaveBeenCalledWith("/login");
	});
});
