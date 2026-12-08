import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SignupForm } from "@/components/signup-form";

const push = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push }),
}));

const passwordHash =
	"5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8";

async function fillAccount(user: ReturnType<typeof userEvent.setup>, confirm = "password") {
	await user.type(screen.getByRole("textbox", { name: "First name" }), "Ada");
	await user.type(screen.getByRole("textbox", { name: "Last name" }), "Lovelace");
	await user.type(screen.getByRole("textbox", { name: "Username" }), "ada");
	await user.type(screen.getByRole("textbox", { name: "Email" }), "ada@example.com");
	await user.type(screen.getByLabelText(/^Password$/), "password");
	await user.type(screen.getByLabelText("Confirm Password"), confirm);
}

describe("SignupForm", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal("fetch", vi.fn());
	});

	it("shows the account fields and a submit control", () => {
		render(<SignupForm />);

		expect(screen.getByRole("textbox", { name: "First name" })).toBeInstanceOf(HTMLElement);
		expect(screen.getByRole("textbox", { name: "Last name" })).toBeInstanceOf(HTMLElement);
		expect(screen.getByRole("textbox", { name: "Username" })).toBeInstanceOf(HTMLElement);
		expect(screen.getByRole("textbox", { name: "Email" })).toBeInstanceOf(HTMLElement);
		expect(screen.getByLabelText(/^Password$/)).toBeInstanceOf(HTMLElement);
		expect(screen.getByLabelText("Confirm Password")).toBeInstanceOf(HTMLElement);
		expect(screen.getByRole("button", { name: "Create Account" })).toBeInstanceOf(HTMLElement);
	});

	it("does not submit when the confirmation does not match the password", async () => {
		const user = userEvent.setup();
		render(<SignupForm />);

		await fillAccount(user, "different");
		await user.click(screen.getByRole("button", { name: "Create Account" }));

		expect(fetch).not.toHaveBeenCalled();
		expect(screen.getByText("Passwords do not match.").textContent).toBe(
			"Passwords do not match.",
		);
		expect(push).not.toHaveBeenCalled();
	});

	it("posts the password hash and navigates to the question stub", async () => {
		const user = userEvent.setup();
		vi.mocked(fetch).mockResolvedValue(
			new Response(JSON.stringify({ user: { id: "user-1" } }), { status: 201 }),
		);
		render(<SignupForm />);

		await fillAccount(user);
		await user.click(screen.getByRole("button", { name: "Create Account" }));

		expect(fetch).toHaveBeenCalledTimes(1);
		const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
		expect(url).toBe("/api/auth/register");
		expect(init).toMatchObject({ method: "POST" });
		const body = JSON.parse(String(init?.body)) as Record<string, string>;
		expect(body).toEqual({
			firstName: "Ada",
			lastName: "Lovelace",
			username: "ada",
			email: "ada@example.com",
			passwordHash,
		});
		expect(body).not.toHaveProperty("password");
		expect(push).toHaveBeenCalledWith("/questions");
	});

	it("shows a conflict, a field message, or a generic failure and stays on the form", async () => {
		const user = userEvent.setup();
		render(<SignupForm />);

		vi.mocked(fetch).mockResolvedValueOnce(
			new Response(JSON.stringify({ error: "Username already taken" }), { status: 409 }),
		);
		await fillAccount(user);
		await user.click(screen.getByRole("button", { name: "Create Account" }));
		expect(screen.getByText("Username already taken").textContent).toBe(
			"Username already taken",
		);
		expect(push).not.toHaveBeenCalled();

		vi.mocked(fetch).mockResolvedValueOnce(
			new Response(
				JSON.stringify({
					error: "Validation failed",
					fields: { username: "Use only letters, digits, and underscores." },
				}),
				{ status: 400 },
			),
		);
		await user.click(screen.getByRole("button", { name: "Create Account" }));
		expect(screen.getByText("Use only letters, digits, and underscores.").textContent).toBe(
			"Use only letters, digits, and underscores.",
		);
		expect(push).not.toHaveBeenCalled();

		vi.mocked(fetch).mockResolvedValueOnce(
			new Response(JSON.stringify({ error: "Unable to create account" }), { status: 500 }),
		);
		await user.click(screen.getByRole("button", { name: "Create Account" }));
		expect(screen.getByText("Something went wrong. Please try again.").textContent).toBe(
			"Something went wrong. Please try again.",
		);
		expect(push).not.toHaveBeenCalled();
	});
});
