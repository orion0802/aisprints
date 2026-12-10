import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readCreateMcqSql(): string {
	const migrationsDir = path.join(root, "migrations");
	const names = readdirSync(migrationsDir).filter((name) => name.endsWith("create-mcq-tables.sql"));
	expect(names, "expected one *create-mcq-tables.sql migration").toHaveLength(1);
	const name = names[0];
	expect(name).toBeDefined();
	return readFileSync(path.join(migrationsDir, name ?? ""), "utf8");
}

describe("mcq migration", () => {
	it("replaces the wide questions table with mcqs, choices, and attempts", () => {
		const sql = readCreateMcqSql();

		expect(sql).toMatch(/drop\s+table\s+if\s+exists\s+questions/i);
		expect(sql).toMatch(/create\s+table\s+mcqs\s*\(/i);
		expect(sql).toMatch(/create\s+table\s+mcq_choices\s*\(/i);
		expect(sql).toMatch(/create\s+table\s+mcq_attempts\s*\(/i);
	});

	it("stores the question name and description, and ties choices and attempts to that question", () => {
		const sql = readCreateMcqSql().toLowerCase();

		expect(sql).toMatch(/name\s+text\s+not\s+null/);
		expect(sql).toContain("description");
		expect(sql).toContain("created_at");
		expect(sql).toContain("updated_at");
		expect(sql).toMatch(/mcq_id\s+text\s+not\s+null\s+references\s+mcqs/);
		expect(sql).toMatch(/choice_id\s+text\s+not\s+null\s+references\s+mcq_choices/);
		expect(sql).toMatch(/is_correct\s+integer\s+not\s+null/);
	});

	it("renames the mcq description column to question", () => {
		const migrationsDir = path.join(root, "migrations");
		const names = readdirSync(migrationsDir).filter((name) => name.endsWith(".sql"));
		const sql = names
			.map((name) => readFileSync(path.join(migrationsDir, name), "utf8"))
			.join("\n")
			.toLowerCase();

		expect(sql).toMatch(/alter\s+table\s+mcqs\s+rename\s+column\s+description\s+to\s+question/);
	});
});
