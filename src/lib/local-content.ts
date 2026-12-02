"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { defaultCourses, type CourseConfig } from "@/lib/roadmap-courses";

export type CourseEntry = CourseConfig & { id: string; isCustom: boolean; updatedAt?: number };
export type SiteSection = { title: string; body: string };
export type SiteEntry = {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  sections: SiteSection[];
  createdAt: number;
  updatedAt: number;
};

type SavedCourse = { id: string; config: CourseConfig; createdAt: number; updatedAt: number };
type RemoteCourse = { id: string; content: CourseConfig; updated_at: string };
const coursesKey = "mindloom-local-courses-v1";
const savedCoursesKey = "mindloom-saved-courses-v2";
const sitesKey = "mindloom-local-sites-v1";
const changeEvent = "mindloom-content-change";
let courseSyncAt = 0;
let courseSyncPromise: Promise<void> | null = null;

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(changeEvent, onChange);
  };
}

function readRaw(key: string) {
  try { return window.localStorage.getItem(key) ?? "[]"; } catch { return "[]"; }
}

function parseList<T>(raw: string): T[] {
  try { const value: unknown = JSON.parse(raw); return Array.isArray(value) ? value as T[] : []; } catch { return []; }
}

async function syncCoursesFromServer(force = false) {
  if (typeof window === "undefined") return;
  if (courseSyncPromise) return courseSyncPromise;
  if (!force && Date.now() - courseSyncAt < 30_000) return;

  courseSyncPromise = (async () => {
    const response = await fetch("/api/course-content", { cache: "no-store" });
    if (!response.ok) throw new Error("Course content sync failed");
    const result = await response.json() as { courses?: RemoteCourse[] };
    const remoteCourses = Array.isArray(result.courses) ? result.courses : [];
    const saved = parseList<SavedCourse>(readRaw(coursesKey));
    const savedById = new Map(saved.map((item) => [item.id, item]));
    const remote = remoteCourses
      .filter((item) => item && typeof item.id === "string" && item.content && Array.isArray(item.content.topics))
      .map((item) => {
        const prior = savedById.get(item.id);
        return {
          id: item.id,
          config: item.content,
          createdAt: prior?.createdAt ?? Date.now(),
          updatedAt: Date.parse(item.updated_at) || Date.now(),
        };
      });
    const remoteIds = new Set(remote.map((item) => item.id));
    const localOnly = saved.filter((item) => !remoteIds.has(item.id));
    window.localStorage.setItem(coursesKey, JSON.stringify([...remote, ...localOnly]));
    courseSyncAt = Date.now();
    window.dispatchEvent(new Event(changeEvent));
  })().catch((error) => {
    console.warn("Could not refresh shared course content", error);
  }).finally(() => { courseSyncPromise = null; });

  return courseSyncPromise;
}

export function useClientReady() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}

export function useCourseCatalog(): CourseEntry[] {
  useEffect(() => {
    void syncCoursesFromServer();
    const refresh = () => { void syncCoursesFromServer(true); };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  const raw = useSyncExternalStore(subscribe, () => readRaw(coursesKey), () => "[]");
  return useMemo(() => {
    const saved = parseList<SavedCourse>(raw).filter((item) => item && typeof item.id === "string" && item.config && Array.isArray(item.config.topics) && item.config.topics.length > 0);
    const custom = saved.filter((item) => !(item.id in defaultCourses)).sort((a, b) => b.createdAt - a.createdAt).map((item) => ({ ...item.config, id: item.id, isCustom: true, updatedAt: item.updatedAt }));
    const defaults = Object.entries(defaultCourses).map(([id, config]) => {
      const override = saved.find((item) => item.id === id);
      const isOldSystemCurriculum = id === "system"
        && override?.config.topics.length === 25
        && override.config.topics[0]?.title === "Базовые принципы";
      const migratedSystem = isOldSystemCurriculum
        ? { ...config, completed: 0 }
        : undefined;
      return { ...(migratedSystem ?? override?.config ?? config), id, isCustom: false, updatedAt: override?.updatedAt };
    });
    return [...custom, ...defaults];
  }, [raw]);
}

export function useSavedCourseIds(scope: string): string[] {
  const key = `${savedCoursesKey}:${scope}`;
  const raw = useSyncExternalStore(subscribe, () => readRaw(key), () => "[]");
  return useMemo(() => parseList<string>(raw).filter((id) => typeof id === "string"), [raw]);
}

export function toggleSavedCourse(id: string, scope: string) {
  const key = `${savedCoursesKey}:${scope}`;
  const saved = parseList<string>(readRaw(key));
  const next = saved.includes(id) ? saved.filter((item) => item !== id) : [id, ...saved];
  window.localStorage.setItem(key, JSON.stringify(next));
  window.dispatchEvent(new Event(changeEvent));
}

export function saveCourse(id: string, config: CourseConfig) {
  const saved = parseList<SavedCourse>(readRaw(coursesKey));
  const existing = saved.find((item) => item.id === id);
  const now = Date.now();
  const next = [{ id, config, createdAt: existing?.createdAt ?? now, updatedAt: now }, ...saved.filter((item) => item.id !== id)];
  window.localStorage.setItem(coursesKey, JSON.stringify(next));
  window.dispatchEvent(new Event(changeEvent));
}

export function courseHref(id: string) {
  return id === "system" ? "/roadmap" : `/roadmap/${encodeURIComponent(id)}`;
}

export function useSiteCatalog(): SiteEntry[] {
  const raw = useSyncExternalStore(subscribe, () => readRaw(sitesKey), () => "[]");
  return useMemo(() => parseList<SiteEntry>(raw).filter((site) => site && typeof site.id === "string" && Array.isArray(site.sections)).sort((a, b) => b.createdAt - a.createdAt), [raw]);
}

export function saveSite(site: SiteEntry) {
  const saved = parseList<SiteEntry>(readRaw(sitesKey));
  window.localStorage.setItem(sitesKey, JSON.stringify([site, ...saved.filter((item) => item.id !== site.id)]));
  window.dispatchEvent(new Event(changeEvent));
}
