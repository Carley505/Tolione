import type { Metadata } from "next";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import * as React from "react";
import { Suspense } from "react";
import { MotifBackdrop } from "@/components/brand/motif";
import { LoginForm } from "@/components/portal/login-form";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getPortalSessionContext } from "@/lib/auth/portal";
import { sanitizePortalRedirectPath } from "@/lib/auth/session-rules";

export const metadata: Metadata = {
  title: "Sign In",
  robots: { index: false, follow: false },
};

interface LoginPageProps {
  searchParams: Promise<{ reason?: string; next?: string }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  await io();
  const [{ reason, next }, context] = await Promise.all([
    searchParams,
    getPortalSessionContext(),
  ]);

  if (context.status === "authenticated") {
    if (!context.mfaSatisfied) {
      redirect("/portal/mfa");
    }
    redirect(sanitizePortalRedirectPath(next, "/portal"));
  }

  return (
    <LoginForm
      initialReason={context.status === "offboarded" ? "account_inactive" : reason}
      nextPath={next}
    />
  );
}

function LoginSkeleton() {
  return (
    <Card className="w-full max-w-md border-border-soft bg-white">
      <CardHeader>
        <p className="font-heading text-2xl font-bold text-navy">
          Loading sign-in...
        </p>
      </CardHeader>
      <CardContent>
        <div className="space-y-3" aria-busy="true">
          <div className="h-11 rounded-lg bg-mist" />
          <div className="h-11 rounded-lg bg-mist" />
          <div className="h-12 rounded-lg bg-mist" />
        </div>
      </CardContent>
    </Card>
  );
}

export default function PortalLoginPage({ searchParams }: LoginPageProps) {
  return (
    <section className="relative flex min-h-[calc(100vh-8.5rem)] items-center justify-center overflow-hidden px-4 py-12 sm:px-6 lg:px-8">
      <MotifBackdrop
        tone="light"
        className="absolute -right-24 -top-24 h-80 w-80 opacity-80"
      />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center">
        <Suspense fallback={<LoginSkeleton />}>
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}
