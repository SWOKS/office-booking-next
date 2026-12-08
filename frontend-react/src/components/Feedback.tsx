import { ArrowClockwiseIcon, CheckCircleIcon, InfoIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

export function Feedback({ children, kind = "error" }: { children: ReactNode; kind?: "error" | "success" }) {
  const Icon = kind === "success" ? CheckCircleIcon : InfoIcon;

  return (
    <div className={`feedback feedback-${kind}`} role={kind === "error" ? "alert" : "status"}>
      <Icon aria-hidden="true" size={20} />
      <div>{children}</div>
    </div>
  );
}

export function LoadState({
  title,
  description,
  action,
  loading = false,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  loading?: boolean;
}) {
  return (
    <div className="load-state" role="status" aria-busy={loading}>
      {loading && <span className="spinner" aria-hidden="true" />}
      <p className="load-title">{title}</p>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function RetryButton({ retry }: { retry: () => void }) {
  return (
    <button className="button button-outline" onClick={retry} type="button">
      <ArrowClockwiseIcon size={18} aria-hidden="true" /> Повторить
    </button>
  );
}
