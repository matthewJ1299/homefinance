import { Input, type InputProps } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** A labelled input. `id` ties the label to it, so it must be unique on the page. */
export function Field({
  label,
  hint,
  id,
  ...props
}: InputProps & { label: string; hint?: string; id: string }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
