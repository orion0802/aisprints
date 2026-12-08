import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const usersColumns = [
	"id",
	"first_name",
	"last_name",
	"username",
	"email",
	"password_hash",
	"created_at",
	"updated_at",
] as const;

function stripJsonc(text: string): string {
	return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

function readCreateUsersSql(): string {
	const migrationsDir = path.join(root, "migrations");
	let names: string[] = [];
	try {
		names = readdirSync(migrationsDir).filter((name) =>
			name.endsWith("create-users.sql"),
		);
	} catch {
		names = [];
	}

	expect(names, "expected one *create-users.sql migration").toHaveLength(1);
	const name = names[0];
	expect(name).toBeDefined();
	return readFileSync(path.join(migrationsDir, name ?? ""), "utf8");
}

describe("users migration", () => {
	it("creates the users table with the account columns", () => {
		const sql = readCreateUsersSql().toLowerCase();

		expect(sql).toMatch(/create\s+table\s+users\s*\(/);
		for (const column of usersColumns) {
			expect(sql).toContain(column);
		}
	});

	it("declares id as the primary key and unique username and email", () => {
		const sql = readCreateUsersSql();

		expect(sql).toMatch(/id\s+text\s+primary\s+key/i);
		expect(sql).toMatch(/username\s+text\s+not\s+null\s+unique/i);
		expect(sql).toMatch(/email\s+text\s+not\s+null\s+unique/i);
	});

	it("binds D1 as DB for marksquizmaker", () => {
		const raw = readFileSync(path.join(root, "wrangler.jsonc"), "utf8");
		const config = JSON.parse(stripJsonc(raw)) as {
			d1_databases?: { binding?: string; database_name?: string }[];
		};

		expect(config.d1_databases).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					binding: "DB",
					database_name: "marksquizmaker",
				}),
			]),
		);
	});
});
