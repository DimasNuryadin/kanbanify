import { Suspense } from "react";
import { AuthGuard } from "@/components/auth-guard";
import { KanbanifyWorkspace } from "@/components/kanbanify-workspace";

export default function HomePage() {
  return (
    <AuthGuard>
      <Suspense fallback={<div className="min-h-screen bg-zinc-950" />}>
        <KanbanifyWorkspace />
      </Suspense>
    </AuthGuard>
  );
}
