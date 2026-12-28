"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { Sheet } from "@/components/ui/sheet";
import { Field } from "@/components/admin/field";
import type { HouseOption } from "@/components/admin/manage-user";
import { TempPasswordDialog } from "@/components/admin/temp-password-dialog";
import { useAdminAction } from "@/components/admin/use-admin-action";
import {
  adminCreateHouseholdAndOwner,
  adminCreateUserInHousehold,
} from "@/lib/actions/admin/admin-user.actions";

type Issued = { name: string; tempPassword: string } | null;

const PASSWORD_HINT = "Leave blank and we'll make one for you to pass on. They change it at first sign-in.";

function FormSheet({
  trigger,
  title,
  isPending,
  error,
  open,
  setOpen,
  onSubmit,
  children,
}: {
  trigger: string;
  title: string;
  isPending: boolean;
  error: string | null;
  open: boolean;
  setOpen: (open: boolean) => void;
  onSubmit: (form: HTMLFormElement, text: (name: string) => string) => void;
  children: React.ReactNode;
}) {
  // onSubmit rather than `action`: React clears an action form even when the
  // server refuses, which would throw away what the admin typed.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    onSubmit(form, (name) => String(data.get(name) ?? ""));
  }

  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        {trigger}
      </Button>
      <Sheet open={open} onOpenChange={setOpen} label={title}>
        <form onSubmit={submit} className="space-y-4 overflow-y-auto px-4 pb-6">
          <h2 className="pt-2 font-semibold">{title}</h2>
          {children}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Creating..." : "Create"}
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}

export function NewHouseSheet() {
  const [open, setOpen] = useState(false);
  const [issued, setIssued] = useState<Issued>(null);
  const { isPending, error, run } = useAdminAction();

  return (
    <>
      <FormSheet
        trigger="New house and owner"
        title="New house and owner"
        {...{ open, setOpen, isPending, error }}
        onSubmit={(form, text) => {
          const name = text("ownerName");
          run(
            () =>
              adminCreateHouseholdAndOwner({
                householdName: text("householdName"),
                ownerName: name,
                ownerEmail: text("ownerEmail"),
                ownerPassword: text("ownerPassword"),
              }),
            {
              success: `Created ${text("householdName")}.`,
              onSuccess: ({ tempPassword }) => {
                form.reset();
                setOpen(false);
                if (tempPassword) setIssued({ name, tempPassword });
              },
            }
          );
        }}
      >
        <Field id="new-house-name" label="House name" name="householdName" placeholder="Smith household" required />
        <Field id="new-owner-name" label="Owner's name" name="ownerName" placeholder="Alex Smith" autoComplete="off" required />
        <Field id="new-owner-email" label="Owner's email" name="ownerEmail" type="email" placeholder="alex@example.com" autoComplete="off" required />
        <Field id="new-owner-password" label="Password (optional)" name="ownerPassword" type="password" autoComplete="new-password" minLength={10} hint={PASSWORD_HINT} />
      </FormSheet>
      <TempPasswordDialog issued={issued} onClose={() => setIssued(null)} />
    </>
  );
}

/** With one house there is nothing to choose, so the picker is left out. */
export function AddPersonSheet({ houses }: { houses: HouseOption[] }) {
  const [open, setOpen] = useState(false);
  const [issued, setIssued] = useState<Issued>(null);
  const { isPending, error, run } = useAdminAction();
  const only = houses.length === 1 ? houses[0] : null;

  return (
    <>
      <FormSheet
        trigger="Add person"
        title={only ? `Add a person to ${only.name}` : "Add a person to a house"}
        {...{ open, setOpen, isPending, error }}
        onSubmit={(form, text) => {
          const name = text("name");
          run(
            () =>
              adminCreateUserInHousehold({
                householdId: only?.id ?? Number(text("householdId")),
                name,
                email: text("email"),
                password: text("password"),
                householdRole: text("householdRole") === "owner" ? "owner" : "member",
              }),
            {
              success: `Added ${name}.`,
              onSuccess: ({ tempPassword }) => {
                form.reset();
                setOpen(false);
                if (tempPassword) setIssued({ name, tempPassword });
              },
            }
          );
        }}
      >
        {!only ? (
          <SelectField id="new-user-house" label="House" name="householdId" defaultValue="" required>
            <option value="" disabled>
              Choose a house
            </option>
            {houses.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </SelectField>
        ) : null}
        <Field id="new-user-name" label="Name" name="name" placeholder="Jamie Smith" autoComplete="off" required />
        <Field id="new-user-email" label="Email" name="email" type="email" placeholder="jamie@example.com" autoComplete="off" required />
        <div>
          <SelectField id="new-user-role" label="Role" name="householdRole" defaultValue="member">
            <option value="member">Member</option>
            <option value="owner">Owner</option>
          </SelectField>
          <p className="mt-1 text-xs text-muted-foreground">
            The first person in an empty house is always its owner.
          </p>
        </div>
        <Field id="new-user-password" label="Password (optional)" name="password" type="password" autoComplete="new-password" minLength={10} hint={PASSWORD_HINT} />
      </FormSheet>
      <TempPasswordDialog issued={issued} onClose={() => setIssued(null)} />
    </>
  );
}
