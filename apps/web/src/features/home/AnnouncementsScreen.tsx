import { useEffect, useState } from "react";
import { t, formatDateTime } from "@lcc/i18n";
import { AppHeader, EmptyState } from "@lcc/ui";
import { getAnnouncement, listAnnouncements } from "./announcements-api.js";

type Props = {
  announcementId?: string;
  onBack: () => void;
  onBell?: () => void;
  unreadCount?: number;
};

export function AnnouncementsScreen({
  announcementId,
  onBack,
  onBell,
  unreadCount = 0,
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<
    Array<{
      id: string;
      title: string;
      bodyPreview: string;
      publishedAt: string;
    }>
  >([]);
  const [detail, setDetail] = useState<{
    id: string;
    title: string;
    body: string;
    publishedAt: string;
  } | null>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    void (async () => {
      setError(null);
      setGone(false);
      if (announcementId) {
        const res = await getAnnouncement(announcementId);
        if (!res.ok) {
          if (res.status === 404) setGone(true);
          else setError(t("states.errorBody"));
          return;
        }
        setDetail(res.data);
        return;
      }
      const res = await listAnnouncements();
      if (!res.ok) {
        setError(t("states.errorBody"));
        return;
      }
      setItems(res.data.items);
    })();
  }, [announcementId]);

  return (
    <div className="app-shell">
      <AppHeader
        title={detail ? detail.title : t("home.announcementsTitle")}
        onBack={onBack}
        onBell={onBell}
        unreadCount={unreadCount}
      />
      {error ? <p className="error">{error}</p> : null}
      {gone ? (
        <EmptyState
          title={t("home.announcementGoneTitle")}
          body={t("home.announcementGoneBody")}
        />
      ) : null}
      {detail ? (
        <article>
          <p className="muted">{formatDateTime(detail.publishedAt)}</p>
          <pre className="announcement-body">{detail.body}</pre>
        </article>
      ) : null}
      {!announcementId && !error ? (
        items.length === 0 ? (
          <EmptyState
            title={t("home.announcementsTitle")}
            body={t("home.announcementsEmpty")}
          />
        ) : (
          <ul className="event-list">
            {items.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className="linkish"
                  onClick={() => {
                    void getAnnouncement(row.id).then((res) => {
                      if (res.ok) setDetail(res.data);
                      else if (res.status === 404) setGone(true);
                    });
                  }}
                >
                  <strong>{row.title}</strong>
                  <span className="muted">
                    {" · "}
                    {formatDateTime(row.publishedAt)}
                  </span>
                  <p>{row.bodyPreview}</p>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}
