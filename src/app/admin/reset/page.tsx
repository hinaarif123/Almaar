"use client";

import { useActionState } from "react";
import { updatePassword } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";

export default function ResetPage() {
  const [state, action, pending] = useActionState(updatePassword, { ok: true, message: "" });
  return (
    <div className="glass mx-auto my-16 max-w-md rounded-[2rem] px-6 py-10">
      <h1 className="font-display text-5xl">Choose a new password</h1>
      <form action={action} className="mt-8 space-y-4">
        <div><Label htmlFor="password">New password</Label><Input id="password" name="password" type="password" minLength={12} required /></div>
        {state && !state.ok ? <p className="text-sm text-wine">{state.message}</p> : null}
        <Button type="submit" disabled={pending}>Update password</Button>
      </form>
    </div>
  );
}
