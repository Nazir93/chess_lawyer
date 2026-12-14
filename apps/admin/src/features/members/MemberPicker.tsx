import { useEffect, useMemo, useState } from "react";
import { t } from "@lcc/i18n";
import type { MemberListItem } from "@lcc/contracts";
import { listAllActiveMembers } from "./api.js";

export type MemberPickerValueKind = "userId" | "membershipId";

type Props = {
  value: string;
  onChange: (id: string, member: MemberListItem | null) => void;
  valueKind?: MemberPickerValueKind;
  label?: string;
  disabled?: boolean;
};

export function MemberPicker({
  value,
  onChange,
  valueKind = "userId",
  label,
  disabled,
}: Props) {
  const [items, setItems] = useState<MemberListItem[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      const res = await listAllActiveMembers();
      if (cancelled) return;
      setLoading(false);
      if (!res.ok) {
        setError(t("admin.membersLoadError"));
        return;
      }
      setItems(res.data.items);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = useMemo(() => {
    if (!value) return null;
    return (
      items.find((m) =>
        valueKind === "membershipId" ? m.id === value : m.userId === value,
      ) ?? null
    );
  }, [items, value, valueKind]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items.slice(0, 20);
    return items
      .filter(
        (m) =>
          m.number.toLowerCase().includes(needle) ||
          (m.displayName?.toLowerCase().includes(needle) ?? false),
      )
      .slice(0, 20);
  }, [items, query]);

  function pick(m: MemberListItem) {
    const id = valueKind === "membershipId" ? m.id : m.userId;
    onChange(id, m);
    setQuery("");
    setOpen(false);
  }

  function clear() {
    onChange("", null);
    setQuery("");
  }

  return (
    <div className="member-picker">
      {label ? <span className="member-picker-label">{label}</span> : null}
      {selected ? (
        <div className="member-picker-selected row">
          <span>
            {selected.displayName ?? "—"} · {selected.number}
          </span>
          <button type="button" onClick={clear} disabled={disabled}>
            {t("admin.pickerClear")}
          </button>
        </div>
      ) : (
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={t("admin.pickerMemberHint")}
          disabled={disabled || loading}
          autoComplete="off"
        />
      )}
      {open && !selected ? (
        <ul className="member-picker-list" role="listbox">
          {filtered.length === 0 ? (
            <li className="muted">{t("admin.pickerEmpty")}</li>
          ) : (
            filtered.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => pick(m)} disabled={disabled}>
                  {m.displayName ?? "—"} · {m.number}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
    </div>
  );
}
