import { useRegisterSW } from "virtual:pwa-register/react";
import { t } from "@lcc/i18n";
import { Button, EmptyState } from "@lcc/ui";

/** Soft update prompt when a new service worker is waiting (AC-7). */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div className="shell" role="status">
      <EmptyState title={t("states.updateTitle")} body={t("states.updateBody")} />
      <Button
        type="button"
        onClick={() => {
          void updateServiceWorker(true);
          setNeedRefresh(false);
        }}
      >
        {t("actions.update")}
      </Button>
    </div>
  );
}
