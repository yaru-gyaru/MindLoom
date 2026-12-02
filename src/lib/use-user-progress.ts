"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export type ProgressLoadState = "loading" | "guest" | "member" | "error";

export function useUserProgress() {
  const [status, setStatus] = useState<ProgressLoadState>("loading");
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const refresh = useCallback(async () => {
    setStatus("loading");
    try {
      const response = await fetch("/api/progress", { cache: "no-store", credentials: "same-origin" });
      if (response.status === 401) {
        setCompletedIds([]);
        setStatus("guest");
        return;
      }
      if (!response.ok) throw new Error("Не удалось загрузить прогресс.");
      const data = await response.json() as { completed?: unknown };
      setCompletedIds(Array.isArray(data.completed) ? data.completed.filter((item): item is string => typeof item === "string") : []);
      setStatus("member");
    } catch {
      setCompletedIds([]);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void refresh();
    window.addEventListener("mindloom-progress-change", refresh);
    window.addEventListener("mindloom-auth-change", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("mindloom-progress-change", refresh);
      window.removeEventListener("mindloom-auth-change", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  const completed = useMemo(() => new Set(completedIds), [completedIds]);
  return { status, completed, refresh };
}
