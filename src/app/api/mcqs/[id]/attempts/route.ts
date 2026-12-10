import { getCloudflareContext } from "@opennextjs/cloudflare";

import { createAttempt } from "@/lib/services/mcqs";
import { attemptSchema, fieldErrors } from "@/lib/validation/mcqs";

type RouteContext = {
	params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
	const { id } = await context.params;

	let payload: unknown;
	try {
		payload = await request.json();
	} catch {
		return Response.json(
			{ error: "Validation failed", fields: { body: "Expected JSON" } },
			{ status: 400 },
		);
	}

	const parsed = attemptSchema.safeParse(payload);
	if (!parsed.success) {
		return Response.json(
			{ error: "Validation failed", fields: fieldErrors(parsed.error) },
			{ status: 400 },
		);
	}

	try {
		const { env } = getCloudflareContext();
		const attempt = await createAttempt(env.DB, id, parsed.data.choiceId);
		if (!attempt) {
			return Response.json({ error: "Question not found" }, { status: 404 });
		}
		return Response.json({ attempt }, { status: 201 });
	} catch {
		return Response.json({ error: "Unable to record attempt" }, { status: 500 });
	}
}
