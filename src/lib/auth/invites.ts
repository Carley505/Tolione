import type { PortalRole } from "@/lib/auth/session-rules";
import { sendPortalInviteEmail } from "@/lib/email/resend";
import { getSiteUrl } from "@/lib/site-config";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export class InviteConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InviteConflictError";
  }
}

export interface ProvisionPortalInviteInput {
  email: string;
  fullName: string;
  role: Extract<PortalRole, "client" | "contractor" | "staff">;
  timezone: string;
  organisationName?: string;
  origin?: string;
}

export interface ProvisionPortalInviteResult {
  userId: string;
  inviteUrl: string;
  emailSent: boolean;
  emailReason?: string;
  isExistingAccount: boolean;
}

export async function provisionPortalUserInvite(
  input: ProvisionPortalInviteInput
): Promise<ProvisionPortalInviteResult> {
  const serviceClient = getSupabaseServiceClient();
  const normalizedEmail = input.email.trim().toLowerCase();
  const baseUrl = (input.origin?.trim() || getSiteUrl()).replace(/\/+$/, "");

  const { data: existingProfile } = await serviceClient
    .from("profiles")
    .select("id, role, is_active, offboarded_at, deleted_at")
    .ilike("email", normalizedEmail)
    .maybeSingle();

  if (existingProfile && existingProfile.role !== input.role) {
    throw new InviteConflictError(
      `This email is already registered with the '${existingProfile.role}' role.`
    );
  }

  let userId = existingProfile?.id ?? null;
  let linkType: "invite" | "recovery" = existingProfile ? "recovery" : "invite";
  let hashedToken: string | null = null;
  let isExistingAccount = Boolean(existingProfile);

  if (linkType === "invite") {
    const { data, error } = await serviceClient.auth.admin.generateLink({
      type: "invite",
      email: normalizedEmail,
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("already") || msg.includes("registered")) {
        linkType = "recovery";
        isExistingAccount = true;
      } else {
        throw new Error(`Failed generating Supabase invite link: ${error.message}`);
      }
    } else if (data?.user?.id && data.properties?.hashed_token) {
      userId = data.user.id;
      hashedToken = data.properties.hashed_token;
    }
  }

  if (linkType === "recovery") {
    if (userId) {
      await serviceClient.auth.admin.updateUserById(userId, {
        ban_duration: "none",
      });
    }
    const { data, error } = await serviceClient.auth.admin.generateLink({
      type: "recovery",
      email: normalizedEmail,
    });
    if (error || !data?.user?.id || !data.properties?.hashed_token) {
      throw new Error(
        `Failed generating activation link for existing user: ${error?.message ?? "missing token"}`
      );
    }
    userId = data.user.id;
    hashedToken = data.properties.hashed_token;
    // Unban if the auth account existed previously and was offboarded
    await serviceClient.auth.admin.updateUserById(userId, {
      ban_duration: "none",
    });
  }

  if (!userId || !hashedToken) {
    throw new Error("Could not provision portal user invite link.");
  }

  const { error: upsertError } = await serviceClient.from("profiles").upsert(
    {
      id: userId,
      email: normalizedEmail,
      full_name: input.fullName.trim(),
      role: input.role,
      timezone: input.timezone.trim() || "UTC",
      is_active: true,
      offboarded_at: null,
      deleted_at: null,
    },
    { onConflict: "id" }
  );

  if (upsertError) {
    throw new Error(`Failed saving portal profile: ${upsertError.message}`);
  }

  const otpType = linkType;
  const inviteUrl = `${baseUrl}/auth/confirm?token_hash=${encodeURIComponent(
    hashedToken
  )}&type=${otpType}&next=${encodeURIComponent("/portal/set-password")}`;

  const emailResult = await sendPortalInviteEmail({
    recipientEmail: normalizedEmail,
    recipientName: input.fullName.trim(),
    roleLabel: input.role === "client" ? "client portal" : "contractor workspace",
    organisationName: input.organisationName,
    inviteUrl,
  });

  return {
    userId,
    inviteUrl,
    emailSent: emailResult.sent,
    emailReason: emailResult.reason,
    isExistingAccount,
  };
}
