import { QuestionForm } from "@/components/question-form";

export default function NewQuestionPage() {
	return (
		<div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
			<div className="w-full max-w-lg">
				<QuestionForm question={null} />
			</div>
		</div>
	);
}
