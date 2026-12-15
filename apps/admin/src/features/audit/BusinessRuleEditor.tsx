import { useMemo, useState, type FormEvent } from "react";
import { t, type MessageKey } from "@lcc/i18n";

type FieldKind = "number" | "boolean" | "string" | "numberArray" | "readonly";

type FieldDef = {
  key: string;
  kind: FieldKind;
  labelKey: MessageKey;
};

const RULE_META: Record<string, { titleKey: MessageKey; fields: FieldDef[] }> = {
  BR01: {
    titleKey: "admin.br.BR01.title",
    fields: [{ key: "days", kind: "number", labelKey: "admin.br.BR01.days" }],
  },
  BR02: {
    titleKey: "admin.br.BR02.title",
    fields: [
      { key: "namedMaxUses", kind: "number", labelKey: "admin.br.BR02.namedMaxUses" },
      { key: "groupMaxUses", kind: "number", labelKey: "admin.br.BR02.groupMaxUses" },
    ],
  },
  BR03: {
    titleKey: "admin.br.BR03.title",
    fields: [
      { key: "maxFails", kind: "number", labelKey: "admin.br.BR03.maxFails" },
      { key: "windowHours", kind: "number", labelKey: "admin.br.BR03.windowHours" },
    ],
  },
  BR04: {
    titleKey: "admin.br.BR04.title",
    fields: [
      { key: "maxAgeHours", kind: "number", labelKey: "admin.br.BR04.maxAgeHours" },
    ],
  },
  BR05: {
    titleKey: "admin.br.BR05.title",
    fields: [
      { key: "slidingDays", kind: "number", labelKey: "admin.br.BR05.slidingDays" },
    ],
  },
  BR06: {
    titleKey: "admin.br.BR06.title",
    fields: [
      {
        key: "absoluteHours",
        kind: "number",
        labelKey: "admin.br.BR06.absoluteHours",
      },
      { key: "idleMinutes", kind: "number", labelKey: "admin.br.BR06.idleMinutes" },
    ],
  },
  BR07: {
    titleKey: "admin.br.BR07.title",
    fields: [
      { key: "ttlSeconds", kind: "number", labelKey: "admin.br.BR07.ttlSeconds" },
    ],
  },
  BR08: {
    titleKey: "admin.br.BR08.title",
    fields: [
      {
        key: "defaultCutoffHoursBeforeStart",
        kind: "number",
        labelKey: "admin.br.BR08.defaultCutoffHoursBeforeStart",
      },
    ],
  },
  BR09: {
    titleKey: "admin.br.BR09.title",
    fields: [{ key: "strategy", kind: "readonly", labelKey: "admin.br.BR09.strategy" }],
  },
  BR10: {
    titleKey: "admin.br.BR10.title",
    fields: [
      { key: "offerHours", kind: "number", labelKey: "admin.br.BR10.offerHours" },
    ],
  },
  BR11: {
    titleKey: "admin.br.BR11.title",
    fields: [
      {
        key: "enforcePenalties",
        kind: "boolean",
        labelKey: "admin.br.BR11.enforcePenalties",
      },
    ],
  },
  BR12: {
    titleKey: "admin.br.BR12.title",
    fields: [
      { key: "engine", kind: "readonly", labelKey: "admin.br.BR12.engine" },
      {
        key: "startRating",
        kind: "number",
        labelKey: "admin.br.BR12.startRating",
      },
    ],
  },
  BR13: {
    titleKey: "admin.br.BR13.title",
    fields: [
      { key: "prefix", kind: "string", labelKey: "admin.br.BR13.prefix" },
      { key: "pad", kind: "number", labelKey: "admin.br.BR13.pad" },
    ],
  },
  BR14: {
    titleKey: "admin.br.BR14.title",
    fields: [
      {
        key: "fulfillWithinDays",
        kind: "number",
        labelKey: "admin.br.BR14.fulfillWithinDays",
      },
    ],
  },
  BR15: {
    titleKey: "admin.br.BR15.title",
    fields: [
      { key: "retainDays", kind: "number", labelKey: "admin.br.BR15.retainDays" },
    ],
  },
  BR16: {
    titleKey: "admin.br.BR16.title",
    fields: [
      {
        key: "maxPerIpPerHour",
        kind: "number",
        labelKey: "admin.br.BR16.maxPerIpPerHour",
      },
      {
        key: "maxPerContactPerDay",
        kind: "number",
        labelKey: "admin.br.BR16.maxPerContactPerDay",
      },
    ],
  },
  BR17: {
    titleKey: "admin.br.BR17.title",
    fields: [
      {
        key: "hoursBefore",
        kind: "numberArray",
        labelKey: "admin.br.BR17.hoursBefore",
      },
      {
        key: "skewMinutes",
        kind: "number",
        labelKey: "admin.br.BR17.skewMinutes",
      },
    ],
  },
  BR18: {
    titleKey: "admin.br.BR18.title",
    fields: [{ key: "days", kind: "number", labelKey: "admin.br.BR18.days" }],
  },
};

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function humanReadonlyValue(code: string, key: string, raw: unknown): string {
  if (raw == null || raw === "") return "—";
  const text = String(raw);
  if (code === "BR09" && key === "strategy" && text === "fifo") {
    return t("admin.br.BR09.strategyFifo");
  }
  if (code === "BR12" && key === "engine" && text === "lcc_elo") {
    return t("admin.br.BR12.engineLccElo");
  }
  return text;
}

function summarize(code: string, value: unknown): string {
  const meta = RULE_META[code];
  const rec = asRecord(value);
  if (!meta) return JSON.stringify(value);
  return meta.fields
    .map((f) => {
      const raw = rec[f.key];
      const label = t(f.labelKey);
      if (f.kind === "boolean") {
        return `${label}: ${raw ? t("admin.yes") : t("admin.no")}`;
      }
      if (f.kind === "numberArray") {
        return `${label}: ${Array.isArray(raw) ? raw.join(", ") : "—"}`;
      }
      if (f.kind === "readonly") {
        return `${label}: ${humanReadonlyValue(code, f.key, raw)}`;
      }
      return `${label}: ${raw ?? "—"}`;
    })
    .join(" · ");
}

type Props = {
  code: string;
  value: unknown;
  onSave: (value: unknown) => Promise<void>;
  onCancel: () => void;
};

export function BusinessRuleEditor({ code, value, onSave, onCancel }: Props) {
  const meta = RULE_META[code];
  const initial = useMemo(() => asRecord(value), [value]);
  const [draft, setDraft] = useState<Record<string, unknown>>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!meta) {
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          setError(t("admin.auditRuleUnknown"));
        }}
      >
        <h3>
          {t("admin.auditRuleEdit")}: {code}
        </h3>
        <p className="error">{t("admin.auditRuleUnknown")}</p>
        <button type="button" onClick={onCancel}>
          {t("admin.venuesEditCancel")}
        </button>
      </form>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!meta) return;
    setBusy(true);
    setError(null);
    const out: Record<string, unknown> = { ...asRecord(value) };
    for (const field of meta.fields) {
      if (field.kind === "readonly") continue;
      const raw = draft[field.key];
      if (field.kind === "number") {
        if (raw === "" || raw === undefined || raw === null) {
          setError(t("admin.auditRuleFieldError"));
          setBusy(false);
          return;
        }
        const n = Number(raw);
        if (!Number.isFinite(n)) {
          setError(t("admin.auditRuleFieldError"));
          setBusy(false);
          return;
        }
        out[field.key] = n;
      } else if (field.kind === "boolean") {
        out[field.key] = Boolean(raw);
      } else if (field.kind === "numberArray") {
        const parts = String(raw ?? "")
          .split(/[,\s]+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map(Number);
        if (parts.length === 0 || parts.some((n) => !Number.isFinite(n))) {
          setError(t("admin.auditRuleFieldError"));
          setBusy(false);
          return;
        }
        out[field.key] = parts;
      } else {
        out[field.key] = String(raw ?? "");
      }
    }
    try {
      await onSave(out);
    } catch {
      setError(t("admin.auditActionError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack admin-form" onSubmit={(e) => void submit(e)}>
      <h3>
        {code}: {t(meta.titleKey)}
      </h3>
      {meta.fields.map((field) => {
        const current = draft[field.key] ?? asRecord(value)[field.key];
        if (field.kind === "readonly") {
          return (
            <p key={field.key} className="muted">
              {t(field.labelKey)}: {humanReadonlyValue(code, field.key, current)}
            </p>
          );
        }
        if (field.kind === "boolean") {
          return (
            <label key={field.key} className="admin-field">
              <input
                type="checkbox"
                checked={Boolean(current)}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, [field.key]: e.target.checked }))
                }
              />{" "}
              {t(field.labelKey)}
            </label>
          );
        }
        if (field.kind === "numberArray") {
          return (
            <label key={field.key} className="admin-field">
              {t(field.labelKey)}
              <input
                value={
                  Array.isArray(current) ? current.join(", ") : String(current ?? "")
                }
                onChange={(e) =>
                  setDraft((d) => ({ ...d, [field.key]: e.target.value }))
                }
              />
              <span className="muted">{t("admin.br.numberArrayHint")}</span>
            </label>
          );
        }
        return (
          <label key={field.key} className="admin-field">
            {t(field.labelKey)}
            <input
              type={field.kind === "number" ? "number" : "text"}
              value={current == null ? "" : String(current)}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  [field.key]:
                    field.kind === "number"
                      ? e.target.value === ""
                        ? ""
                        : Number(e.target.value)
                      : e.target.value,
                }))
              }
            />
          </label>
        );
      })}
      {error ? <p className="error">{error}</p> : null}
      <div className="row">
        <button type="submit" disabled={busy}>
          {t("admin.auditRuleSave")}
        </button>
        <button type="button" onClick={onCancel} disabled={busy}>
          {t("admin.venuesEditCancel")}
        </button>
      </div>
    </form>
  );
}

export function businessRuleTitle(code: string): string {
  const meta = RULE_META[code];
  return meta ? `${code}: ${t(meta.titleKey)}` : code;
}

export function businessRuleSummary(code: string, value: unknown): string {
  return summarize(code, value);
}
