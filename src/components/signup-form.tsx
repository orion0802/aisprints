"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { sha256Hex } from "@/lib/password";
import { fieldErrors, registerSchema } from "@/lib/validation/auth";

export function SignupForm({ ...props }: React.ComponentProps<typeof Card>) {
	const router = useRouter();
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [username, setUsername] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [formError, setFormError] = useState<string | null>(null);
	const [messages, setMessages] = useState<Record<string, string>>({});

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setFormError(null);
		setMessages({});

		if (password !== confirmPassword) {
			setMessages({ confirmPassword: "Passwords do not match." });
			return;
		}
		if (password.length < 8 || password.length > 128) {
			setMessages({ password: "Password must be 8 to 128 characters." });
			return;
		}

		const passwordHash = await sha256Hex(password);
		const parsed = registerSchema.safeParse({
			firstName,
			lastName,
			username,
			email,
			passwordHash,
		});
		if (!parsed.success) {
			setMessages(fieldErrors(parsed.error));
			return;
		}

		const response = await fetch("/api/auth/register", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(parsed.data),
		});
		const payload = (await response.json().catch(() => null)) as {
			error?: string;
			fields?: Record<string, string>;
		} | null;

		if (response.status === 201) {
			router.push("/questions");
			return;
		}
		if (response.status === 409) {
			setFormError(payload?.error ?? "Unable to create account");
			return;
		}
		if (response.status === 400 && payload?.fields) {
			setMessages(payload.fields);
			return;
		}
		setFormError("Something went wrong. Please try again.");
	}

	return (
		<Card {...props}>
			<CardHeader>
				<CardTitle>Create an account</CardTitle>
				<CardDescription>Enter your information below to create your account</CardDescription>
			</CardHeader>
			<CardContent>
				<form onSubmit={onSubmit}>
					<FieldGroup>
						<Field data-invalid={messages.firstName ? true : undefined}>
							<FieldLabel htmlFor="first-name">First name</FieldLabel>
							<Input
								id="first-name"
								name="firstName"
								autoComplete="given-name"
								value={firstName}
								onChange={(event) => setFirstName(event.target.value)}
								required
							/>
							<FieldError>{messages.firstName}</FieldError>
						</Field>
						<Field data-invalid={messages.lastName ? true : undefined}>
							<FieldLabel htmlFor="last-name">Last name</FieldLabel>
							<Input
								id="last-name"
								name="lastName"
								autoComplete="family-name"
								value={lastName}
								onChange={(event) => setLastName(event.target.value)}
								required
							/>
							<FieldError>{messages.lastName}</FieldError>
						</Field>
						<Field data-invalid={messages.username ? true : undefined}>
							<FieldLabel htmlFor="username">Username</FieldLabel>
							<Input
								id="username"
								name="username"
								autoComplete="username"
								value={username}
								onChange={(event) => setUsername(event.target.value)}
								required
							/>
							<FieldError>{messages.username}</FieldError>
						</Field>
						<Field data-invalid={messages.email ? true : undefined}>
							<FieldLabel htmlFor="email">Email</FieldLabel>
							<Input
								id="email"
								name="email"
								type="email"
								autoComplete="email"
								placeholder="m@example.com"
								value={email}
								onChange={(event) => setEmail(event.target.value)}
								required
							/>
							<FieldDescription>
								We&apos;ll use this to contact you. We will not share your email with anyone else.
							</FieldDescription>
							<FieldError>{messages.email}</FieldError>
						</Field>
						<Field data-invalid={messages.password ? true : undefined}>
							<FieldLabel htmlFor="password">Password</FieldLabel>
							<Input
								id="password"
								name="password"
								type="password"
								autoComplete="new-password"
								value={password}
								onChange={(event) => setPassword(event.target.value)}
								required
							/>
							<FieldDescription>Must be at least 8 characters long.</FieldDescription>
							<FieldError>{messages.password}</FieldError>
						</Field>
						<Field data-invalid={messages.confirmPassword ? true : undefined}>
							<FieldLabel htmlFor="confirm-password">Confirm Password</FieldLabel>
							<Input
								id="confirm-password"
								name="confirmPassword"
								type="password"
								autoComplete="new-password"
								value={confirmPassword}
								onChange={(event) => setConfirmPassword(event.target.value)}
								required
							/>
							<FieldDescription>Please confirm your password.</FieldDescription>
							<FieldError>{messages.confirmPassword}</FieldError>
						</Field>
						<Field>
							<Button type="submit">Create Account</Button>
							{formError ? <FieldError>{formError}</FieldError> : null}
							<FieldDescription className="text-center">
								Already have an account? <a href="/login">Sign in</a>
							</FieldDescription>
						</Field>
					</FieldGroup>
				</form>
			</CardContent>
		</Card>
	);
}
