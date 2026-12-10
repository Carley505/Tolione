"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  FilePlus2,
  FileText,
  KeyRound,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatDateInTimezone } from "@/lib/formatters";
import type {
  PortalCmsPostRow,
  PortalDirectoryUserRow,
} from "@/lib/portal/phase6-settings";
import {
  POST_CATEGORIES,
  POST_KINDS,
  type PostCategory,
  type PostKind,
} from "@/lib/validations/portal-phase6";

interface SettingsHubProps {
  initialUsers: PortalDirectoryUserRow[];
  initialPosts: PortalCmsPostRow[];
  currentUserId: string;
  viewerTimezone: string;
}

type ActiveTab = "users" | "resources";

interface InviteBannerState {
  email: string;
  role: string;
  emailSent: boolean;
  inviteUrl: string;
  reason?: string;
}

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  staff: "Staff",
  contractor: "Contractor",
  client: "Client",
};

function slugifyTitle(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

export function SettingsHub({
  initialUsers,
  initialPosts,
  currentUserId,
  viewerTimezone,
}: SettingsHubProps) {
  const [activeTab, setActiveTab] = React.useState<ActiveTab>("users");
  const [users, setUsers] = React.useState<PortalDirectoryUserRow[]>(initialUsers);
  const [posts, setPosts] = React.useState<PortalCmsPostRow[]>(initialPosts);

  // User filter & invite form
  const [userSearch, setUserSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<string>("all");
  const [inviteFullName, setInviteFullName] = React.useState("");
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<"staff" | "admin">("staff");
  const [inviteTimezone, setInviteTimezone] = React.useState("UTC");
  const [inviteSubmitting, setInviteSubmitting] = React.useState(false);
  const [userBusyId, setUserBusyId] = React.useState<string | null>(null);
  const [userError, setUserError] = React.useState<string | null>(null);
  const [userNotice, setUserNotice] = React.useState<string | null>(null);
  const [inviteBanner, setInviteBanner] = React.useState<InviteBannerState | null>(null);
  const [copiedUrl, setCopiedUrl] = React.useState(false);

  // CMS editor state
  const [editingPostId, setEditingPostId] = React.useState<string | null>(null);
  const [postSlug, setPostSlug] = React.useState("");
  const [slugLocked, setSlugLocked] = React.useState(false);
  const [postTitle, setPostTitle] = React.useState("");
  const [postSummary, setPostSummary] = React.useState("");
  const [postCategory, setPostCategory] = React.useState<PostCategory>("Grants");
  const [postKind, setPostKind] = React.useState<PostKind>("Article");
  const [postReadingTime, setPostReadingTime] = React.useState("4 min read");
  const [postGuideNote, setPostGuideNote] = React.useState("");
  const [postBody, setPostBody] = React.useState("");
  const [postPublished, setPostPublished] = React.useState(true);
  const [postSubmitting, setPostSubmitting] = React.useState(false);
  const [postBusyId, setPostBusyId] = React.useState<string | null>(null);
  const [confirmDeletePostId, setConfirmDeletePostId] = React.useState<string | null>(null);
  const [postError, setPostError] = React.useState<string | null>(null);
  const [postNotice, setPostNotice] = React.useState<string | null>(null);

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== "all" && u.role !== roleFilter) return false;
    if (userSearch.trim()) {
      const q = userSearch.trim().toLowerCase();
      if (
        !u.full_name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  async function refreshUsers() {
    const res = await fetch("/api/portal/settings/users", { cache: "no-store" });
    const data = (await res.json()) as { ok?: boolean; users?: PortalDirectoryUserRow[]; error?: string };
    if (res.ok && data.users) {
      setUsers(data.users);
    }
  }

  async function refreshPosts() {
    const res = await fetch("/api/portal/settings/posts", { cache: "no-store" });
    const data = (await res.json()) as { ok?: boolean; posts?: PortalCmsPostRow[]; error?: string };
    if (res.ok && data.posts) {
      setPosts(data.posts);
    }
  }

  async function handleInviteSubmit(e: React.FormEvent) {
    e.preventDefault();
    setUserError(null);
    setUserNotice(null);
    setInviteBanner(null);
    setInviteSubmitting(true);

    try {
      const res = await fetch("/api/portal/settings/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: inviteFullName,
          email: inviteEmail,
          role: inviteRole,
          timezone: inviteTimezone,
        }),
      });
      const payload = (await res.json()) as {
        error?: string;
        invite?: {
          emailSent: boolean;
          inviteUrl: string;
          emailReason?: string;
        };
      };
      if (!res.ok) {
        setUserError(payload.error || "Unable to send portal team invite.");
        return;
      }

      setInviteBanner({
        email: inviteEmail.trim(),
        role: inviteRole,
        emailSent: Boolean(payload.invite?.emailSent),
        inviteUrl: payload.invite?.inviteUrl ?? "",
        reason: payload.invite?.emailReason,
      });
      setUserNotice(`Portal invite provisioned for ${inviteEmail.trim()}.`);
      setInviteFullName("");
      setInviteEmail("");
      setInviteRole("staff");
      await refreshUsers();
    } catch {
      setUserError("Network error while provisioning team invite.");
    } finally {
      setInviteSubmitting(false);
    }
  }

  async function handleUserUpdate(
    targetUser: PortalDirectoryUserRow,
    patch: { isActive?: boolean; role?: "staff" | "admin" }
  ) {
    setUserError(null);
    setUserNotice(null);
    setUserBusyId(targetUser.id);
    try {
      const res = await fetch(`/api/portal/settings/users/${targetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setUserError(payload.error || "Failed updating portal account.");
        return;
      }
      setUserNotice(`Updated portal access for ${targetUser.full_name}.`);
      await refreshUsers();
    } catch {
      setUserError("Network error updating user access.");
    } finally {
      setUserBusyId(null);
    }
  }

  async function handleCopyInviteUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
    } catch {
      setCopiedUrl(false);
    }
  }

  function resetPostEditor() {
    setEditingPostId(null);
    setPostSlug("");
    setSlugLocked(false);
    setPostTitle("");
    setPostSummary("");
    setPostCategory("Grants");
    setPostKind("Article");
    setPostReadingTime("4 min read");
    setPostGuideNote("");
    setPostBody("");
    setPostPublished(true);
    setPostError(null);
  }

  function loadPostIntoEditor(post: PortalCmsPostRow) {
    setEditingPostId(post.id);
    setPostSlug(post.slug);
    setSlugLocked(true);
    setPostTitle(post.title);
    setPostSummary(post.summary);
    setPostCategory(post.category);
    setPostKind(post.kind);
    setPostReadingTime(post.reading_time);
    setPostGuideNote(post.guide_document_note);
    setPostBody(post.body_markdown);
    setPostPublished(post.published);
    setPostError(null);
    setPostNotice(null);
  }

  async function handlePostSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPostError(null);
    setPostNotice(null);
    setPostSubmitting(true);

    try {
      if (editingPostId) {
        const res = await fetch(`/api/portal/settings/posts/${editingPostId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: postTitle,
            summary: postSummary,
            category: postCategory,
            kind: postKind,
            readingTime: postReadingTime,
            guideDocumentNote: postGuideNote,
            bodyMarkdown: postBody,
            published: postPublished,
          }),
        });
        const payload = (await res.json()) as { error?: string };
        if (!res.ok) {
          setPostError(payload.error || "Failed saving changes to resource post.");
          return;
        }
        setPostNotice(`Saved updates to "${postTitle}".`);
      } else {
        const res = await fetch("/api/portal/settings/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slug: postSlug,
            title: postTitle,
            summary: postSummary,
            category: postCategory,
            kind: postKind,
            readingTime: postReadingTime,
            guideDocumentNote: postGuideNote,
            bodyMarkdown: postBody,
            published: postPublished,
          }),
        });
        const payload = (await res.json()) as { error?: string };
        if (!res.ok) {
          setPostError(payload.error || "Failed publishing resource post.");
          return;
        }
        setPostNotice(
          postPublished
            ? `Published "${postTitle}" to /resources.`
            : `Saved draft "${postTitle}".`
        );
      }
      resetPostEditor();
      await refreshPosts();
    } catch {
      setPostError("Network error saving resource post.");
    } finally {
      setPostSubmitting(false);
    }
  }

  async function handleTogglePublish(post: PortalCmsPostRow) {
    setPostError(null);
    setPostNotice(null);
    setPostBusyId(post.id);
    try {
      const res = await fetch(`/api/portal/settings/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published: !post.published }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPostError(payload.error || "Failed updating publish status.");
        return;
      }
      setPostNotice(
        !post.published
          ? `Published "${post.title}" to live site.`
          : `Unpublished "${post.title}" back to draft.`
      );
      await refreshPosts();
    } catch {
      setPostError("Network error toggling publication status.");
    } finally {
      setPostBusyId(null);
    }
  }

  async function handleSoftDeletePost(post: PortalCmsPostRow) {
    setPostError(null);
    setPostNotice(null);
    setPostBusyId(post.id);
    try {
      const res = await fetch(`/api/portal/settings/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ softDelete: true }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPostError(payload.error || "Failed archiving resource post.");
        return;
      }
      if (editingPostId === post.id) {
        resetPostEditor();
      }
      setConfirmDeletePostId(null);
      setPostNotice(`Archived "${post.title}" from the public resources library.`);
      await refreshPosts();
    } catch {
      setPostError("Network error archiving resource post.");
    } finally {
      setPostBusyId(null);
    }
  }

  const activeUsersCount = users.filter((u) => u.is_active).length;
  const mfaEnrolledCount = users.filter((u) => u.mfa_enrolled).length;
  const publishedPostsCount = posts.filter((p) => p.published).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            Portal Settings &amp; Website CMS
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            Manage team access, TOTP MFA enrollment health, and live articles/guides published on
            the public Resources library.
          </p>
        </div>

        <Link
          href="/portal/governance"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Governance &amp; DSAR Tools
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border-soft bg-white">
          <CardHeader className="pb-2">
            <CardDescription>Total Portal Accounts</CardDescription>
            <CardTitle className="text-3xl">{users.length}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-ink">
            {activeUsersCount} currently active across all roles
          </CardContent>
        </Card>
        <Card className="border-border-soft bg-white">
          <CardHeader className="pb-2">
            <CardDescription>TOTP MFA Verified</CardDescription>
            <CardTitle className="text-3xl">{mfaEnrolledCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-ink">
            Verified authenticator enrollment across directory
          </CardContent>
        </Card>
        <Card className="border-border-soft bg-white">
          <CardHeader className="pb-2">
            <CardDescription>Published Resources</CardDescription>
            <CardTitle className="text-3xl">{publishedPostsCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-ink">
            Live on public /resources &amp; /sitemap.xml
          </CardContent>
        </Card>
        <Card className="border-border-soft bg-white">
          <CardHeader className="pb-2">
            <CardDescription>Draft Posts</CardDescription>
            <CardTitle className="text-3xl">
              {Math.max(0, posts.length - publishedPostsCount)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-ink">
            Hidden from public /resources until published
          </CardContent>
        </Card>
      </div>

      <div
        role="tablist"
        aria-label="Portal settings sections"
        className="flex flex-wrap gap-2 border-b border-border-soft pb-3"
      >
        <Button
          type="button"
          role="tab"
          id="tab-users"
          aria-selected={activeTab === "users"}
          aria-controls="panel-users"
          variant={activeTab === "users" ? "primary" : "secondary"}
          size="sm"
          onClick={() => setActiveTab("users")}
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          Users &amp; Roles ({users.length})
        </Button>
        <Button
          type="button"
          role="tab"
          id="tab-resources"
          aria-selected={activeTab === "resources"}
          aria-controls="panel-resources"
          variant={activeTab === "resources" ? "primary" : "secondary"}
          size="sm"
          onClick={() => setActiveTab("resources")}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          Resources &amp; Blog CMS ({posts.length})
        </Button>
      </div>

      {activeTab === "users" ? (
        <div
          id="panel-users"
          role="tabpanel"
          aria-labelledby="tab-users"
          className="space-y-6"
        >
          {userError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
            >
              {userError}
            </div>
          )}
          {userNotice && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950"
            >
              {userNotice}
            </div>
          )}
          {inviteBanner && (
            <Card className="border-blue/30 bg-mist/60">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base text-navy">
                  <CheckCircle2 className="h-4 w-4 text-blue-strong" aria-hidden="true" />
                  Team Invite Ready ({ROLE_LABELS[inviteBanner.role] ?? inviteBanner.role})
                </CardTitle>
                <CardDescription>
                  {inviteBanner.emailSent
                    ? `Invitation email dispatched to ${inviteBanner.email}.`
                    : `Account provisioned for ${inviteBanner.email}. Email delivery skipped (${inviteBanner.reason ?? "Resend unavailable"}) — share the secure onboarding link below directly.`}
                </CardDescription>
              </CardHeader>
              {inviteBanner.inviteUrl && (
                <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    aria-label="Provisioned invite setup URL"
                    readOnly
                    value={inviteBanner.inviteUrl}
                    className="font-mono text-xs"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleCopyInviteUrl(inviteBanner.inviteUrl)}
                    className="shrink-0"
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    {copiedUrl ? "Copied link" : "Copy link"}
                  </Button>
                </CardContent>
              )}
            </Card>
          )}

          <Card className="border-border-soft bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <UserPlus className="h-5 w-5 text-blue-strong" aria-hidden="true" />
                Invite Admin or Staff Team Member
              </CardTitle>
              <CardDescription>
                Internal team accounts require TOTP MFA verification before accessing operational
                workspaces. Client and Contractor invites are issued from Clients &amp; Contractors.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleInviteSubmit}
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
              >
                <div className="space-y-1.5">
                  <label htmlFor="invite-full-name" className="text-xs font-semibold text-navy">
                    Full Name
                  </label>
                  <Input
                    id="invite-full-name"
                    required
                    minLength={2}
                    placeholder="Grace Mwangi"
                    value={inviteFullName}
                    onChange={(e) => setInviteFullName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="invite-email" className="text-xs font-semibold text-navy">
                    Work Email
                  </label>
                  <Input
                    id="invite-email"
                    type="email"
                    required
                    placeholder="grace@tolionegs.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="invite-role" className="text-xs font-semibold text-navy">
                    Role
                  </label>
                  <Select
                    id="invite-role"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as "staff" | "admin")}
                  >
                    <option value="staff">Staff (Operations Team)</option>
                    <option value="admin">Admin (Full Governance)</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="invite-timezone" className="text-xs font-semibold text-navy">
                    Display Timezone
                  </label>
                  <Select
                    id="invite-timezone"
                    value={inviteTimezone}
                    onChange={(e) => setInviteTimezone(e.target.value)}
                  >
                    <option value="UTC">UTC</option>
                    <option value="Africa/Nairobi">Africa/Nairobi (EAT)</option>
                    <option value="America/Toronto">America/Toronto (ET)</option>
                    <option value="America/New_York">America/New_York (ET)</option>
                    <option value="America/Los_Angeles">America/Los_Angeles (PT)</option>
                  </Select>
                </div>
                <div className="sm:col-span-2 lg:col-span-4">
                  <Button type="submit" disabled={inviteSubmitting}>
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    {inviteSubmitting ? "Sending Invite..." : "Send Portal Invite"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="border-border-soft bg-white">
            <CardHeader className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Portal User Directory ({filteredUsers.length})</CardTitle>
                  <CardDescription>
                    Control internal team role assignments, account activation, and MFA readiness.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <div>
                    <label htmlFor="directory-search" className="sr-only">
                      Search portal users
                    </label>
                    <Input
                      id="directory-search"
                      placeholder="Search name or email..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="w-56"
                    />
                  </div>
                  <div>
                    <label htmlFor="directory-role-filter" className="sr-only">
                      Filter by portal role
                    </label>
                    <Select
                      id="directory-role-filter"
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value)}
                      className="w-40"
                    >
                      <option value="all">All roles</option>
                      <option value="admin">Admin</option>
                      <option value="staff">Staff</option>
                      <option value="contractor">Contractor</option>
                      <option value="client">Client</option>
                    </Select>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filteredUsers.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-ink">
                  No portal users match the active filter.
                </p>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Portal users directory"
                  className="overflow-x-auto rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong focus-visible:ring-offset-2"
                >
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border-soft text-muted-ink">
                        <th className="py-2.5 pr-3 font-semibold text-navy">User</th>
                        <th className="py-2.5 pr-3 font-semibold text-navy">Role</th>
                        <th className="py-2.5 pr-3 font-semibold text-navy">Status</th>
                        <th className="py-2.5 pr-3 font-semibold text-navy">MFA</th>
                        <th className="py-2.5 pr-3 font-semibold text-navy">Links</th>
                        <th className="py-2.5 pr-3 font-semibold text-navy">Last Sign-in</th>
                        <th className="py-2.5 font-semibold text-navy">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-soft">
                      {filteredUsers.map((u) => {
                        const isSelf = u.id === currentUserId;
                        const isInternal = u.role === "admin" || u.role === "staff";
                        const busy = userBusyId === u.id;
                        return (
                          <tr key={u.id}>
                            <td className="py-3 pr-3">
                              <div className="font-semibold text-navy">
                                {u.full_name}{" "}
                                {isSelf && (
                                  <span className="ml-1 text-[11px] font-normal text-blue-strong">
                                    (You)
                                  </span>
                                )}
                              </div>
                              <div className="text-muted-ink">{u.email}</div>
                            </td>
                            <td className="py-3 pr-3">
                              <Badge variant={u.role === "admin" ? "blue" : "mist"}>
                                {ROLE_LABELS[u.role] ?? u.role}
                              </Badge>
                            </td>
                            <td className="py-3 pr-3">
                              <Badge variant={u.is_active ? "blue" : "draft"}>
                                {u.is_active ? "Active" : "Deactivated"}
                              </Badge>
                            </td>
                            <td className="py-3 pr-3">
                              {u.mfa_enrolled ? (
                                <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                                  TOTP Verified
                                </span>
                              ) : (
                                <span className="text-muted-ink">Pending Setup</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap py-3 pr-3 text-muted-ink">
                              {u.role === "client"
                                ? `${u.memberships_count} org link(s)`
                                : `${u.assignments_count} engagement(s)`}
                            </td>
                            <td className="whitespace-nowrap py-3 pr-3 text-muted-ink">
                              {u.last_sign_in_at
                                ? formatDateInTimezone(u.last_sign_in_at, viewerTimezone, false)
                                : "Never"}
                            </td>
                            <td className="py-3">
                              <div className="flex flex-wrap gap-1.5">
                                {isInternal && !isSelf && (
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    disabled={busy}
                                    onClick={() =>
                                      handleUserUpdate(u, {
                                        role: u.role === "admin" ? "staff" : "admin",
                                      })
                                    }
                                  >
                                    {u.role === "admin" ? "Set Staff" : "Make Admin"}
                                  </Button>
                                )}
                                {!isSelf ? (
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    disabled={busy}
                                    onClick={() =>
                                      handleUserUpdate(u, { isActive: !u.is_active })
                                    }
                                  >
                                    {u.is_active ? (
                                      <>
                                        <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                                        Deactivate
                                      </>
                                    ) : (
                                      <>
                                        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                        Reactivate
                                      </>
                                    )}
                                  </Button>
                                ) : (
                                  <span className="text-[11px] text-muted-ink">
                                    Self-lockout protected
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div
          id="panel-resources"
          role="tabpanel"
          aria-labelledby="tab-resources"
          className="space-y-6"
        >
          {postError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
            >
              {postError}
            </div>
          )}
          {postNotice && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950"
            >
              {postNotice}
            </div>
          )}

          <Card className="border-border-soft bg-white">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <FilePlus2 className="h-5 w-5 text-blue-strong" aria-hidden="true" />
                    {editingPostId ? "Edit Resource Article / Guide" : "Create New Resource Article / Guide"}
                  </CardTitle>
                  <CardDescription>
                    Use <code className="rounded bg-mist px-1 py-0.5 text-navy">## Section Heading</code>{" "}
                    lines to split your content into structured public cards on{" "}
                    <Link href="/resources" className="font-semibold text-blue-strong hover:underline">
                      /resources
                    </Link>
                    .
                  </CardDescription>
                </div>
                {editingPostId && (
                  <Button type="button" variant="secondary" size="sm" onClick={resetPostEditor}>
                    New Resource Instead
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePostSubmit} className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="cms-post-title" className="text-xs font-semibold text-navy">
                    Title
                  </label>
                  <Input
                    id="cms-post-title"
                    required
                    minLength={4}
                    placeholder="Board Treasurer Month-End Checklist"
                    value={postTitle}
                    onChange={(e) => {
                      const nextTitle = e.target.value;
                      setPostTitle(nextTitle);
                      if (!editingPostId && !slugLocked) {
                        setPostSlug(slugifyTitle(nextTitle));
                      }
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="cms-post-slug" className="text-xs font-semibold text-navy">
                    URL Slug
                  </label>
                  <Input
                    id="cms-post-slug"
                    required
                    minLength={3}
                    disabled={Boolean(editingPostId)}
                    placeholder="board-treasurer-month-end-checklist"
                    value={postSlug}
                    onChange={(e) => {
                      setSlugLocked(true);
                      setPostSlug(e.target.value.toLowerCase());
                    }}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="cms-post-summary" className="text-xs font-semibold text-navy">
                    Short Summary (1–2 sentences)
                  </label>
                  <Input
                    id="cms-post-summary"
                    required
                    minLength={10}
                    placeholder="Practical steps to close monthly nonprofit ledgers before board packet review."
                    value={postSummary}
                    onChange={(e) => setPostSummary(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="cms-post-category" className="text-xs font-semibold text-navy">
                    Category
                  </label>
                  <Select
                    id="cms-post-category"
                    value={postCategory}
                    onChange={(e) => setPostCategory(e.target.value as PostCategory)}
                  >
                    {POST_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="cms-post-kind" className="text-xs font-semibold text-navy">
                    Format Type
                  </label>
                  <Select
                    id="cms-post-kind"
                    value={postKind}
                    onChange={(e) => setPostKind(e.target.value as PostKind)}
                  >
                    {POST_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {kind}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="cms-post-reading-time" className="text-xs font-semibold text-navy">
                    Reading Time Label
                  </label>
                  <Input
                    id="cms-post-reading-time"
                    required
                    placeholder="5 min read"
                    value={postReadingTime}
                    onChange={(e) => setPostReadingTime(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="cms-post-guide-note" className="text-xs font-semibold text-navy">
                    Optional Guide / Download Note
                  </label>
                  <Input
                    id="cms-post-guide-note"
                    placeholder="Optional template note shown on guide detail pages"
                    value={postGuideNote}
                    onChange={(e) => setPostGuideNote(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="cms-post-body" className="text-xs font-semibold text-navy">
                    Body Sections (Markdown)
                  </label>
                  <Textarea
                    id="cms-post-body"
                    required
                    minLength={20}
                    rows={7}
                    placeholder={"## Why month-end discipline matters\nWrite clear paragraphs separated by blank lines.\n\n## What to check before closing\nDocument bank reconciliations and restricted fund balances."}
                    value={postBody}
                    onChange={(e) => setPostBody(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-navy">
                    <input
                      type="checkbox"
                      checked={postPublished}
                      onChange={(e) => setPostPublished(e.target.checked)}
                      className="h-4 w-4 rounded border-border-soft text-blue-strong focus:ring-blue-strong"
                    />
                    Publish immediately to public /resources
                  </label>

                  <Button type="submit" disabled={postSubmitting}>
                    <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                    {postSubmitting
                      ? "Saving..."
                      : editingPostId
                        ? "Update Resource"
                        : postPublished
                          ? "Publish Resource"
                          : "Save Draft"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="border-border-soft bg-white">
            <CardHeader>
              <CardTitle>Resources Library ({posts.length})</CardTitle>
              <CardDescription>
                Published entries appear automatically on the public Resources hub and XML sitemap.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {posts.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-ink">
                  No resource posts created yet.
                </p>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Resources CMS table"
                  className="overflow-x-auto rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong focus-visible:ring-offset-2"
                >
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border-soft text-muted-ink">
                        <th className="py-2.5 pr-3 font-semibold text-navy">Title &amp; Slug</th>
                        <th className="py-2.5 pr-3 font-semibold text-navy">Category</th>
                        <th className="py-2.5 pr-3 font-semibold text-navy">Status</th>
                        <th className="py-2.5 pr-3 font-semibold text-navy">Updated</th>
                        <th className="py-2.5 font-semibold text-navy">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-soft">
                      {posts.map((post) => {
                        const busy = postBusyId === post.id;
                        return (
                          <tr key={post.id}>
                            <td className="py-3 pr-3">
                              <div className="font-semibold text-navy">{post.title}</div>
                              <div className="font-mono text-[11px] text-muted-ink">
                                /resources/{post.slug}
                              </div>
                            </td>
                            <td className="py-3 pr-3">
                              <Badge variant="mist">
                                {post.category} · {post.kind}
                              </Badge>
                            </td>
                            <td className="py-3 pr-3">
                              <Badge variant={post.published ? "blue" : "draft"}>
                                {post.published ? "Published" : "Draft"}
                              </Badge>
                            </td>
                            <td className="whitespace-nowrap py-3 pr-3 text-muted-ink">
                              {formatDateInTimezone(post.updated_at, viewerTimezone, false)}
                            </td>
                            <td className="py-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  disabled={busy}
                                  onClick={() => loadPostIntoEditor(post)}
                                >
                                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Edit
                                </Button>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  disabled={busy}
                                  onClick={() => handleTogglePublish(post)}
                                >
                                  {post.published ? "Unpublish" : "Publish"}
                                </Button>
                                {post.published && (
                                  <Link
                                    href={`/resources/${post.slug}`}
                                    target="_blank"
                                    className={buttonVariants({
                                      variant: "ghost",
                                      size: "sm",
                                    })}
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                    View
                                  </Link>
                                )}
                                {confirmDeletePostId === post.id ? (
                                  <>
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      size="sm"
                                      disabled={busy}
                                      onClick={() => handleSoftDeletePost(post)}
                                      className="border-red-300 bg-red-50 text-red-900 hover:bg-red-100"
                                    >
                                      Confirm Archive
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      disabled={busy}
                                      onClick={() => setConfirmDeletePostId(null)}
                                    >
                                      Cancel
                                    </Button>
                                  </>
                                ) : (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    disabled={busy}
                                    onClick={() => setConfirmDeletePostId(post.id)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    Archive
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
