"use client";

import { useState, type ReactNode } from "react";
import { Button } from "./button";
import { Modal } from "./modal";

export function ConfirmButton({
  children,
  title,
  message,
  confirmLabel = "Confirm",
  onConfirm,
  variant = "danger",
  buttonVariant = "outline",
  size = "md",
  icon,
  disabled,
  className,
}: {
  children: ReactNode;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  onConfirm: () => Promise<boolean | void>;
  variant?: "danger" | "primary";
  buttonVariant?: "outline" | "ghost" | "danger" | "secondary" | "primary";
  size?: "sm" | "md";
  icon?: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <>
      <Button variant={buttonVariant} size={size} icon={icon} onClick={() => setOpen(true)} disabled={disabled} className={className}>
        {children}
      </Button>
      <Modal open={open} onClose={() => !busy && setOpen(false)} title={title} size="sm">
        <div className="text-sm text-muted">{message}</div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={variant}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              const result = await onConfirm();
              setBusy(false);
              if (result !== false) setOpen(false);
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </Modal>
    </>
  );
}
