import { TwoFactorSettings } from "@/components/two-factor/two-factor-settings";
import { ChangePasswordForm } from "@/components/settings/change-password-form";

interface ProfileSettingsProps {
  name: string;
  email: string;
  twoFactor: React.ComponentProps<typeof TwoFactorSettings>;
}

export function ProfileSettings({ name, email, twoFactor }: ProfileSettingsProps) {
  return (
    <section className="rounded-lg border bg-card p-4 space-y-4">
      <div>
        <h2 className="text-sm font-medium">Profile</h2>
        <p className="text-xs text-muted-foreground mt-1">
          Your sign-in identity. Contact an administrator to change your email or household.
        </p>
      </div>
      <dl className="grid grid-cols-[minmax(0,1fr)] gap-3 text-sm [overflow-wrap:anywhere] sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Name</dt>
          <dd className="font-medium">{name}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Email</dt>
          <dd className="font-medium">{email}</dd>
        </div>
      </dl>
      <div className="border-t pt-4">
        <h3 className="text-sm font-medium mb-3">Change password</h3>
        <ChangePasswordForm showTitle={false} />
      </div>
      <div className="border-t pt-4">
        <h3 className="text-sm font-medium mb-3">Two-step sign-in</h3>
        <TwoFactorSettings {...twoFactor} />
      </div>
    </section>
  );
}
