import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LoginForm } from "@/components/login-form";

const push = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push }),
}));

const passwordHash =
	"5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8";

describe("LoginForm", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal("fetch", vi.fn());
	});

	it("posts the username and password hash, then navigates to the question stub", async () => {
		const user = userEvent.setup();
		vi.mocked(fetch).mockResolvedValue(
			new Response(JSON.stringify({ user: { id: "user-1" } }), { status: 200 }),
		);
		render(<LoginForm />);

		await user.type(screen.getByRole("textbox", { name: "Username" }), "ada");
		await user.type(screen.getByLabelText("Password"), "password");
		await user.click(screen.getByRole("button", { name: "Login" }));

		expect(fetch).toHaveBeenCalledTimes(1);
		const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
		expect(url).toBe("/api/auth/login");
		expect(init).toMatchObject({ method: "POST" });
		const body = JSON.parse(String(init?.body)) as Record<string, string>;
		expect(body).toEqual({ username: "ada", passwordHash });
		expect(body).not.toHaveProperty("password");
		expect(push).toHaveBeenCalledWith("/questions");
	});

	it("shows the invalid credentials message", async () => {
		const user = userEvent.setup();
		vi.mocked(fetch).mockResolvedValue(
			new Response(JSON.stringify({ error: "Invalid username or password" }), {
				status: 401,
			}),
		);
		render(<LoginForm />);

		await user.type(screen.getByRole("textbox", { name: "Username" }), "ada");
		await user.type(screen.getByLabelText("Password"), "password");
		await user.click(screen.getByRole("button", { name: "Login" }));

		expect(screen.getByText("Invalid username or password").textContent).toBe(
			"Invalid username or password",
		);
		expect(push).not.toHaveBeenCalled();
	});
});
