"use client";

import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";

export default function QuestionsPage() {
	const router = useRouter();

	async function logOut() {
		const response = await fetch("/api/auth/logout", { method: "POST" });
		if (response.ok) {
			router.push("/login");
		}
	}

	return (
		<div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
			<div className="flex w-full max-w-sm flex-col gap-6">
				<div className="flex justify-end">
					<Button type="button" variant="outline" onClick={logOut}>
						Log out
					</Button>
				</div>
				<div className="flex flex-col gap-2">
					<h1 className="text-xl font-semibold">Quiz Maker</h1>
					<p>The multiple-choice question bank will be built in the next sprint.</p>
				</div>
			</div>
		</div>
	);
}
