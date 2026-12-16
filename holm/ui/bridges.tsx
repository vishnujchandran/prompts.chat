// Build-only bridges for framework APIs used by the upstream guest components.
import React, { forwardRef, MouseEvent, useSyncExternalStore } from "react";
import { createTranslator } from "use-intl/core";
import { identity, sessionData } from './identity';
export {signOut} from './identity';
import config from "../../prompts.config";

export function defineConfig(x) {
  return x;
}
export const auth = async () => sessionData();
export const useSession = () => ({ data:sessionData(), status:identity?.member?'authenticated':identity?'unauthenticated':'loading' });
const branding={...config.branding,name:'Prompt Library',useCloneBranding:true,chromeExtensionUrl:undefined,appStoreUrl:undefined};
export const useBranding=()=>branding;
const headerBranding = { ...branding, name: config.branding.name };
export const useHeaderBranding = () => headerBranding;
export const getConfig=async()=>({...config,branding,
  auth:{provider:'holm',allowRegistration:false},features:{...config.features,aiGeneration:false,aiSearch:false},
  homepage:{...config.homepage,useCloneBranding:true,achievements:{enabled:false},sponsors:{enabled:false}}
});
export const Schoolbell = () => ({ className: "font-display" });
export const getTranslations = async (namespace) =>
  createTranslator({
    locale: document.documentElement.lang,
    messages: window.holmMessages,
    namespace,
  });
export const setLocale = (code) => {
  localStorage.setItem("prompt-language", code);
  location.reload();
};
const themeListener = (f) => {
  window.addEventListener("theme-change", f);
  return () => window.removeEventListener("theme-change", f);
};
export function useTheme() {
  return {
    theme: useSyncExternalStore(themeListener, () =>
      document.documentElement.classList.contains("dark") ? "dark" : "light"
    ),
    setTheme: (t) => {
      document.documentElement.classList.toggle("dark", t === "dark");
      localStorage.setItem("prompt-theme", t);
      window.dispatchEvent(new Event("theme-change"));
    },
  };
}
const onRoute = (f) => {
  window.addEventListener("popstate", f);
  window.addEventListener("route-change", f);
  return () => {
    window.removeEventListener("popstate", f);
    window.removeEventListener("route-change", f);
  };
};
export const usePathname = () => useSyncExternalStore(onRoute, () => location.pathname.replace(/\/$/, "") || "/");
export function destination(href) {
  if (typeof href !== "string") return href;
  const u = new URL(href, location.href);
  if (![location.origin, "https://prompts.chat", "https://www.prompts.chat"].includes(u.origin)) return href;
  if(/^\?page=\d+$/.test(href)&&location.pathname.startsWith('/categories/')){
    const query=new URLSearchParams(location.search);query.set('page',u.searchParams.get('page')!);return u.pathname+'?'+query;
  }
  return u.pathname + u.search + u.hash;
}
const onQuery = (f) => {
  window.addEventListener("popstate", f);
  window.addEventListener("query-change", f);
  return () => {
    window.removeEventListener("popstate", f);
    window.removeEventListener("query-change", f);
  };
};
export const useSearchParams = () =>
  new URLSearchParams(useSyncExternalStore(onQuery, () => location.search));
export const useRouter = () => ({
  back:()=>history.back(),refresh:()=>{},
  push: (href) => navigate(href),
});
export function navigate(href) {
  const dest = destination(href);
  if (/^https?:\/\//.test(String(dest))) location.assign(dest);
  else if (location.pathname + location.search + location.hash !== dest) {
    history.pushState(null, "", dest);
    window.dispatchEvent(new Event("route-change"));
    window.dispatchEvent(new Event("query-change"));
  }
}
export const Link = forwardRef(function Link(
  { href, prefetch, children, onClick, target, ...props },
  ref
) {
  const isAuth = href === '/login' || href === '/register';
  if (isAuth && !identity?.login) return <span {...props} aria-disabled="true" title={identity?.preview?'Sign-in requires a Holm node':'Account service unavailable'}>{children}</span>;
  const dest = isAuth ? identity!.login : destination(href);
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || target || isAuth) return;
    const u = new URL(String(dest), location.href);
    if (u.origin !== location.origin) return;
    event.preventDefault();
    navigate(u.pathname + u.search + u.hash);
  };
  return (
    <a
      {...props}
      href={dest}
      ref={ref}
      target={target}
      onClick={handleClick}

    >
      {children}
    </a>
  );
});
export const Image = ({ priority, unoptimized, fill, quality, ...p }) =>
  typeof p.src === "string" &&
  p.src.startsWith("/") &&
  !p.src.startsWith("//") ? (
    <img {...p} />
  ) : (
    <span className={p.className} role="img" aria-label={p.alt}>
      {p.alt?.slice(0, 1)}
    </span>
  );
// The guest preview sends no analytics. No authenticated components are mounted.
const silent = new Proxy({}, { get: () => () => {} });
export const analyticsSearch = silent,
  analyticsAuth = silent,
  analyticsSettings = silent,
  analyticsExternal = silent,
  analyticsPrompt = silent,
  analyticsCategory = silent,
  analyticsBot = silent,
  analyticsSponsor = silent,
  analyticsMcp = silent;
export const NotificationBell = () => null,
  CreateMenu = () => null,
  WebsiteStructuredData = () => null;
export const useActionButton = () => null,
  PinButton = () => null,
  ActionButtonTrigger = () => null,
  InjectedActionButton = () => null;
// Not part of the TEXT / STRUCTURED / IMAGE catalog snapshot.
export const BotCard = () => null,
  promptToBotCardData = (p) => p,
  AudioPlayer = () => null,
  CodeEditor = () => null;
// No translation service, version history, or download API is advertised in guest mode.
export const TranslateButton = () => null,
  DownloadPromptDropdown = () => null;
export const buildPageMetadata = () => ({});
