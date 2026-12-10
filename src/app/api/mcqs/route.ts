import { getCloudflareContext } from "@opennextjs/cloudflare";

import { createMcq } from "@/lib/services/mcqs";
import { fieldErrors, mcqSchema } from "@/lib/validation/mcqs";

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

	const parsed = mcqSchema.safeParse(payload);
	if (!parsed.success) {
		return Response.json(
			{ error: "Validation failed", fields: fieldErrors(parsed.error) },
			{ status: 400 },
		);
	}

	try {
		const { env } = getCloudflareContext();
		const question = await createMcq(env.DB, parsed.data);
		return Response.json({ question }, { status: 201 });
	} catch {
		return Response.json({ error: "Unable to save question" }, { status: 500 });
	}
}
