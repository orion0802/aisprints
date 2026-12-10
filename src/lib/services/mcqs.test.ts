import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAttempt, createMcq, deleteMcq, listMcqs, updateMcq } from "@/lib/services/mcqs";

type Call = { sql: string; args: unknown[]; method: "all" | "run" | "batch" };

function createFakeDb(options: {
	onAll?: (sql: string, args: unknown[]) => { results: unknown[] };
	onRun?: (sql: string, args: unknown[]) => { meta: { changes: number } };
} = {}) {
	const calls: Call[] = [];
	const db = {
		prepare(sql: string) {
			return {
				bind(...args: unknown[]) {
					return {
						sql,
						args,
						async all() {
							calls.push({ sql, args, method: "all" });
							return options.onAll?.(sql, args) ?? { results: [] };
						},
						async run() {
							calls.push({ sql, args, method: "run" });
							return options.onRun?.(sql, args) ?? { success: true, meta: { changes: 0 } };
						},
					};
				},
				async all() {
					calls.push({ sql, args: [], method: "all" });
					return options.onAll?.(sql, []) ?? { results: [] };
				},
			};
		},
		async batch(statements: { sql: string; args: unknown[] }[]) {
			return statements.map((statement) => {
				calls.push({ sql: statement.sql, args: statement.args, method: "batch" });
				return options.onAll?.(statement.sql, statement.args) ?? { results: [] };
			});
		},
	};

	return { db: db as unknown as D1Database, calls };
}

const input = {
	name: "Photosynthesis",
	question: "How plants make food",
	choices: [
		{ text: "Sunlight", isCorrect: true },
		{ text: "Gravity", isCorrect: false },
	],
};

const mcqRow = {
	id: "q1",
	name: input.name,
	question: input.question,
	created_at: "2026-12-10 12:00:00",
	updated_at: "2026-12-10 12:00:00",
};

const choiceRows = [
	{ id: "c1", choice_text: "Sunlight", is_correct: 1, position: 1 },
	{ id: "c2", choice_text: "Gravity", is_correct: 0, position: 2 },
];

describe("mcq service", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("lists questions from the mcqs table, newest first", async () => {
		const { db, calls } = createFakeDb({
			onAll() {
				return { results: [mcqRow] };
			},
		});

		const questions = await listMcqs(db);

		expect(questions[0]).toMatchObject({
			id: "q1",
			name: "Photosynthesis",
			question: "How plants make food",
		});
		expect(calls[0]?.sql).toMatch(/select[\s\S]*\bquestion\b/i);
		expect(questions[0]).not.toHaveProperty("choices");
		expect(calls[0]?.sql).toMatch(/from\s+mcqs/i);
		expect(calls[0]?.sql).toMatch(/order\s+by\s+created_at\s+desc/i);
	});

	it("inserts the question and each choice with a foreign key and a position", async () => {
		const { db, calls } = createFakeDb({
			onAll(sql, args) {
				if (/from\s+mcqs/i.test(sql)) {
					return { results: [{ ...mcqRow, id: args[0] }] };
				}
				if (/from\s+mcq_choices/i.test(sql)) {
					return { results: choiceRows };
				}
				return { results: [] };
			},
		});

		const created = await createMcq(db, input);
		const inserts = calls.filter((call) => call.method === "batch");
		const mcqInsert = inserts[0];
		const choiceInserts = inserts.slice(1);

		expect(mcqInsert?.sql).toMatch(/insert\s+into\s+mcqs/i);
		expect(mcqInsert?.sql).toMatch(/\bquestion\b/i);
		expect(mcqInsert?.args[1]).toBe("Photosynthesis");
		expect(mcqInsert?.args[2]).toBe("How plants make food");
		expect(choiceInserts).toHaveLength(2);
		expect(choiceInserts[0]?.sql).toMatch(/insert\s+into\s+mcq_choices/i);
		expect(choiceInserts[0]?.args[1]).toBe(mcqInsert?.args[0]);
		expect(choiceInserts[0]?.args[3]).toBe(1);
		expect(choiceInserts[0]?.args[4]).toBe(1);
		expect(choiceInserts[1]?.args[3]).toBe(0);
		expect(choiceInserts[1]?.args[4]).toBe(2);
		expect(created.choices).toHaveLength(2);
		expect(created.choices[0]?.isCorrect).toBe(true);
	});

	it("updates the question and rewrites choice positions without keeping a foreign choice", async () => {
		const { db, calls } = createFakeDb({
			onAll(sql, args) {
				if (/from\s+mcqs/i.test(sql)) {
					return { results: args[0] === "missing" ? [] : [mcqRow] };
				}
				if (/from\s+mcq_choices/i.test(sql)) {
					return { results: choiceRows };
				}
				return { results: [] };
			},
		});

		const updated = await updateMcq(db, "q1", {
			...input,
			name: "Plant energy",
			choices: [
				{ id: "c1", text: "Light", isCorrect: true },
				{ id: "c2", text: "Gravity", isCorrect: false },
			],
		});

		const batch = calls.filter((call) => call.method === "batch");
		expect(batch[0]?.sql).toMatch(/updated_at\s*=\s*datetime\('now'\)/i);
		expect(batch[0]?.sql).toMatch(/\bquestion\s*=/i);
		expect(batch[0]?.args[0]).toBe("Plant energy");
		expect(batch[0]?.args[1]).toBe("How plants make food");
		expect(batch.some((call) => /position\s*=\s*position\s*\+\s*100/i.test(call.sql))).toBe(true);
		expect(updated).not.toBeNull();
		await expect(updateMcq(db, "missing", input)).resolves.toBeNull();
		await expect(
			updateMcq(db, "q1", {
				...input,
				choices: [
					{ id: "other", text: "Light", isCorrect: true },
					{ text: "Gravity", isCorrect: false },
				],
			}),
		).rejects.toThrow(/does not belong/i);
	});

	it("deletes the mcq row by id", async () => {
		const { db, calls } = createFakeDb({
			onRun(_sql, args) {
				return { meta: { changes: args[0] === "q1" ? 1 : 0 } };
			},
		});

		await expect(deleteMcq(db, "q1")).resolves.toEqual({ deleted: true });
		expect(calls[0]?.sql).toMatch(/delete\s+from\s+mcqs/i);
		await expect(deleteMcq(db, "missing")).resolves.toEqual({ deleted: false });
	});

	it("records an attempt from the stored choice and copies whether that choice is correct", async () => {
		const { db, calls } = createFakeDb({
			onAll(sql, args) {
				if (/from\s+mcq_choices/i.test(sql)) {
					return args[0] === "c2" && args[1] === "q1"
						? { results: [{ id: "c2", is_correct: 0 }] }
						: { results: [] };
				}
				if (/insert\s+into\s+mcq_attempts/i.test(sql)) {
					return {
						results: [
							{
								id: args[0],
								mcq_id: args[1],
								choice_id: args[2],
								is_correct: args[3],
								created_at: "2026-12-10 13:00:00",
							},
						],
					};
				}
				return { results: [] };
			},
		});

		const attempt = await createAttempt(db, "q1", "c2");

		expect(attempt).toMatchObject({
			mcqId: "q1",
			choiceId: "c2",
			isCorrect: false,
		});
		expect(calls.some((call) => /insert\s+into\s+mcq_attempts/i.test(call.sql))).toBe(true);
		await expect(createAttempt(db, "q1", "missing")).resolves.toBeNull();
	});
});
