import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import HomePage from "./page";

describe("home page", () => {
	it("links to register and login", () => {
		render(<HomePage />);

		expect(screen.getByRole("link", { name: "Register" }).getAttribute("href")).toBe("/register");
		expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe("/login");
	});
});
