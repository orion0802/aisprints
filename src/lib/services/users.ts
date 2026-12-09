export class UserConflictError extends Error {
	readonly field: "username" | "email";
	readonly value: string;

	constructor(field: "username" | "email", value: string) {
		super(
			field === "username"
				? `Username already taken: ${value}`
				: `Email already taken: ${value}`,
		);
		this.name = "UserConflictError";
		this.field = field;
		this.value = value;
	}
}

export type PublicUser = {
	id: string;
	firstName: string;
	lastName: string;
	username: string;
	email: string;
};

export type StoredUser = {
	id: string;
	first_name: string;
	last_name: string;
	username: string;
	email: string;
	password_hash: string;
	created_at: string;
	updated_at: string;
};

type AccountInput = {
	firstName: string;
	lastName: string;
	username: string;
	email: string;
	passwordHash: string;
};

type ProfileInput = {
	firstName: string;
	lastName: string;
	username: string;
	email: string;
};

type PublicUserRow = {
	id: string;
	first_name: string;
	last_name: string;
	username: string;
	email: string;
};

function toPublicUser(row: PublicUserRow): PublicUser {
	return {
		id: row.id,
		firstName: row.first_name,
		lastName: row.last_name,
		username: row.username,
		email: row.email,
	};
}

function conflictFromConstraint(
	error: unknown,
	input: { username: string; email: string },
): UserConflictError | null {
	const message = error instanceof Error ? error.message : "";
	if (message.includes("users.username")) {
		return new UserConflictError("username", input.username);
	}
	if (message.includes("users.email")) {
		return new UserConflictError("email", input.email);
	}
	return null;
}

export async function createUser(
	db: D1Database,
	input: AccountInput,
): Promise<PublicUser> {
	try {
		const result = await db
			.prepare(
				`INSERT INTO users (first_name, last_name, username, email, password_hash)
         VALUES (?1, ?2, ?3, ?4, ?5)
         RETURNING id, first_name, last_name, username, email`,
			)
			.bind(
				input.firstName,
				input.lastName,
				input.username,
				input.email,
				input.passwordHash,
			)
			.all<PublicUserRow>();
		const row = result.results[0];
		if (!row) {
			throw new Error("Unable to create account");
		}
		return toPublicUser(row);
	} catch (error) {
		const conflict = conflictFromConstraint(error, input);
		if (conflict) {
			throw conflict;
		}
		throw error;
	}
}

export async function getUserByUsername(
	db: D1Database,
	username: string,
): Promise<StoredUser | null> {
	const result = await db
		.prepare(
			`SELECT id, first_name, last_name, username, email, password_hash, created_at, updated_at
       FROM users
       WHERE username = ?1`,
		)
		.bind(username)
		.all<StoredUser>();

	return result.results[0] ?? null;
}

export async function updateUser(
	db: D1Database,
	id: string,
	input: ProfileInput,
): Promise<PublicUser> {
	const result = await db
		.prepare(
			`UPDATE users
       SET first_name = ?1,
           last_name = ?2,
           username = ?3,
           email = ?4,
           updated_at = datetime('now')
       WHERE id = ?5
       RETURNING id, first_name, last_name, username, email`,
		)
		.bind(input.firstName, input.lastName, input.username, input.email, id)
		.all<PublicUserRow>();
	const row = result.results[0];
	if (!row) {
		throw new Error("Unable to update account");
	}
	return toPublicUser(row);
}

export async function deleteUser(
	db: D1Database,
	id: string,
): Promise<{ deleted: boolean }> {
	const result = await db
		.prepare(`DELETE FROM users WHERE id = ?1`)
		.bind(id)
		.run();

	return { deleted: (result.meta.changes ?? 0) > 0 };
}
