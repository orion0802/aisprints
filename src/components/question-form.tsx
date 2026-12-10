"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
} from "@/components/ui/card";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
	fieldErrors,
	questionSchema,
	type Question,
} from "@/lib/validation/questions";

const letters = ["A", "B", "C", "D"] as const;

type ChoiceKey = "choiceA" | "choiceB" | "choiceC" | "choiceD";

const choiceKeys: Record<(typeof letters)[number], ChoiceKey> = {
	A: "choiceA",
	B: "choiceB",
	C: "choiceC",
	D: "choiceD",
};

export function QuestionForm({ question }: { question: Question | null }) {
	const router = useRouter();
	const editing = question !== null;
	const [name, setName] = useState(question?.name ?? "");
	const [description, setDescription] = useState(question?.description ?? "");
	const [choices, setChoices] = useState({
		choiceA: question?.choiceA ?? "",
		choiceB: question?.choiceB ?? "",
		choiceC: question?.choiceC ?? "",
		choiceD: question?.choiceD ?? "",
	});
	const [correctChoice, setCorrectChoice] = useState(question?.correctChoice ?? "");
	const [messages, setMessages] = useState<Record<string, string>>({});
	const [formError, setFormError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);

	function setChoice(key: ChoiceKey, value: string) {
		setChoices((current) => ({ ...current, [key]: value }));
	}

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setFormError(null);
		setMessages({});

		const parsed = questionSchema.safeParse({
			name,
			description,
			...choices,
			correctChoice,
		});
		if (!parsed.success) {
			setMessages(fieldErrors(parsed.error));
			return;
		}

		setSaving(true);
		const response = await fetch(
			editing ? `/api/questions/${question.id}` : "/api/questions",
			{
				method: editing ? "PUT" : "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(parsed.data),
			},
		);
		setSaving(false);

		if (response.status === 201 || response.status === 200) {
			router.push("/questions");
			return;
		}

		const payload = (await response.json().catch(() => null)) as {
			error?: string;
			fields?: Record<string, string>;
		} | null;

		if (response.status === 400 && payload?.fields) {
			setMessages(payload.fields);
			return;
		}
		if (response.status === 404) {
			setFormError("This question is no longer available.");
			return;
		}
		setFormError("Something went wrong. Please try again.");
	}

	return (
		<Card>
			<CardHeader>
				<h1 className="font-heading text-base leading-snug font-medium">
					{editing ? "Edit question" : "New question"}
				</h1>
				<CardDescription>
					{editing
						? "Update this question, then save it back to the bank."
						: "Add a multiple-choice question to the shared bank."}
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form onSubmit={onSubmit}>
					<FieldGroup>
						<Field data-invalid={messages.name ? true : undefined}>
							<FieldLabel htmlFor="question-name">Name</FieldLabel>
							<Input
								id="question-name"
								name="name"
								value={name}
								onChange={(event) => setName(event.target.value)}
							/>
							<FieldError>{messages.name}</FieldError>
						</Field>
						<Field data-invalid={messages.description ? true : undefined}>
							<FieldLabel htmlFor="question-description">Description</FieldLabel>
							<Textarea
								id="question-description"
								name="description"
								value={description}
								onChange={(event) => setDescription(event.target.value)}
							/>
							<FieldDescription>Optional. Shown next to the name in the list.</FieldDescription>
							<FieldError>{messages.description}</FieldError>
						</Field>
						{letters.map((letter) => {
							const key = choiceKeys[letter];
							return (
								<Field key={letter} data-invalid={messages[key] ? true : undefined}>
									<FieldLabel htmlFor={`choice-${letter}`}>Choice {letter}</FieldLabel>
									<Input
										id={`choice-${letter}`}
										name={key}
										value={choices[key]}
										onChange={(event) => setChoice(key, event.target.value)}
									/>
									<FieldError>{messages[key]}</FieldError>
								</Field>
							);
						})}
						<FieldSet>
							<FieldLegend variant="label">Correct answer</FieldLegend>
							<FieldGroup className="gap-3">
								{letters.map((letter) => (
									<Field key={letter} orientation="horizontal">
										<input
											id={`correct-${letter}`}
											type="radio"
											name="correctChoice"
											value={letter}
											checked={correctChoice === letter}
											onChange={() => setCorrectChoice(letter)}
											className="size-4 accent-primary"
										/>
										<FieldLabel htmlFor={`correct-${letter}`}>{letter}</FieldLabel>
									</Field>
								))}
							</FieldGroup>
							<FieldError>{messages.correctChoice}</FieldError>
						</FieldSet>
						<Field>
							<div className="flex justify-end gap-2">
								<Button
									type="button"
									variant="outline"
									onClick={() => router.push("/questions")}
									disabled={saving}
								>
									Cancel
								</Button>
								<Button type="submit" disabled={saving}>
									Save
								</Button>
							</div>
							{formError ? <FieldError>{formError}</FieldError> : null}
						</Field>
					</FieldGroup>
				</form>
			</CardContent>
		</Card>
	);
}
