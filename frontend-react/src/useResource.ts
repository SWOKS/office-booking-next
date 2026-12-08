import { useEffect, useState } from "react";

type Resource<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; error: unknown };

export function useResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [resource, setResource] = useState<Resource<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal).then((data) => {
      if (!controller.signal.aborted) setResource({ status: "ready", data });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setResource({ status: "error", error });
    });
    return () => controller.abort();
  }, [attempt, load]);

  function retry() {
    setResource({ status: "loading" });
    setAttempt((value) => value + 1);
  }

  return { resource, retry };
}
