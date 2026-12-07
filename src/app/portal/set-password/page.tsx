import type { Metadata } from "next";
import Link from "next/link";
import * as React from "react";
import { Suspense } from "react";
import { SetPasswordForm } from "@/components/portal/set-password-form";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { getPortalSessionContext } from "@/lib/auth/portal";

export const metadata: Metadata = {
  title: "Set Password",
  robots: { index: false, follow: false },
};

async function SetPasswordContent() {
  const context = await getPortalSessionContext();

  if (context.status !== "authenticated") {
    return (
      <Card className="w-full max-w-md border-border-soft bg-white">
        <CardHeader>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-navy">
            Invite link required
          </h1>
          <CardDescription>
            This password setup link is missing, expired, or tied to an inactive account.
            Ask a Tolione GS administrator to send a fresh portal invite.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/portal/login"
            className={buttonVariants({ variant: "primary", className: "w-full" })}
          >
            Return to portal sign in
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <SetPasswordForm
      userEmail={context.user.email}
      requiresMfa={context.requiresMfa}
    />
  );
}

export default function PortalSetPasswordPage() {
  return (
    <section className="flex min-h-[calc(100vh-8.5rem)] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <Suspense
        fallback={
          <Card className="w-full max-w-md border-border-soft bg-white">
            <CardHeader>
              <h1 className="font-heading text-2xl font-bold tracking-tight text-navy">
                Preparing account setup...
              </h1>
            </CardHeader>
          </Card>
        }
      >
        <SetPasswordContent />
      </Suspense>
    </section>
  );
}
