import { Badge } from "@/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
} from "@/components/ui/card";
import type { Mcq } from "@/lib/validation/mcqs";

export function QuestionPreview({ question }: { question: Mcq }) {
	return (
		<Card>
			<CardHeader>
				<h1 className="font-heading text-base leading-snug font-medium">{question.name}</h1>
				{question.description ? <CardDescription>{question.description}</CardDescription> : null}
			</CardHeader>
			<CardContent>
				<ul className="flex flex-col gap-3">
					{question.choices.map((choice, index) => (
						<li key={choice.id} className="flex items-start justify-between gap-3">
							<span>
								<span className="font-medium">{index + 1}. </span>
								{choice.text}
							</span>
							{choice.isCorrect ? <Badge>Correct</Badge> : null}
						</li>
					))}
				</ul>
			</CardContent>
		</Card>
	);
}
