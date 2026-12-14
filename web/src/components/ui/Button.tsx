import clsx from "clsx";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "outline" | "ghost" | "danger";
  loading?: boolean;
};

export function Button({ variant = "primary", loading, className, children, disabled, type = "button", ...rest }: Props) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={clsx(
        "rounded-md px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] disabled:opacity-60",
        variant === "primary" && "bg-[var(--brand)] text-white hover:opacity-90",
        variant === "outline" && "border border-black/15 bg-white hover:bg-black/5",
        variant === "ghost" && "hover:bg-black/5",
        variant === "danger" && "bg-red-600 text-white hover:opacity-90",
        className,
      )}
      {...rest}
    >
      {loading ? "Please wait…" : children}
    </button>
  );
}
