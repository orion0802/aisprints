import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	createQuestion,
	deleteQuestion,
	getQuestion,
	listQuestions,
	updateQuestion,
} from "@/lib/services/questions";

type Call = {
	sql: string;
	args: unknown[];
	method: "all" | "run";
};

type FakeOptions = {
	onAll?: (sql: string, args: unknown[]) => { results: unknown[] };
	onRun?: (sql: string, args: unknown[]) => { meta: { changes: number } };
};

function createFakeDb(options: FakeOptions = {}) {
	const calls: Call[] = [];
	const db = {
		prepare(sql: string) {
			const runAll = async (args: unknown[]) => {
				calls.push({ sql, args, method: "all" });
				if (options.onAll) {
					return options.onAll(sql, args);
				}
				return { results: [] };
			};
			return {
				async all() {
					return runAll([]);
				},
				bind(...args: unknown[]) {
					return {
						async all() {
							return runAll(args);
						},
						async run() {
							calls.push({ sql, args, method: "run" });
							if (options.onRun) {
								return options.onRun(sql, args);
							}
							return { success: true, meta: { changes: 0 } };
						},
					};
				},
			};
		},
	};

	return { db: db as unknown as D1Database, calls };
}

const input = {
	name: "Photosynthesis",
	description: "How plants make food",
	choiceA: "Sunlight",
	choiceB: "Gravity",
	choiceC: "Sound",
	choiceD: "Magnetism",
	correctChoice: "A" as const,
};

const row = {
	id: "q1",
	name: input.name,
	description: input.description,
	choice_a: input.choiceA,
	choice_b: input.choiceB,
	choice_c: input.choiceC,
	choice_d: input.choiceD,
	correct_choice: "A",
	created_at: "2026-12-10 12:00:00",
	updated_at: "2026-12-10 12:00:00",
};

const question = {
	id: "q1",
	...input,
	createdAt: row.created_at,
	updatedAt: row.updated_at,
};

describe("questions service", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("lists questions newest first", async () => {
		const { db, calls } = createFakeDb({
			onAll() {
				return { results: [row] };
			},
		});

		await expect(listQuestions(db)).resolves.toEqual([question]);
		expect(calls[0]?.sql).toMatch(/from\s+questions/i);
		expect(calls[0]?.sql).toMatch(/order\s+by\s+created_at\s+desc/i);
		expect(calls[0]?.args).toEqual([]);
	});

	it("returns one question by id and null when it is missing", async () => {
		const { db } = createFakeDb({
			onAll(_sql, args) {
				return { results: args[0] === "q1" ? [row] : [] };
			},
		});

		await expect(getQuestion(db, "q1")).resolves.toEqual(question);
		await expect(getQuestion(db, "missing")).resolves.toBeNull();
	});

	it("inserts with numbered placeholders and returns the saved question", async () => {
		const { db, calls } = createFakeDb({
			onAll(sql) {
				if (!/insert\s+into\s+questions/i.test(sql)) {
					return { results: [] };
				}
				return { results: [row] };
			},
		});

		await expect(createQuestion(db, input)).resolves.toEqual(question);
		expect(calls[0]?.sql).toMatch(/insert\s+into\s+questions/i);
		for (const placeholder of ["?1", "?2", "?3", "?4", "?5", "?6", "?7"]) {
			expect(calls[0]?.sql).toContain(placeholder);
		}
		expect(calls[0]?.args).toEqual([
			"Photosynthesis",
			"How plants make food",
			"Sunlight",
			"Gravity",
			"Sound",
			"Magnetism",
			"A",
		]);
	});

	it("updates the question, sets updated_at, and returns null when the id is missing", async () => {
		const updatedRow = { ...row, name: "Plant energy", updated_at: "2026-12-10 13:00:00" };
		const { db, calls } = createFakeDb({
			onAll(sql, args) {
				if (!/update\s+questions/i.test(sql) || args[7] !== "q1") {
					return { results: [] };
				}
				return { results: [updatedRow] };
			},
		});

		const updated = await updateQuestion(db, "q1", { ...input, name: "Plant energy" });

		expect(calls[0]?.sql).toMatch(/updated_at\s*=\s*datetime\('now'\)/i);
		expect(calls[0]?.sql).toContain("?8");
		expect(calls[0]?.args[7]).toBe("q1");
		expect(updated?.name).toBe("Plant energy");
		await expect(updateQuestion(db, "missing", input)).resolves.toBeNull();
	});

	it("deletes by id and reports when nothing was removed", async () => {
		const { db, calls } = createFakeDb({
			onRun(_sql, args) {
				return { meta: { changes: args[0] === "q1" ? 1 : 0 } };
			},
		});

		await expect(deleteQuestion(db, "q1")).resolves.toEqual({ deleted: true });
		expect(calls[0]?.sql).toMatch(/delete\s+from\s+questions/i);
		expect(calls[0]?.args).toEqual(["q1"]);
		await expect(deleteQuestion(db, "missing")).resolves.toEqual({ deleted: false });
	});
});
