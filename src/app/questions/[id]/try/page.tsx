import { notFound } from "next/navigation";
import { getCloudflareContext } from "@opennextjs/cloudflare";

import { QuestionAttempt } from "@/components/question-attempt";
import { buttonVariants } from "@/components/ui/button";
import { getMcq } from "@/lib/services/mcqs";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function TryQuestionPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	const { env } = getCloudflareContext();
	const question = await getMcq(env.DB, id);
	if (!question) {
		notFound();
	}

	return (
		<div className="mx-auto flex min-h-svh w-full max-w-lg flex-col gap-6 p-6 md:p-10">
			<div>
				<Link href="/questions" className={buttonVariants({ variant: "outline" })}>
					Back
				</Link>
			</div>
			<div className="w-full">
				<QuestionAttempt
					question={{
						id: question.id,
						name: question.name,
						description: question.description,
						choices: question.choices.map((choice) => ({
							id: choice.id,
							text: choice.text,
						})),
					}}
				/>
			</div>
		</div>
	);
}
