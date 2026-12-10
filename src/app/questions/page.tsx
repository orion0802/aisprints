import { getCloudflareContext } from "@opennextjs/cloudflare";

import { QuestionList } from "@/components/question-list";
import { listQuestions } from "@/lib/services/questions";

export const dynamic = "force-dynamic";

export default async function QuestionsPage() {
	const { env } = getCloudflareContext();
	const questions = await listQuestions(env.DB);
	return <QuestionList questions={questions} />;
}
