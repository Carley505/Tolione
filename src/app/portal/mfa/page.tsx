import type { Metadata } from "next";
import { redirect } from "next/navigation";
import * as React from "react";
import { Suspense } from "react";
import { MfaChallenge } from "@/components/portal/mfa-challenge";
import { Card, CardHeader } from "@/components/ui/card";
import { getPortalSessionContext } from "@/lib/auth/portal";

export const metadata: Metadata = {
  title: "Two-Factor Authentication",
  robots: { index: false, follow: false },
};

async function MfaContent() {
  const context = await getPortalSessionContext();

  if (context.status === "unauthenticated") {
    redirect("/portal/login");
  }

  if (context.status === "offboarded") {
    redirect("/portal/login?reason=account_inactive");
  }

  if (context.aal === "aal2" || !context.requiresMfa) {
    redirect("/portal");
  }

  const { data: factorsData } = await context.supabase.auth.mfa.listFactors();
  const verifiedTotp = factorsData?.totp.find(
    (factor) => factor.status === "verified"
  );

  return (
    <MfaChallenge
      userEmail={context.user.email}
      role={context.profile.role}
      existingFactorId={verifiedTotp?.id ?? null}
    />
  );
}

export default function PortalMfaPage() {
  return (
    <section className="flex min-h-[calc(100vh-8.5rem)] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <Suspense
        fallback={
          <Card className="w-full max-w-lg border-border-soft bg-white">
            <CardHeader>
              <p className="font-heading text-2xl font-bold text-navy">
                Checking two-factor verification...
              </p>
            </CardHeader>
          </Card>
        }
      >
        <MfaContent />
      </Suspense>
    </section>
  );
}
