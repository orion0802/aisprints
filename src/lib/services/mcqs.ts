import type { Mcq, McqAttempt, McqInput, McqSummary } from "@/lib/validation/mcqs";

type McqRow = {
	id: string;
	name: string;
	description: string;
	created_at: string;
	updated_at: string;
};

type ChoiceRow = {
	id: string;
	choice_text: string;
	is_correct: number;
	position: number;
};

type AttemptRow = {
	id: string;
	mcq_id: string;
	choice_id: string;
	is_correct: number;
	created_at: string;
};

function createId(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function toSummary(row: McqRow): McqSummary {
	return {
		id: row.id,
		name: row.name,
		description: row.description,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	};
}

function toChoice(row: ChoiceRow) {
	return {
		id: row.id,
		text: row.choice_text,
		isCorrect: row.is_correct === 1,
		position: row.position,
	};
}

function toAttempt(row: AttemptRow): McqAttempt {
	return {
		id: row.id,
		mcqId: row.mcq_id,
		choiceId: row.choice_id,
		isCorrect: row.is_correct === 1,
		createdAt: row.created_at,
	};
}

async function choicesFor(db: D1Database, mcqId: string) {
	const result = await db
		.prepare(
			`SELECT id, choice_text, is_correct, position
       FROM mcq_choices
       WHERE mcq_id = ?1
       ORDER BY position ASC`,
		)
		.bind(mcqId)
		.all<ChoiceRow>();

	return result.results.map(toChoice);
}

export async function listMcqs(db: D1Database): Promise<McqSummary[]> {
	const result = await db
		.prepare(
			`SELECT id, name, description, created_at, updated_at
       FROM mcqs
       ORDER BY created_at DESC, id DESC`,
		)
		.all<McqRow>();

	return result.results.map(toSummary);
}

export async function getMcq(db: D1Database, id: string): Promise<Mcq | null> {
	const result = await db
		.prepare(
			`SELECT id, name, description, created_at, updated_at
       FROM mcqs
       WHERE id = ?1`,
		)
		.bind(id)
		.all<McqRow>();

	const row = result.results[0];
	if (!row) {
		return null;
	}

	return { ...toSummary(row), choices: await choicesFor(db, id) };
}

export async function createMcq(db: D1Database, input: McqInput): Promise<Mcq> {
	const id = createId();
	const statements: D1PreparedStatement[] = [
		db
			.prepare(
				`INSERT INTO mcqs (id, name, description)
         VALUES (?1, ?2, ?3)`,
			)
			.bind(id, input.name, input.description),
	];

	input.choices.forEach((choice, index) => {
		statements.push(
			db
				.prepare(
					`INSERT INTO mcq_choices (id, mcq_id, choice_text, is_correct, position)
           VALUES (?1, ?2, ?3, ?4, ?5)`,
				)
				.bind(createId(), id, choice.text, choice.isCorrect ? 1 : 0, index + 1),
		);
	});

	await db.batch(statements);
	const created = await getMcq(db, id);
	if (!created) {
		throw new Error("Unable to save question");
	}
	return created;
}

export async function updateMcq(
	db: D1Database,
	id: string,
	input: McqInput,
): Promise<Mcq | null> {
	const existing = await getMcq(db, id);
	if (!existing) {
		return null;
	}

	const existingIds = new Set(existing.choices.map((choice) => choice.id));
	const keptIds = input.choices.flatMap((choice) => (choice.id ? [choice.id] : []));
	if (keptIds.some((choiceId) => !existingIds.has(choiceId))) {
		throw new Error("Choice does not belong to this question");
	}

	const statements: D1PreparedStatement[] = [
		db
			.prepare(
				`UPDATE mcqs
         SET name = ?1,
             description = ?2,
             updated_at = datetime('now')
         WHERE id = ?3`,
			)
			.bind(input.name, input.description, id),
		db
			.prepare(
				`UPDATE mcq_choices
         SET is_correct = 0,
             position = position + 100
         WHERE mcq_id = ?1`,
			)
			.bind(id),
	];

	for (const choice of existing.choices) {
		if (!keptIds.includes(choice.id)) {
			statements.push(
				db.prepare(`DELETE FROM mcq_choices WHERE id = ?1 AND mcq_id = ?2`).bind(choice.id, id),
			);
		}
	}

	input.choices.forEach((choice, index) => {
		const position = index + 1;
		const correct = choice.isCorrect ? 1 : 0;
		if (choice.id) {
			statements.push(
				db
					.prepare(
						`UPDATE mcq_choices
             SET choice_text = ?1,
                 is_correct = ?2,
                 position = ?3
             WHERE id = ?4 AND mcq_id = ?5`,
					)
					.bind(choice.text, correct, position, choice.id, id),
			);
			return;
		}
		statements.push(
			db
				.prepare(
					`INSERT INTO mcq_choices (id, mcq_id, choice_text, is_correct, position)
           VALUES (?1, ?2, ?3, ?4, ?5)`,
				)
				.bind(createId(), id, choice.text, correct, position),
		);
	});

	await db.batch(statements);
	return getMcq(db, id);
}

export async function deleteMcq(
	db: D1Database,
	id: string,
): Promise<{ deleted: boolean }> {
	const result = await db.prepare(`DELETE FROM mcqs WHERE id = ?1`).bind(id).run();
	return { deleted: (result.meta.changes ?? 0) > 0 };
}

export async function createAttempt(
	db: D1Database,
	mcqId: string,
	choiceId: string,
): Promise<McqAttempt | null> {
	const choice = await db
		.prepare(
			`SELECT id, is_correct
       FROM mcq_choices
       WHERE id = ?1 AND mcq_id = ?2`,
		)
		.bind(choiceId, mcqId)
		.all<{ id: string; is_correct: number }>();

	const selected = choice.results[0];
	if (!selected) {
		return null;
	}

	const attemptId = createId();
	const inserted = await db
		.prepare(
			`INSERT INTO mcq_attempts (id, mcq_id, choice_id, is_correct)
       VALUES (?1, ?2, ?3, ?4)
       RETURNING id, mcq_id, choice_id, is_correct, created_at`,
		)
		.bind(attemptId, mcqId, choiceId, selected.is_correct)
		.all<AttemptRow>();

	const row = inserted.results[0];
	if (!row) {
		throw new Error("Unable to record attempt");
	}
	return toAttempt(row);
}
