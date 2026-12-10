import { getCloudflareContext } from "@opennextjs/cloudflare";

import { createQuestion } from "@/lib/services/questions";
import { fieldErrors, questionSchema } from "@/lib/validation/questions";

async function readJson(request: Request): Promise<unknown | Response> {
	try {
		return await request.json();
	} catch {
		return Response.json(
			{ error: "Validation failed", fields: { body: "Expected JSON" } },
			{ status: 400 },
		);
	}
}

export async function POST(request: Request) {
	const payload = await readJson(request);
	if (payload instanceof Response) {
		return payload;
	}

	const parsed = questionSchema.safeParse(payload);
	if (!parsed.success) {
		return Response.json(
			{ error: "Validation failed", fields: fieldErrors(parsed.error) },
			{ status: 400 },
		);
	}

	try {
		const { env } = getCloudflareContext();
		const question = await createQuestion(env.DB, parsed.data);
		return Response.json({ question }, { status: 201 });
	} catch {
		return Response.json({ error: "Unable to save question" }, { status: 500 });
	}
}
