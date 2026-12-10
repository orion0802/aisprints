"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
} from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";

type AttemptChoice = {
	id: string;
	text: string;
};

export function QuestionAttempt({
	question,
}: {
	question: {
		id: string;
		name: string;
		description: string;
		choices: AttemptChoice[];
	};
}) {
	const [choiceId, setChoiceId] = useState("");
	const [result, setResult] = useState<boolean | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError(null);
		if (!choiceId) {
			setError("Choose an answer.");
			return;
		}

		setSaving(true);
		const response = await fetch(`/api/mcqs/${question.id}/attempts`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ choiceId }),
		});
		setSaving(false);

		const payload = (await response.json().catch(() => null)) as {
			attempt?: { isCorrect: boolean };
		} | null;

		if (response.status === 201 && payload?.attempt) {
			setResult(payload.attempt.isCorrect);
			return;
		}
		setError("Something went wrong. Please try again.");
	}

	return (
		<Card>
			<CardHeader>
				<h1 className="font-heading text-base leading-snug font-medium">{question.name}</h1>
				{question.description ? <CardDescription>{question.description}</CardDescription> : null}
			</CardHeader>
			<CardContent>
				<form onSubmit={onSubmit}>
					<FieldGroup>
						<FieldSet>
							<FieldLegend variant="label">Your answer</FieldLegend>
							<FieldGroup className="gap-3">
								{question.choices.map((choice, index) => (
									<Field key={choice.id} orientation="horizontal">
										<input
											id={`attempt-${choice.id}`}
											type="radio"
											name="choiceId"
											value={choice.id}
											checked={choiceId === choice.id}
											onChange={() => setChoiceId(choice.id)}
											className="size-4 accent-primary"
										/>
										<FieldLabel htmlFor={`attempt-${choice.id}`}>
											{index + 1}. {choice.text}
										</FieldLabel>
									</Field>
								))}
							</FieldGroup>
						</FieldSet>
						<Field>
							<Button type="submit" disabled={saving}>
								Submit answer
							</Button>
							{result === true ? <p>Correct.</p> : null}
							{result === false ? <p>Incorrect.</p> : null}
							{error ? <FieldError>{error}</FieldError> : null}
						</Field>
					</FieldGroup>
				</form>
			</CardContent>
		</Card>
	);
}
