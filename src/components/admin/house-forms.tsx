"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Field } from "@/components/admin/field";
import { useAdminAction } from "@/components/admin/use-admin-action";
import {
  adminCreateHousehold,
  adminRenameHousehold,
  adminSetHouseholdEntitlements,
} from "@/lib/actions/admin/admin-household.actions";
import { FEATURE_LIST, toFeatureKeys, type FeatureKey } from "@/lib/features/registry";

export function CreateHouseForm() {
  const { isPending, run } = useAdminAction();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const name = String(new FormData(form).get("name") ?? "");
    run(() => adminCreateHousehold({ name }), {
      success: `Created ${name}.`,
      onSuccess: () => form.reset(),
    });
  }

  return (
    <form onSubmit={submit} className="flex items-end gap-3">
      <div className="min-w-0 flex-1">
        <Field id="create-house-name" label="House name" name="name" placeholder="Smith household" required />
      </div>
      <Button type="submit" disabled={isPending}>
        {isPending ? "Creating..." : "Create"}
      </Button>
    </form>
  );
}

export function RenameHouseForm({ householdId, name }: { householdId: number; name: string }) {
  const [value, setValue] = useState(name);
  useEffect(() => setValue(name), [name]);
  const { isPending, run } = useAdminAction();

  return (
    <form
      className="flex items-center gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => adminRenameHousehold({ householdId, name: value }), { success: "Name saved." });
      }}
    >
      <Input
        name="name"
        aria-label="House name"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="max-w-md"
        required
      />
      <Button type="submit" variant="secondary" className="shrink-0" disabled={isPending}>
        {isPending ? "Saving..." : "Save name"}
      </Button>
    </form>
  );
}

export function EntitlementsForm({
  householdId,
  enabledKeys,
  aiTier,
}: {
  householdId: number;
  enabledKeys: FeatureKey[];
  aiTier: "free" | "paid";
}) {
  const [enabled, setEnabled] = useState<ReadonlySet<FeatureKey>>(new Set(enabledKeys));
  const [tier, setTier] = useState(aiTier);
  // Approving a house turns features on, so the page can change under this form.
  const savedKeys = enabledKeys.join();
  useEffect(() => {
    setEnabled(new Set(toFeatureKeys(savedKeys.split(","))));
    setTier(aiTier);
  }, [savedKeys, aiTier]);
  const { isPending, run } = useAdminAction();

  function toggle(key: FeatureKey, on: boolean) {
    const next = new Set(enabled);
    if (on) next.add(key);
    else next.delete(key);
    setEnabled(next);
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            adminSetHouseholdEntitlements({
              householdId,
              enabledFeatures: [...enabled],
              aiTier: tier,
            }),
          { success: "Entitlements saved." }
        );
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {FEATURE_LIST.map((f) => (
          <label key={f.key} className="flex items-start gap-2 text-sm">
            <Checkbox
              name={`feature_${f.key}`}
              className="mt-0.5"
              checked={enabled.has(f.key)}
              onChange={(e) => toggle(f.key, e.target.checked)}
            />
            <span>
              <span className="font-medium">{f.label}</span>
              <span className="block text-muted-foreground">{f.description}</span>
            </span>
          </label>
        ))}
      </div>
      <SelectField
        id="ai-tier"
        label="AI tier"
        name="aiTier"
        value={tier}
        onChange={(e) => setTier(e.target.value === "paid" ? "paid" : "free")}
        className="max-w-xs"
      >
        <option value="free">Free</option>
        <option value="paid">Paid</option>
      </SelectField>
      <Button type="submit" disabled={isPending}>
        {isPending ? "Saving..." : "Save entitlements"}
      </Button>
    </form>
  );
}
