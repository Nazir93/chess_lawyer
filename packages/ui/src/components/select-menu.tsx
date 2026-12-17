import * as RadixSelect from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "../lib/cn.js";

export type SelectMenuOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

/** Radix forbids `""` as an item value; filters use it for «Все». */
const EMPTY = "__lcc_empty__";

const toRadix = (v: string) => (v === "" ? EMPTY : v);
const fromRadix = (v: string) => (v === EMPTY ? "" : v);

export function SelectMenu({
  value,
  onValueChange,
  options,
  placeholder,
  disabled,
  required,
  name,
  id,
  className,
  "aria-label": ariaLabel,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectMenuOption[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  className?: string;
  "aria-label"?: string;
}) {
  const known = options.some((o) => o.value === value);
  return (
    <RadixSelect.Root
      value={known ? toRadix(value) : undefined}
      onValueChange={(v) => onValueChange(fromRadix(v))}
      disabled={disabled}
      required={required}
      name={name}
    >
      <RadixSelect.Trigger
        id={id}
        className={cn("lcc-selectmenu__trigger", className)}
        aria-label={ariaLabel}
      >
        <span className="lcc-selectmenu__value">
          <RadixSelect.Value placeholder={placeholder ?? "—"} />
        </span>
        <RadixSelect.Icon className="lcc-selectmenu__icon">
          <ChevronDown size={18} aria-hidden />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content
          className="lcc-selectmenu__content"
          position="popper"
          sideOffset={6}
          collisionPadding={12}
        >
          <RadixSelect.Viewport className="lcc-selectmenu__viewport">
            {options.map((o) => (
              <RadixSelect.Item
                key={o.value || EMPTY}
                value={toRadix(o.value)}
                disabled={o.disabled}
                className="lcc-selectmenu__item"
              >
                <RadixSelect.ItemText>{o.label}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator className="lcc-selectmenu__check">
                  <Check size={16} aria-hidden />
                </RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
}
