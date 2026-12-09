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
import { cn } from "@/lib/utils";
import { fieldErrors, loginSchema } from "@/lib/validation/auth";

export function LoginForm({ className, ...props }: React.ComponentProps<"div">) {
	const router = useRouter();
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [formError, setFormError] = useState<string | null>(null);
	const [messages, setMessages] = useState<Record<string, string>>({});

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setFormError(null);
		setMessages({});

		if (password.length < 8 || password.length > 128) {
			setMessages({ password: "Password must be 8 to 128 characters." });
			return;
		}

		const passwordHash = await sha256Hex(password);
		const parsed = loginSchema.safeParse({ username, passwordHash });
		if (!parsed.success) {
			setMessages(fieldErrors(parsed.error));
			return;
		}

		const response = await fetch("/api/auth/login", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(parsed.data),
		});
		const payload = (await response.json().catch(() => null)) as {
			error?: string;
			fields?: Record<string, string>;
		} | null;

		if (response.status === 200) {
			router.push("/questions");
			return;
		}
		if (response.status === 400 && payload?.fields) {
			setMessages(payload.fields);
			return;
		}
		if (response.status === 401) {
			setFormError(payload?.error ?? "Invalid username or password");
			return;
		}
		setFormError("Something went wrong. Please try again.");
	}

	return (
		<div className={cn("flex flex-col gap-6", className)} {...props}>
			<Card>
				<CardHeader>
					<CardTitle>Login to your account</CardTitle>
					<CardDescription>Enter your username and password to continue.</CardDescription>
				</CardHeader>
				<CardContent>
					<form onSubmit={onSubmit}>
						<FieldGroup>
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
							<Field data-invalid={messages.password ? true : undefined}>
								<FieldLabel htmlFor="password">Password</FieldLabel>
								<Input
									id="password"
									name="password"
									type="password"
									autoComplete="current-password"
									value={password}
									onChange={(event) => setPassword(event.target.value)}
									required
								/>
								<FieldError>{messages.password}</FieldError>
							</Field>
							<Field>
								<Button type="submit">Login</Button>
								{formError ? <FieldError>{formError}</FieldError> : null}
								<FieldDescription className="text-center">
									Don&apos;t have an account? <a href="/register">Sign up</a>
								</FieldDescription>
							</Field>
						</FieldGroup>
					</form>
				</CardContent>
			</Card>
		</div>
	);
}
