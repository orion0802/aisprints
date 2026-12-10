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
import { fieldErrors, mcqSchema, type Mcq } from "@/lib/validation/mcqs";

type DraftChoice = {
	key: string;
	id?: string;
	text: string;
	isCorrect: boolean;
};

function startingChoices(question: Mcq | null): DraftChoice[] {
	if (!question) {
		return [
			{ key: "choice-1", text: "", isCorrect: false },
			{ key: "choice-2", text: "", isCorrect: false },
		];
	}
	return question.choices.map((choice) => ({
		key: choice.id,
		id: choice.id,
		text: choice.text,
		isCorrect: choice.isCorrect,
	}));
}

export function QuestionForm({ question }: { question: Mcq | null }) {
	const router = useRouter();
	const editing = question !== null;
	const [name, setName] = useState(question?.name ?? "");
	const [description, setDescription] = useState(question?.description ?? "");
	const [choices, setChoices] = useState<DraftChoice[]>(() => startingChoices(question));
	const [messages, setMessages] = useState<Record<string, string>>({});
	const [formError, setFormError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);

	function updateChoice(key: string, text: string) {
		setChoices((current) =>
			current.map((choice) => (choice.key === key ? { ...choice, text } : choice)),
		);
	}

	function markCorrect(key: string) {
		setChoices((current) =>
			current.map((choice) => ({ ...choice, isCorrect: choice.key === key })),
		);
	}

	function addChoice() {
		setChoices((current) =>
			current.length >= 6
				? current
				: [...current, { key: crypto.randomUUID(), text: "", isCorrect: false }],
		);
	}

	function removeChoice(key: string) {
		setChoices((current) => (current.length <= 2 ? current : current.filter((choice) => choice.key !== key)));
	}

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setFormError(null);
		setMessages({});

		const parsed = mcqSchema.safeParse({
			name,
			description,
			choices: choices.map((choice) => ({
				id: choice.id,
				text: choice.text,
				isCorrect: choice.isCorrect,
			})),
		});
		if (!parsed.success) {
			setMessages(fieldErrors(parsed.error));
			return;
		}

		setSaving(true);
		const response = await fetch(editing ? `/api/mcqs/${question.id}` : "/api/mcqs", {
			method: editing ? "PUT" : "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(parsed.data),
		});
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
						{choices.map((choice, index) => (
							<Field key={choice.key} data-invalid={messages[`choices.${index}.text`] ? true : undefined}>
								<FieldLabel htmlFor={`choice-${choice.key}`}>Choice {index + 1}</FieldLabel>
								<div className="flex gap-2">
									<Input
										id={`choice-${choice.key}`}
										value={choice.text}
										onChange={(event) => updateChoice(choice.key, event.target.value)}
									/>
									{choices.length > 2 ? (
										<Button type="button" variant="outline" onClick={() => removeChoice(choice.key)}>
											Remove
										</Button>
									) : null}
								</div>
								<FieldError>{messages[`choices.${index}.text`]}</FieldError>
							</Field>
						))}
						<Field>
							<Button type="button" variant="outline" onClick={addChoice} disabled={choices.length >= 6}>
								Add choice
							</Button>
							<FieldDescription>Start with two choices. You can add up to six.</FieldDescription>
							<FieldError>{messages.choices}</FieldError>
						</Field>
						<FieldSet>
							<FieldLegend variant="label">Correct answer</FieldLegend>
							<FieldGroup className="gap-3">
								{choices.map((choice, index) => (
									<Field key={choice.key} orientation="horizontal">
										<input
											id={`correct-${choice.key}`}
											type="radio"
											name="correctChoice"
											value={choice.key}
											checked={choice.isCorrect}
											onChange={() => markCorrect(choice.key)}
											className="size-4 accent-primary"
										/>
										<FieldLabel htmlFor={`correct-${choice.key}`}>Choice {index + 1}</FieldLabel>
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
