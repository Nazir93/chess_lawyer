import { t } from "@lcc/i18n";
import { Button } from "./primitives.js";

function StateBlock({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="lcc-state" role="status">
      <h2 className="lcc-state__title">{title}</h2>
      <p className="lcc-state__body">{body}</p>
      {action ? (
        <Button variant="primary" onClick={action.onClick}>
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, body }: { title?: string; body?: string } = {}) {
  return (
    <StateBlock
      title={title ?? t("states.emptyTitle")}
      body={body ?? t("states.emptyBody")}
    />
  );
}

export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  return (
    <StateBlock
      title={t("states.errorTitle")}
      body={t("states.errorBody")}
      action={onRetry ? { label: t("actions.retry"), onClick: onRetry } : undefined}
    />
  );
}

export function OfflineState() {
  return <StateBlock title={t("states.offlineTitle")} body={t("states.offlineBody")} />;
}

export function SuspendedState() {
  return (
    <StateBlock title={t("states.suspendedTitle")} body={t("states.suspendedBody")} />
  );
}

export function SessionEndedState({ onSignIn }: { onSignIn?: () => void }) {
  return (
    <StateBlock
      title={t("states.sessionTitle")}
      body={t("states.sessionBody")}
      action={onSignIn ? { label: t("actions.signIn"), onClick: onSignIn } : undefined}
    />
  );
}

export function UpdateRequiredState({ onUpdate }: { onUpdate?: () => void }) {
  return (
    <StateBlock
      title={t("states.updateTitle")}
      body={t("states.updateBody")}
      action={onUpdate ? { label: t("actions.update"), onClick: onUpdate } : undefined}
    />
  );
}
