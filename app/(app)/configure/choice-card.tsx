/** A bordered radio or checkbox with a title and one line of explanation. */
export function ChoiceCard({
  id,
  control,
  title,
  description,
}: {
  id: string;
  control: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer gap-3 rounded-xl border bg-card p-4 has-[[data-state=checked]]:border-primary has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
    >
      <span className="mt-0.5 flex">{control}</span>
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
      </span>
    </label>
  );
}
