import { z } from "zod";

const nameSchema = z.string().trim().min(1).max(100);

const usernameSchema = z
	.string()
	.trim()
	.regex(/^[A-Za-z0-9_]{3,50}$/);

const passwordHashSchema = z.string().regex(/^[0-9a-f]{64}$/);

function hasOneAtAndDomainDot(value: string): boolean {
	const at = value.indexOf("@");
	if (at <= 0 || at !== value.lastIndexOf("@") || at === value.length - 1) {
		return false;
	}

	return value.slice(at + 1).includes(".");
}

const emailSchema = z.string().trim().refine(hasOneAtAndDomainDot);

export const registerSchema = z.object({
	firstName: nameSchema,
	lastName: nameSchema,
	username: usernameSchema,
	email: emailSchema,
	passwordHash: passwordHashSchema,
});

export const loginSchema = z.object({
	username: usernameSchema,
	passwordHash: passwordHashSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export function fieldErrors(error: z.ZodError): Record<string, string> {
	const fields: Record<string, string> = {};
	for (const issue of error.issues) {
		const key = issue.path[0];
		if (typeof key !== "string" || fields[key]) {
			continue;
		}
		fields[key] = issue.message;
	}
	return fields;
}
