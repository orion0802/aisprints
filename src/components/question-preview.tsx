import { Badge } from "@/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
} from "@/components/ui/card";
import type { Question } from "@/lib/validation/questions";

const choices = [
	{ letter: "A", key: "choiceA" },
	{ letter: "B", key: "choiceB" },
	{ letter: "C", key: "choiceC" },
	{ letter: "D", key: "choiceD" },
] as const;

export function QuestionPreview({ question }: { question: Question }) {
	return (
		<Card>
			<CardHeader>
				<h1 className="font-heading text-base leading-snug font-medium">{question.name}</h1>
				{question.description ? (
					<CardDescription>{question.description}</CardDescription>
				) : null}
			</CardHeader>
			<CardContent>
				<ul className="flex flex-col gap-3">
					{choices.map(({ letter, key }) => {
						const correct = question.correctChoice === letter;
						return (
							<li key={letter} className="flex items-start justify-between gap-3">
								<span>
									<span className="font-medium">{letter}. </span>
									{question[key]}
								</span>
								{correct ? <Badge>Correct</Badge> : null}
							</li>
						);
					})}
				</ul>
			</CardContent>
		</Card>
	);
}
