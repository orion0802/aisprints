import { getCloudflareContext } from "@opennextjs/cloudflare";

import { UserConflictError, createUser } from "@/lib/services/users";
import { fieldErrors, registerSchema } from "@/lib/validation/auth";

type ResponseUser = {
	id: string;
	firstName: string;
	lastName: string;
	username: string;
	email: string;
};

function responseUser(user: ResponseUser): ResponseUser {
	return {
		id: user.id,
		firstName: user.firstName,
		lastName: user.lastName,
		username: user.username,
		email: user.email,
	};
}

export async function POST(request: Request) {
	let payload: unknown;
	try {
		payload = await request.json();
	} catch {
		return Response.json(
			{ error: "Validation failed", fields: { body: "Expected JSON" } },
			{ status: 400 },
		);
	}

	const parsed = registerSchema.safeParse(payload);
	if (!parsed.success) {
		return Response.json(
			{ error: "Validation failed", fields: fieldErrors(parsed.error) },
			{ status: 400 },
		);
	}

	try {
		const { env } = getCloudflareContext();
		const user = await createUser(env.DB, parsed.data);
		return Response.json({ user: responseUser(user) }, { status: 201 });
	} catch (error) {
		if (error instanceof UserConflictError) {
			const message =
				error.field === "username"
					? "Username already taken"
					: "Email already taken";
			return Response.json({ error: message }, { status: 409 });
		}
		return Response.json({ error: "Unable to create account" }, { status: 500 });
	}
}
