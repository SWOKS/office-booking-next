import { useSyncExternalStore } from "react";
import { auth } from "./auth";

export function useAuth() {
  return useSyncExternalStore(auth.subscribe, auth.getSnapshot);
}
