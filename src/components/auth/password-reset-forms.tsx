"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset, resetPassword, type ResetRequestState, type ResetState } from "@/lib/auth/actions";

const link = "text-neon-cyan hover:underline";

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState<ResetRequestState, FormData>(requestPasswordReset, undefined);
  if (state?.sent) {
    return (
      <div className="space-y-4" role="status">
        <p>
          If <span className="font-medium break-all">{state.email}</span> has an account, we&apos;ve sent a link to choose a new password. It works for 30 minutes.
        </p>
        <p className="text-sm text-muted-foreground">Nothing there after a few minutes? Check your spam folder and the spelling of the address.</p>
        <Link href="/sign-in" className={link}>
          Back to sign in
        </Link>
      </div>
    );
  }
  return (
    <form action={formAction} className="space-y-4">
      <p className="text-sm text-muted-foreground">Enter the email you use to sign in. We&apos;ll send you a link to choose a new password.</p>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" defaultValue={state?.email} required />
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full shadow-glow-pink" disabled={pending}>
        Send link
      </Button>
      <p className="text-center text-sm">
        <Link href="/sign-in" className={link}>
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState<ResetState, FormData>(resetPassword, undefined);
  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <div className="space-y-2">
        <Label htmlFor="password">New password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} aria-describedby="password-hint" required />
        <p id="password-hint" className="text-xs text-muted-foreground">
          At least 8 characters.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm">New password again</Label>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}{" "}
          {state.expired && (
            <Link href="/forgot-password" className={link}>
              Get a new link
            </Link>
          )}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full shadow-glow-pink" disabled={pending}>
        Save new password
      </Button>
      <p className="text-sm text-muted-foreground">You&apos;ll be signed out on all your devices.</p>
    </form>
  );
}
