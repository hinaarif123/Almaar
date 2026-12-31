"use client";

import { useActionState } from "react";
import { requestPasswordReset, signIn, signOut } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";

export function LoginForm({ next, error }: { next?: string; error?: string }) {
  const [state, action, pending] = useActionState(signIn, { ok: true, message: "" });
  const [resetState, resetAction, resetPending] = useActionState(requestPasswordReset, { ok: true, message: "" });
  return (
    <div className="glass mx-auto my-16 max-w-md rounded-[2rem] px-6 py-10 sm:px-8">
      <p className="text-xs tracking-[0.22em] uppercase">LMAR BEAUTY</p>
      <h1 className="mt-3 font-display text-5xl">Admin sign in</h1>
      <p className="mt-3 text-sm text-charcoal/70">There is no public registration. Admin access is assigned from the server.</p>
      {error === "unauthorized" ? (
        <div className="mt-4 text-sm text-wine">
          <p>This account cannot open the dashboard.</p>
          <form action={signOut}><button className="mt-2 underline" type="submit">Sign out</button></form>
        </div>
      ) : null}
      <form action={action} className="mt-8 space-y-4">
        <input type="hidden" name="next" value={next ?? "/admin"} />
        <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" required /></div>
        <div><Label htmlFor="password">Password</Label><Input id="password" name="password" type="password" required /></div>
        {state.message ? <p className="text-sm text-wine">{state.message}</p> : null}
        <Button type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</Button>
      </form>
      <form action={resetAction} className="mt-8 space-y-3 border-t border-line pt-6">
        <p className="text-sm">Forgot the password? We will email a reset link if the account exists.</p>
        <Input name="email" type="email" required placeholder="Admin email" aria-label="Admin email" />
        <Button type="submit" variant="outline" disabled={resetPending}>Send reset link</Button>
        {resetState.message ? <p className="text-sm">{resetState.message}</p> : null}
      </form>
    </div>
  );
}
