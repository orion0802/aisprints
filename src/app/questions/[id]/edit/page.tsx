import { notFound } from "next/navigation";
import { getCloudflareContext } from "@opennextjs/cloudflare";

import { QuestionForm } from "@/components/question-form";
import { getQuestion } from "@/lib/services/questions";

export const dynamic = "force-dynamic";

export default async function EditQuestionPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	const { env } = getCloudflareContext();
	const question = await getQuestion(env.DB, id);
	if (!question) {
		notFound();
	}

	return (
		<div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
			<div className="w-full max-w-lg">
				<QuestionForm question={question} />
			</div>
		</div>
	);
}
