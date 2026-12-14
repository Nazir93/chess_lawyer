import type { ReactNode } from "react";
import { BrandMark } from "@lcc/ui";
import { t } from "@lcc/i18n";

/** Shared A01 chrome: emerald brand plane + ivory form plane. */
export function AuthFrame({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children: ReactNode;
}) {
  return (
    <div className="admin-auth-stage">
      <aside className="admin-auth-hero" aria-hidden="true">
        <div className="admin-auth-hero__glow" />
        <div className="admin-auth-hero__board" />
        <div className="admin-auth-hero__content">
          <BrandMark />
          <p className="admin-auth-hero__eyebrow">{t("brand.meta")}</p>
          <p className="admin-auth-hero__name">{t("brand.name")}</p>
        </div>
      </aside>
      <main className="admin-auth-panel-wrap">
        <div className="admin-auth-card admin-auth-card--enter">
          <p className="eyebrow">{t("admin.title")}</p>
          <h1>{title}</h1>
          {body ? <p className="muted admin-auth-card__body">{body}</p> : null}
          {children}
        </div>
      </main>
    </div>
  );
}
