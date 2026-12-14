import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { t } from "@lcc/i18n";
import { cn } from "../lib/cn.js";
import { initials } from "../lib/initials.js";

export function Button({
  variant = "primary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
}) {
  return (
    <button
      className={cn("lcc-btn", `lcc-btn--${variant}`, className)}
      type="button"
      {...props}
    />
  );
}

export function IconButton({
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={cn("lcc-icon-btn", className)} type="button" {...props} />;
}

export function TextField({
  label,
  hint,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const fieldId = id ?? props.name;
  return (
    <label className="lcc-field" htmlFor={fieldId}>
      <span className="lcc-field__label">{label}</span>
      <input className="lcc-input" id={fieldId} {...props} />
      {hint ? <span className="lcc-field__hint">{hint}</span> : null}
    </label>
  );
}

export function TextArea({
  label,
  hint,
  id,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  const fieldId = id ?? props.name;
  return (
    <label className="lcc-field" htmlFor={fieldId}>
      <span className="lcc-field__label">{label}</span>
      <textarea className="lcc-textarea" id={fieldId} {...props} />
      {hint ? <span className="lcc-field__hint">{hint}</span> : null}
    </label>
  );
}

export function Select({
  label,
  hint,
  id,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  const fieldId = id ?? props.name;
  return (
    <label className="lcc-field" htmlFor={fieldId}>
      <span className="lcc-field__label">{label}</span>
      <select className="lcc-select" id={fieldId} {...props}>
        {children}
      </select>
      {hint ? <span className="lcc-field__hint">{hint}</span> : null}
    </label>
  );
}

export function Switch({
  checked,
  onCheckedChange,
  disabled = false,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  disabled?: boolean;
  "aria-label": string;
}) {
  return (
    <button
      type="button"
      className="lcc-switch"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      data-state={checked ? "checked" : "unchecked"}
      onClick={() => {
        if (disabled) return;
        onCheckedChange(!checked);
      }}
    >
      <span className="lcc-switch__thumb" />
    </button>
  );
}

export type BadgeTone = "success" | "warning" | "danger" | "neutral" | "muted";

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: BadgeTone;
  children: ReactNode;
}) {
  return <span className={cn("lcc-badge", `lcc-badge--${tone}`)}>{children}</span>;
}

export function Avatar({
  name,
  src,
  size = "md",
}: {
  name: string;
  src?: string;
  size?: "md" | "lg";
}) {
  return (
    <span
      className={cn("lcc-avatar", size === "lg" && "lcc-avatar--lg")}
      aria-label={name}
    >
      {src ? <img src={src} alt="" /> : initials(name)}
    </span>
  );
}

export function AvatarStack({
  people,
  overflowLabel,
}: {
  people: Array<{ name: string; src?: string }>;
  overflowLabel?: string;
}) {
  return (
    <div className="lcc-avatar-stack">
      {people.map((p) => (
        <Avatar key={p.name} name={p.name} src={p.src} />
      ))}
      {overflowLabel ? <span className="lcc-avatar">{overflowLabel}</span> : null}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="lcc-spinner" role="status" aria-label={label ?? t("a11y.loading")}>
      <span className="lcc-spinner__dot" aria-hidden />
    </span>
  );
}
