"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon, PixelMark } from "./icons";
import { NotificationCenter } from "./notification-center";

type Section = "home" | "my-courses" | "catalog" | "roadmap" | "review" | "results" | "profile" | "admin";
const nav = [
  { href: "/", label: "Обзор", icon: "grid", id: "home" },
  { href: "/my-courses", label: "Мои курсы", icon: "book", id: "my-courses" },
  { href: "/catalog", label: "Каталог курсов", icon: "search", id: "catalog" },
  { href: "/roadmap", label: "Карта знаний", icon: "map", id: "roadmap" },
  { href: "/review", label: "Повторение", icon: "flame", id: "review" },
  { href: "/results", label: "Результаты", icon: "target", id: "results" },
  { href: "/admin", label: "Админ-панель", icon: "sliders", id: "admin" },
  { href: "/profile", label: "Профиль", icon: "user", id: "profile" },
] as const;

type DemoRole = "user" | "guest" | "admin";
type AuthUser = { email: string; displayName: string; role: "user" | "admin" };
type AuthSnapshot = { loaded: boolean; user: AuthUser | null };
let authSnapshot: AuthSnapshot = { loaded: false, user: null };
const serverAuthSnapshot: AuthSnapshot = { loaded: false, user: null };
const authListeners = new Set<() => void>();
let authRequestId = 0;

function subscribeAuth(onChange: () => void) { authListeners.add(onChange); return () => authListeners.delete(onChange); }
function updateAuth(snapshot: AuthSnapshot) {
  authRequestId += 1;
  authSnapshot = snapshot;
  authListeners.forEach((listener) => listener());
}
function updateAuthFromRequest(requestId: number, snapshot: AuthSnapshot) {
  if (requestId !== authRequestId) return;
  authSnapshot = snapshot;
  authListeners.forEach((listener) => listener());
}
function getAuthSnapshot() { return authSnapshot; }
function getServerAuthSnapshot() { return serverAuthSnapshot; }
function useAuthSnapshot() { return useSyncExternalStore(subscribeAuth, getAuthSnapshot, getServerAuthSnapshot); }
export function useAuthRole(): DemoRole {
  const auth = useAuthSnapshot();
  return auth.user?.role ?? "guest";
}

function canViewSection(role: DemoRole, section: Section) {
  // The administrator account is for platform management, not for learning as
  // another account. Keep its workspace limited to the admin area and profile.
  if (role === "admin") return section === "admin" || section === "profile";
  if (section === "admin") return false;
  return role === "user" || section === "home" || section === "roadmap" || section === "catalog";
}

export function MemberOnly({ children }: { children: React.ReactNode }) {
  const auth = useAuthSnapshot();
  const role = auth.user?.role ?? "guest";
  if (!auth.loaded) return <div className="rounded-2xl border border-[#344360] bg-[#10182c] p-5 text-sm text-[#a7b7d0]">Проверяем вход в аккаунт…</div>;
  return role === "guest" ? <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600"><p>Войдите или зарегистрируйтесь, чтобы сохранить прогресс и открыть этот раздел.</p><div className="mt-3 flex gap-3"><Link href="/login" className="font-semibold text-[#6258f4]">Войти</Link><Link href="/register" className="font-semibold text-[#6258f4]">Создать аккаунт</Link></div></div> : children;
}

export function HomeContentGrid({ children }: { children: React.ReactNode }) {
  const role = useAuthRole();
  return <div className={`mt-8 grid gap-6 ${role === "guest" ? "" : "xl:grid-cols-[minmax(0,1fr)_300px]"}`}>{children}</div>;
}

function AccountMenu({ user, onLogout }: { user: AuthUser | null; onLogout: () => void }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_18px_45px_rgba(26,31,68,0.18)]">{user ? <><p className="px-2 py-2 text-sm font-semibold text-slate-800">{user.displayName}</p><p className="px-2 pb-3 text-xs text-slate-500">{user.email}</p><Link href="/profile" className="block rounded-lg px-2 py-2 text-sm text-slate-700 hover:bg-slate-50">Профиль</Link>{user.role === "admin" && <a href="/admin" className="block rounded-lg px-2 py-2 text-sm font-semibold text-[#5147d7] hover:bg-slate-50">Админ-панель</a>}<button type="button" onClick={onLogout} className="mt-1 w-full rounded-lg px-2 py-2 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50">Выйти</button></> : <><p className="px-2 py-2 text-sm text-slate-600">Вы не вошли в аккаунт</p><Link href="/login" className="block rounded-lg px-2 py-2 text-sm font-semibold text-[#5147d7] hover:bg-slate-50">Войти</Link><Link href="/register" className="block rounded-lg px-2 py-2 text-sm font-semibold text-[#5147d7] hover:bg-slate-50">Регистрация</Link></>}</div>;
}

export function AppShell({ active, children }: { active: Section; children: React.ReactNode }) {
  const router = useRouter();
  const role = useAuthRole();
  const auth = useAuthSnapshot();
  const [accountOpen, setAccountOpen] = useState(false);
  const accountName = auth.user?.displayName ?? "Гость";
  const initials = auth.user?.displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() ?? "Г";
  const visibleNav = nav.filter((item) => canViewSection(role, item.id));

  useEffect(() => {
    const refreshAuth = () => {
      const requestId = ++authRequestId;
      void fetch("/api/auth/me", { cache: "no-store", credentials: "same-origin" })
        .then((response) => response.json())
        .then((data: { user: AuthUser | null }) => updateAuthFromRequest(requestId, { loaded: true, user: data.user }))
        .catch(() => updateAuthFromRequest(requestId, { loaded: true, user: null }));
    };
    refreshAuth();
    window.addEventListener("mindloom-auth-change", refreshAuth);
    return () => window.removeEventListener("mindloom-auth-change", refreshAuth);
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    updateAuth({ loaded: true, user: null });
    setAccountOpen(false);
    router.push("/");
  }

  return (
    <div className="site-shell min-h-screen text-slate-100">
      <header className="site-topbar">
        <Link href="/" className="site-brand" aria-label="MindLoom — на главную">
          <span className="site-brand-mark"><PixelMark /></span>
          <span className="site-brand-word">mind<span>loom</span></span>
        </Link>
        <nav aria-label="Основная навигация" className="site-main-nav">
          {visibleNav.map((item) => item.id === "admin" ? <a key={item.id} href={item.href} aria-current={active === item.id ? "page" : undefined} className="site-nav-link">
            <Icon name={item.icon} size={17} /><span>{item.label}</span>
          </a> : <Link key={item.id} href={item.href} aria-current={active === item.id ? "page" : undefined} className="site-nav-link">
            <Icon name={item.icon} size={17} /><span>{item.label}</span>
          </Link>)}
        </nav>
        <div className="site-topbar-tools">

          <NotificationCenter enabled={Boolean(auth.user)} />
          <div className="relative">
            <button type="button" onClick={() => setAccountOpen(!accountOpen)} aria-label={`Аккаунт: ${accountName}`} aria-expanded={accountOpen} className="site-account-button">{initials}</button>
            {accountOpen && <div className="absolute right-0 top-12 z-30 w-60"><AccountMenu user={auth.user} onLogout={logout} /></div>}
          </div>
        </div>
      </header>
      <div id="main-content" className="site-content">
        {!auth.loaded ? <div className="mx-auto max-w-xl rounded-2xl border border-[#344360] bg-[#10182c] p-6 text-center text-[#a7b7d0]">Проверяем вход в аккаунт…</div> : canViewSection(role, active) ? children : <div className="mx-auto max-w-xl rounded-[24px] border border-[#344360] bg-[#10182c] p-7 text-center shadow-[4px_4px_0_#030611] sm:p-10"><span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-[#17223b] text-[#70e6ff]"><Icon name="lock" size={23} /></span><h1 className="mt-5 text-2xl font-bold text-[#edf4ff]">Раздел недоступен</h1><p className="mt-3 text-sm leading-6 text-[#a7b7d0]">{role === "admin" ? "Администраторская учётная запись предназначена для управления платформой. Учебные курсы и прогресс доступны в пользовательском аккаунте." : "Войдите в аккаунт, чтобы открыть этот раздел."}</p><div className="mt-6 flex flex-wrap justify-center gap-3">{role === "admin" ? <><Link href="/admin" className="rounded-xl bg-[#087f9a] px-4 py-2.5 text-sm font-semibold text-white">Админ-панель</Link><Link href="/profile" className="rounded-xl border border-[#344360] px-4 py-2.5 text-sm font-semibold text-[#cbd5e1]">Профиль</Link></> : <><Link href="/login" className="rounded-xl bg-[#7166f6] px-4 py-2.5 text-sm font-semibold text-white">Войти</Link><Link href="/register" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Создать аккаунт</Link></>}</div></div>}
      </div>
    </div>
  );
}

