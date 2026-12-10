"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EllipsisVertical } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type { McqSummary } from "@/lib/validation/mcqs";

export function QuestionList({ questions }: { questions: McqSummary[] }) {
	const router = useRouter();
	const [pendingDelete, setPendingDelete] = useState<McqSummary | null>(null);
	const [deleteError, setDeleteError] = useState<string | null>(null);
	const [deleting, setDeleting] = useState(false);

	async function logOut() {
		const response = await fetch("/api/auth/logout", { method: "POST" });
		if (response.ok) {
			router.push("/login");
		}
	}

	async function confirmDelete() {
		if (!pendingDelete) {
			return;
		}
		setDeleting(true);
		setDeleteError(null);
		const response = await fetch(`/api/mcqs/${pendingDelete.id}`, {
			method: "DELETE",
		});
		setDeleting(false);
		if (!response.ok) {
			setDeleteError("Something went wrong. Please try again.");
			return;
		}
		setPendingDelete(null);
		router.refresh();
	}

	return (
		<div className="mx-auto flex min-h-svh w-full max-w-5xl flex-col gap-6 p-6 md:p-10">
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div className="flex flex-col gap-1">
					<h1 className="text-xl font-semibold">Questions</h1>
					<p className="text-sm text-muted-foreground">
						Shared multiple-choice question bank.
					</p>
				</div>
				<div className="flex gap-2">
					<Link href="/questions/new" className={buttonVariants()}>
						Create question
					</Link>
					<Button type="button" variant="outline" onClick={logOut}>
						Log out
					</Button>
				</div>
			</div>

			<div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Name</TableHead>
							<TableHead>Description</TableHead>
							<TableHead className="w-16 text-right">Actions</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{questions.length === 0 ? (
							<TableRow>
								<TableCell colSpan={3} className="text-muted-foreground whitespace-normal">
									No questions yet.
								</TableCell>
							</TableRow>
						) : (
							questions.map((question) => (
								<TableRow key={question.id}>
									<TableCell className="max-w-xs font-medium whitespace-normal">
										{question.name}
									</TableCell>
									<TableCell className="max-w-md text-muted-foreground whitespace-normal">
										{question.description || "—"}
									</TableCell>
									<TableCell className="text-right">
										<DropdownMenu>
											<DropdownMenuTrigger
												render={
													<Button
														variant="ghost"
														size="icon"
														aria-label={`Actions for ${question.name}`}
													/>
												}
											>
												<EllipsisVertical />
											</DropdownMenuTrigger>
											<DropdownMenuContent align="end">
												<DropdownMenuItem
													render={<Link href={`/questions/${question.id}/edit`} />}
												>
													Edit
												</DropdownMenuItem>
												<DropdownMenuItem
													render={<Link href={`/questions/${question.id}`} />}
												>
													Preview
												</DropdownMenuItem>
												<DropdownMenuItem
													render={<Link href={`/questions/${question.id}/try`} />}
												>
													Try
												</DropdownMenuItem>
												<DropdownMenuSeparator />
												<DropdownMenuItem
													variant="destructive"
													onClick={() => {
														setDeleteError(null);
														setPendingDelete(question);
													}}
												>
													Delete
												</DropdownMenuItem>
											</DropdownMenuContent>
										</DropdownMenu>
									</TableCell>
								</TableRow>
							))
						)}
					</TableBody>
				</Table>
			</div>

			<Dialog
				open={pendingDelete !== null}
				onOpenChange={(open) => {
					if (!open && !deleting) {
						setPendingDelete(null);
						setDeleteError(null);
					}
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Delete question</DialogTitle>
						<DialogDescription>
							This removes {pendingDelete ? `"${pendingDelete.name}"` : "this question"} from
							the shared bank.
						</DialogDescription>
					</DialogHeader>
					{deleteError ? (
						<p className="text-sm text-destructive" role="alert">
							{deleteError}
						</p>
					) : null}
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => setPendingDelete(null)}
							disabled={deleting}
						>
							Cancel
						</Button>
						<Button
							type="button"
							variant="destructive"
							onClick={confirmDelete}
							disabled={deleting}
						>
							Delete
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
