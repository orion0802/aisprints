import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const questionColumns = [
	"id",
	"name",
	"description",
	"choice_a",
	"choice_b",
	"choice_c",
	"choice_d",
	"correct_choice",
	"created_at",
	"updated_at",
] as const;

function readCreateQuestionsSql(): string {
	const migrationsDir = path.join(root, "migrations");
	const names = readdirSync(migrationsDir).filter((name) =>
		name.endsWith("create-questions.sql"),
	);
	expect(names, "expected one *create-questions.sql migration").toHaveLength(1);
	const name = names[0];
	expect(name).toBeDefined();
	return readFileSync(path.join(migrationsDir, name ?? ""), "utf8");
}

describe("questions migration", () => {
	it("creates the questions table with the question columns", () => {
		const sql = readCreateQuestionsSql().toLowerCase();

		expect(sql).toMatch(/create\s+table\s+questions\s*\(/);
		for (const column of questionColumns) {
			expect(sql).toContain(column);
		}
	});

	it("requires one correct choice among A, B, C, and D", () => {
		const sql = readCreateQuestionsSql();

		expect(sql).toMatch(/id\s+text\s+primary\s+key/i);
		expect(sql).toMatch(/correct_choice\s+text\s+not\s+null/i);
		expect(sql).toMatch(/check\s*\(\s*correct_choice\s+in\s*\(\s*'A'\s*,\s*'B'\s*,\s*'C'\s*,\s*'D'\s*\)\s*\)/i);
	});
});
