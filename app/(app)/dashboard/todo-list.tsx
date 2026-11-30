"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { finishTodo } from "@/app/(app)/activity/actions";
import { Button } from "@/components/ui/button";

/** Things only the user can do. Vouch never marks these done itself. */
export function TodoList({ todos }: { todos: { id: string; title: string; link: string | null }[] }) {
  const [pending, startTransition] = useTransition();
  if (!todos.length) return null;

  const finish = (todoId: string) =>
    startTransition(async () => {
      const result = await finishTodo(todoId);
      if (!result.ok) toast.error(result.error);
    });

  return (
    <section aria-labelledby="todos">
      <h2 id="todos" className="mb-2 text-sm font-semibold">
        To do <span className="num">({todos.length})</span>
      </h2>
      <ul className="divide-y rounded-xl border bg-card">
        {todos.map((todo) => (
          <li key={todo.id} className="flex items-center gap-3 px-4 py-3 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block break-words">{todo.title}</span>
              {todo.link ? (
                <a href={todo.link} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline underline-offset-4">
                  {todo.link}
                </a>
              ) : null}
            </span>
            <Button size="sm" variant="outline" disabled={pending} aria-label={`Mark done: ${todo.title}`} onClick={() => finish(todo.id)}>
              Done
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
