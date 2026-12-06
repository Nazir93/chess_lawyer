import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { t } from "@lcc/i18n";
import { Button } from "./primitives.js";

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body?: string;
  onConfirm: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="lcc-sheet-overlay" />
        <Dialog.Content className="lcc-dialog">
          <Dialog.Title className="lcc-state__title">{title}</Dialog.Title>
          {body ? (
            <Dialog.Description className="lcc-state__body">{body}</Dialog.Description>
          ) : null}
          <div className="lcc-dialog__actions">
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              {t("dialog.cancel")}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                onConfirm();
                onOpenChange(false);
              }}
            >
              {t("dialog.confirm")}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function FilterSheet({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="lcc-sheet-overlay" />
        <Dialog.Content className="lcc-sheet" aria-describedby={undefined}>
          <Dialog.Title className="lcc-state__title">{title}</Dialog.Title>
          <div style={{ marginTop: 16 }}>{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
