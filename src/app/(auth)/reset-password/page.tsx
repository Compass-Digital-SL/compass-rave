import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/password-reset-forms";
import { isResetTokenValid } from "@/lib/auth/password-reset";
import { requestNow } from "@/lib/storefront/queries";

// The address holds the reset token: never pass it on to another site.
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default function Page({ searchParams }: PageProps<"/reset-password">) {
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="mb-8 font-heading text-3xl font-bold tracking-tight">Choose a new password</h1>
      <Suspense>
        <Reset searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Reset({ searchParams }: Pick<PageProps<"/reset-password">, "searchParams">) {
  const { token } = await searchParams;
  if (typeof token === "string" && (await isResetTokenValid(token, await requestNow()))) return <ResetPasswordForm token={token} />;
  return (
    <div className="space-y-4">
      <p>This link has expired or was already used.</p>
      <Link href="/forgot-password" className="text-neon-cyan hover:underline">
        Get a new link
      </Link>
    </div>
  );
}
