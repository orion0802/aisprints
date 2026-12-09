import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function HomePage() {
	return (
		<div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
			<div className="flex w-full max-w-sm flex-col gap-6">
				<div className="flex flex-col gap-2">
					<h1 className="text-xl font-semibold">Quiz Maker</h1>
					<p className="text-muted-foreground">
						A shared bank of multiple-choice questions for teachers.
					</p>
				</div>
				<div className="flex gap-3">
					<a className={cn(buttonVariants())} href="/register">
						Register
					</a>
					<a className={cn(buttonVariants({ variant: "outline" }))} href="/login">
						Log in
					</a>
				</div>
			</div>
		</div>
	);
}
