"use client";

import { useActionState } from "react";
import { saveCategory } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

export function CategoryForm() {
  const [state, action, pending] = useActionState(saveCategory, { ok: true, message: "" });
  return (
    <form action={action} className="glass mt-6 grid gap-3 rounded-[1.35rem] p-4 md:grid-cols-4">
      <Input name="name" placeholder="New category" required aria-label="Category name" />
      <Input name="slug" placeholder="category-slug" aria-label="Category slug" />
      <Input name="description" placeholder="Description" aria-label="Category description" />
      <Button type="submit" variant="outline" disabled={pending}>{pending ? "Adding…" : "Add category"}</Button>
      <p className="text-xs text-charcoal/60 md:col-span-4">
        The slug is the shop URL. Leave it blank to create one from the name. Use lowercase letters, numbers, and hyphens.
      </p>
      {state.message ? (
        <p className={`text-sm md:col-span-4 ${state.ok ? "text-burgundy" : "text-wine"}`}>{state.message}</p>
      ) : null}
    </form>
  );
}
