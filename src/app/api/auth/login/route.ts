import { getCloudflareContext } from "@opennextjs/cloudflare";

import { hashesEqual } from "@/lib/password";
import { getUserByUsername } from "@/lib/services/users";
import { fieldErrors, loginSchema } from "@/lib/validation/auth";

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

	const parsed = loginSchema.safeParse(payload);
	if (!parsed.success) {
		return Response.json(
			{ error: "Validation failed", fields: fieldErrors(parsed.error) },
			{ status: 400 },
		);
	}

	try {
		const { env } = getCloudflareContext();
		const stored = await getUserByUsername(env.DB, parsed.data.username);
		const hashMatches =
			stored !== null && hashesEqual(parsed.data.passwordHash, stored.password_hash);
		if (!stored || !hashMatches) {
			return Response.json(
				{ error: "Invalid username or password" },
				{ status: 401 },
			);
		}

		return Response.json(
			{
				user: {
					id: stored.id,
					firstName: stored.first_name,
					lastName: stored.last_name,
					username: stored.username,
					email: stored.email,
				},
			},
			{ status: 200 },
		);
	} catch {
		return Response.json({ error: "Unable to log in" }, { status: 500 });
	}
}
