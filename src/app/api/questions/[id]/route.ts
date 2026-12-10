import { getCloudflareContext } from "@opennextjs/cloudflare";

import { deleteQuestion, updateQuestion } from "@/lib/services/questions";
import { fieldErrors, questionSchema } from "@/lib/validation/questions";

type RouteContext = {
	params: Promise<{ id: string }>;
};

export async function PUT(request: Request, context: RouteContext) {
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

	const parsed = questionSchema.safeParse(payload);
	if (!parsed.success) {
		return Response.json(
			{ error: "Validation failed", fields: fieldErrors(parsed.error) },
			{ status: 400 },
		);
	}

	try {
		const { env } = getCloudflareContext();
		const question = await updateQuestion(env.DB, id, parsed.data);
		if (!question) {
			return Response.json({ error: "Question not found" }, { status: 404 });
		}
		return Response.json({ question }, { status: 200 });
	} catch {
		return Response.json({ error: "Unable to save question" }, { status: 500 });
	}
}

export async function DELETE(_request: Request, context: RouteContext) {
	const { id } = await context.params;

	try {
		const { env } = getCloudflareContext();
		const result = await deleteQuestion(env.DB, id);
		if (!result.deleted) {
			return Response.json({ error: "Question not found" }, { status: 404 });
		}
		return Response.json({ ok: true }, { status: 200 });
	} catch {
		return Response.json({ error: "Unable to delete question" }, { status: 500 });
	}
}
