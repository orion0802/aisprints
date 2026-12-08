import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import QuestionsPage from "./page";

const push = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push }),
}));

describe("questions page", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal("fetch", vi.fn());
	});

	it("shows the next-sprint stub and a log out button", () => {
		render(<QuestionsPage />);

		expect(
			screen.getByText(/multiple-choice question bank will be built in the next sprint/i)
				.textContent,
		).toMatch(/next sprint/i);
		expect(screen.getByRole("button", { name: "Log out" }).textContent).toBe("Log out");
	});

	it("does not offer a control for adding or saving a question", () => {
		render(<QuestionsPage />);

		expect(screen.queryByRole("button", { name: /add|save/i })).toBeNull();
		expect(screen.queryByRole("textbox", { name: /question/i })).toBeNull();
	});

	it("logs out and navigates to login", async () => {
		const user = userEvent.setup();
		vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
		render(<QuestionsPage />);

		await user.click(screen.getByRole("button", { name: "Log out" }));

		expect(fetch).toHaveBeenCalledTimes(1);
		const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
		expect(url).toBe("/api/auth/logout");
		expect(init).toMatchObject({ method: "POST" });
		expect(push).toHaveBeenCalledWith("/login");
	});
});
