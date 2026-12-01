"use client";

/** "Select all" checkbox for list tables: toggles every checkbox named `ids` in the same form. */
export function CheckAll() {
  return (
    <input
      type="checkbox"
      aria-label="Select all"
      onChange={(e) => {
        const form = e.currentTarget.form;
        form?.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((c) => (c.checked = e.currentTarget.checked));
        form?.querySelectorAll<HTMLInputElement>('input[aria-label="Select all"]').forEach((c) => (c.checked = e.currentTarget.checked));
      }}
    />
  );
}

/** Asks for confirmation before submitting. */
export function ConfirmButton({ message, children, className, name, value, formAction }: { message: string; children: React.ReactNode; className?: string; name?: string; value?: string; formAction?: (fd: FormData) => void }) {
  return (
    <button
      type="submit"
      className={className}
      name={name}
      value={value}
      formAction={formAction}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
