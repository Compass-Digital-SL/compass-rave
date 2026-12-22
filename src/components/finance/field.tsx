import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { selectClass, textareaClass } from "@/components/ui/select-class";

export function TextField({ id, label, hint, ...props }: { id: string; label: string; hint?: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="w-full space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...props} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function SelectField({
  id,
  label,
  options,
  placeholder,
  ...props
}: { id: string; label: string; options: Record<string, string>; placeholder?: string } & React.ComponentProps<"select">) {
  return (
    <div className="w-full space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <select id={id} className={selectClass} {...props}>
        {placeholder && <option value="">{placeholder}</option>}
        {Object.entries(options).map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}

export function NoteField({ id, label, ...props }: { id: string; label: string } & React.ComponentProps<"textarea">) {
  return (
    <div className="w-full space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <textarea id={id} className={textareaClass} {...props} />
    </div>
  );
}

export function Panel({ title, children, note }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="font-heading text-lg font-semibold">{title}</h2>
      {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
