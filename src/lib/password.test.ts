import { describe, expect, it } from "vitest";

import { hashesEqual, sha256Hex } from "@/lib/password";

const passwordDigest =
	"5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8";

describe("sha256Hex", () => {
	it("hashes password to the known SHA-256 digest", async () => {
		await expect(sha256Hex("password")).resolves.toBe(passwordDigest);
	});

	it("returns a different 64-character lowercase hex digest for a different password", async () => {
		const digest = await sha256Hex("password1");

		expect(digest).not.toBe(passwordDigest);
		expect(digest).toMatch(/^[0-9a-f]{64}$/);
	});
});

describe("hashesEqual", () => {
	it("treats equal hex strings as equal and a one-character difference as not equal", () => {
		expect(hashesEqual(passwordDigest, passwordDigest)).toBe(true);

		const last = passwordDigest.slice(-1) === "a" ? "b" : "a";
		const different = `${passwordDigest.slice(0, -1)}${last}`;
		expect(hashesEqual(passwordDigest, different)).toBe(false);
	});
});
