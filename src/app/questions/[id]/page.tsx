import Link from "next/link";
import { notFound } from "next/navigation";
import { getCloudflareContext } from "@opennextjs/cloudflare";

import { QuestionPreview } from "@/components/question-preview";
import { buttonVariants } from "@/components/ui/button";
import { getQuestion } from "@/lib/services/questions";

export const dynamic = "force-dynamic";

export default async function PreviewQuestionPage({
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
		<div className="mx-auto flex min-h-svh w-full max-w-lg flex-col gap-6 p-6 md:p-10">
			<div>
				<Link href="/questions" className={buttonVariants({ variant: "outline" })}>
					Back
				</Link>
			</div>
			<QuestionPreview question={question} />
		</div>
	);
}
