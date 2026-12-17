import { useId, useState } from "react";
import { t } from "@lcc/i18n";

type Props = {
  label: string;
  accept?: string;
  disabled?: boolean;
  hint?: string;
  /** Called with the first selected file (or null if cleared by re-pick of empty). */
  onFile?: (file: File | null) => void;
  /** Called with the native FileList when callers still expect files. */
  onFiles?: (files: FileList | null) => void;
};

export function AdminFileField({
  label,
  accept,
  disabled,
  hint,
  onFile,
  onFiles,
}: Props) {
  const inputId = useId();
  const [name, setName] = useState<string | null>(null);

  return (
    <div className="admin-field admin-filefield">
      <label htmlFor={inputId}>{label}</label>
      <div
        className={
          disabled ? "admin-filefield__box is-disabled" : "admin-filefield__box"
        }
      >
        <input
          id={inputId}
          className="admin-filefield__input"
          type="file"
          accept={accept}
          disabled={disabled}
          onChange={(e) => {
            const files = e.target.files;
            const file = files?.[0] ?? null;
            setName(file?.name ?? null);
            onFiles?.(files);
            onFile?.(file);
          }}
        />
        <span className="admin-filefield__action">{t("admin.fileChoose")}</span>
        <span className="admin-filefield__name" data-empty={name ? undefined : ""}>
          {name ?? t("admin.fileEmpty")}
        </span>
      </div>
      {hint ? <span className="muted">{hint}</span> : null}
    </div>
  );
}
