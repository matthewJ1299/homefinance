"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Share2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AvatarCircle } from "@/components/ui/avatar-circle";
import {
  createHouseholdInvite,
  revokeHouseholdInvite,
} from "@/lib/actions/household-invite.actions";
import { toastActionFailure } from "@/lib/feedback/action-error";
import type { OpenHouseholdInvite } from "@/lib/types/household-invite";
import type { HouseholdMember } from "@/lib/types/household-member";
import { formatDisplayDateTime } from "@/lib/utils/date";

interface FreshLink {
  inviteId: number;
  url: string;
  email: string | null;
}

export function HouseholdInvites({
  invites: savedInvites,
  waiting,
}: {
  invites: OpenHouseholdInvite[];
  waiting: HouseholdMember[];
}) {
  const router = useRouter();
  const [invites, setInvites] = useState(savedInvites);
  const [formOpen, setFormOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [link, setLink] = useState<FreshLink | null>(null);
  const [creating, startCreating] = useTransition();

  useEffect(() => {
    setInvites(savedInvites);
  }, [savedInvites]);

  function create(e: React.FormEvent) {
    e.preventDefault();
    startCreating(async () => {
      const res = await createHouseholdInvite({ email });
      if (!res.success) {
        toastActionFailure(res, { attemptedAction: "Invite someone to the house" });
        return;
      }
      setInvites((list) => [res.invite, ...list.filter((i) => i.id !== res.invite.id)]);
      setLink({
        inviteId: res.invite.id,
        url: `${window.location.origin}${res.path}`,
        email: res.invite.email,
      });
      setFormOpen(false);
      setEmail("");
      toast.success("Invite link ready.");
      router.refresh();
    });
  }

  async function revoke(invite: OpenHouseholdInvite) {
    const linkBefore = link;
    setInvites((list) => list.filter((i) => i.id !== invite.id));
    if (link?.inviteId === invite.id) setLink(null);

    const res = await revokeHouseholdInvite(invite.id).catch(() => ({
      success: false as const,
      error: "That invite is still open. Try revoking it again.",
    }));
    if (res.success) {
      toast.success("Invite revoked. The link no longer works.");
    } else {
      setInvites((list) =>
        [...list.filter((i) => i.id !== invite.id), invite].sort((a, b) => b.id - a.id)
      );
      if (linkBefore?.inviteId === invite.id) setLink(linkBefore);
      toastActionFailure(res, { attemptedAction: "Revoke a house invite" });
    }
    router.refresh();
  }

  return (
    <>
      <section className="space-y-3" aria-label="Invite someone">
        {link ? <InviteLinkCard link={link} onDone={() => setLink(null)} /> : null}

        {formOpen ? (
          <Card className="rounded-2xl p-3.5">
            <form onSubmit={create} noValidate className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="invite-email">Their email (optional)</Label>
                <Input
                  id="invite-email"
                  type="email"
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-describedby="invite-email-hint"
                />
                <p id="invite-email-hint" className="text-sm text-muted-foreground">
                  Add it and only that address can use the link. Either way, you send the link
                  yourself.
                </p>
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={creating}>
                  {creating ? "Making it…" : "Make a link"}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setFormOpen(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </Card>
        ) : (
          <div className="space-y-2">
            <Button
              type="button"
              variant={link ? "outline" : "default"}
              onClick={() => setFormOpen(true)}
            >
              <UserPlus className="mr-2 h-4 w-4" aria-hidden />
              Invite someone
            </Button>
            {link ? null : (
              <p className="text-sm text-muted-foreground">
                You get a link to send them. It works once and lasts 7 days, and we approve every
                new person before they get in.
              </p>
            )}
          </div>
        )}
      </section>

      {waiting.length > 0 ? (
        <section className="space-y-2" aria-labelledby="household-waiting-heading">
          <h3 id="household-waiting-heading" className="text-sm font-medium">
            Waiting for approval
          </h3>
          <Card className="rounded-2xl px-3.5 py-1.5">
            <ul>
              {waiting.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center gap-3 border-b border-border/50 py-2.5 last:border-0"
                >
                  <AvatarCircle name={p.name} size={32} />
                  <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                </li>
              ))}
            </ul>
          </Card>
          <p className="text-sm text-muted-foreground">
            They&rsquo;ve signed up. They can get in as soon as we&rsquo;ve approved them, and
            there&rsquo;s nothing you need to do.
          </p>
        </section>
      ) : null}

      {invites.length > 0 ? (
        <section className="space-y-2" aria-labelledby="household-invites-heading">
          <h3 id="household-invites-heading" className="text-sm font-medium">
            Open invites
          </h3>
          <Card className="rounded-2xl px-3.5 py-1.5">
            <ul>
              {invites.map((invite) => (
                <li
                  key={invite.id}
                  className="flex items-center gap-3 border-b border-border/50 py-2.5 last:border-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{invite.email ?? "Anyone with the link"}</p>
                    <p className="text-xs text-muted-foreground">
                      Expires {formatDisplayDateTime(invite.expiresAt)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void revoke(invite)}
                    aria-label={`Revoke invite for ${invite.email ?? "anyone with the link"}`}
                  >
                    Revoke
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ) : null}
    </>
  );
}

function InviteLinkCard({ link, onDone }: { link: FreshLink; onDone: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  // Only ever rendered after a click, so there is no server markup to disagree with.
  const canShare = typeof navigator.share === "function";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link.url);
      toast.success("Link copied.");
    } catch {
      inputRef.current?.focus();
      inputRef.current?.select();
      toast.error("Couldn't copy it for you. The link is selected, so copy it from there.");
    }
  }

  async function share() {
    try {
      await navigator.share({
        title: "Join our house on HomeFinance",
        text: "Sign up with this link to join our house on HomeFinance.",
        url: link.url,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      await copy();
    }
  }

  return (
    <Card className="space-y-3 rounded-2xl border-primary/35 bg-primary/[0.06] p-3.5">
      <div className="space-y-2">
        <Label htmlFor="invite-link">
          {link.email ? "Invite link for one person" : "Invite link"}
        </Label>
        {link.email ? (
          <p className="break-words text-sm text-muted-foreground">Only {link.email} can use it.</p>
        ) : null}
        <Input
          ref={inputRef}
          id="invite-link"
          readOnly
          value={link.url}
          onFocus={(e) => e.currentTarget.select()}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {canShare ? (
          <Button type="button" onClick={() => void share()}>
            <Share2 className="mr-2 h-4 w-4" aria-hidden />
            Share
          </Button>
        ) : null}
        <Button
          type="button"
          variant={canShare ? "outline" : "default"}
          onClick={() => void copy()}
        >
          <Copy className="mr-2 h-4 w-4" aria-hidden />
          Copy link
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Done
        </Button>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Send this to them now, because we can&rsquo;t show it again. It works once and lasts 7
        days. After they sign up, we approve them before they can get in.
      </p>
    </Card>
  );
}
