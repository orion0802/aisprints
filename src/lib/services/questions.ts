import type { Question, QuestionInput } from "@/lib/validation/questions";

type QuestionRow = {
	id: string;
	name: string;
	description: string;
	choice_a: string;
	choice_b: string;
	choice_c: string;
	choice_d: string;
	correct_choice: Question["correctChoice"];
	created_at: string;
	updated_at: string;
};

const questionColumns = `id, name, description, choice_a, choice_b, choice_c, choice_d, correct_choice, created_at, updated_at`;

function toQuestion(row: QuestionRow): Question {
	return {
		id: row.id,
		name: row.name,
		description: row.description,
		choiceA: row.choice_a,
		choiceB: row.choice_b,
		choiceC: row.choice_c,
		choiceD: row.choice_d,
		correctChoice: row.correct_choice,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	};
}

export async function listQuestions(db: D1Database): Promise<Question[]> {
	const result = await db
		.prepare(
			`SELECT ${questionColumns}
       FROM questions
       ORDER BY created_at DESC, id DESC`,
		)
		.all<QuestionRow>();

	return result.results.map(toQuestion);
}

export async function getQuestion(
	db: D1Database,
	id: string,
): Promise<Question | null> {
	const result = await db
		.prepare(
			`SELECT ${questionColumns}
       FROM questions
       WHERE id = ?1`,
		)
		.bind(id)
		.all<QuestionRow>();

	const row = result.results[0];
	return row ? toQuestion(row) : null;
}

export async function createQuestion(
	db: D1Database,
	input: QuestionInput,
): Promise<Question> {
	const result = await db
		.prepare(
			`INSERT INTO questions (name, description, choice_a, choice_b, choice_c, choice_d, correct_choice)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
       RETURNING ${questionColumns}`,
		)
		.bind(
			input.name,
			input.description,
			input.choiceA,
			input.choiceB,
			input.choiceC,
			input.choiceD,
			input.correctChoice,
		)
		.all<QuestionRow>();

	const row = result.results[0];
	if (!row) {
		throw new Error("Unable to save question");
	}
	return toQuestion(row);
}

export async function updateQuestion(
	db: D1Database,
	id: string,
	input: QuestionInput,
): Promise<Question | null> {
	const result = await db
		.prepare(
			`UPDATE questions
       SET name = ?1,
           description = ?2,
           choice_a = ?3,
           choice_b = ?4,
           choice_c = ?5,
           choice_d = ?6,
           correct_choice = ?7,
           updated_at = datetime('now')
       WHERE id = ?8
       RETURNING ${questionColumns}`,
		)
		.bind(
			input.name,
			input.description,
			input.choiceA,
			input.choiceB,
			input.choiceC,
			input.choiceD,
			input.correctChoice,
			id,
		)
		.all<QuestionRow>();

	const row = result.results[0];
	return row ? toQuestion(row) : null;
}

export async function deleteQuestion(
	db: D1Database,
	id: string,
): Promise<{ deleted: boolean }> {
	const result = await db
		.prepare(`DELETE FROM questions WHERE id = ?1`)
		.bind(id)
		.run();

	return { deleted: (result.meta.changes ?? 0) > 0 };
}
