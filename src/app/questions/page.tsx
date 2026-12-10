import { getCloudflareContext } from "@opennextjs/cloudflare";

import { QuestionList } from "@/components/question-list";
import { listMcqs } from "@/lib/services/mcqs";

export const dynamic = "force-dynamic";

export default async function QuestionsPage() {
	const { env } = getCloudflareContext();
	const questions = await listMcqs(env.DB);
	return <QuestionList questions={questions} />;
}
