import React, { Children, cloneElement, isValidElement } from "react";
import { createRoot } from "react-dom/client";
import { IntlProvider } from "use-intl";
import { Toaster } from "sonner";
import HomePage from "../../src/app/page";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Library, Listing, Detail, detailURL } from "./library";
import { BotDirectory, CatalogDirectory } from './directories';
import { PromptmastersContent } from '@/components/promptmasters/promptmasters-content';
import { loadIdentity } from './identity';
import { DiscoveryPrompts } from './home';
import {TaxonomyPage} from './taxonomy';
import SelfHosting from '../../src/app/docs/self-hosting/page';
import Presentation from '../../src/app/presentation/page';
import Guide from '../../src/app/how-to-write-effective-prompts/page';
import {includePublications,PublicPage} from './public-page';
import {PrivatePage} from './private-page';
import { CollectionPage } from './collection';
import strings from "../en.json";

// The homepage uses a raw.githubusercontent.com video literal; resolve that one
// bundled upstream asset locally, without modifying the upstream component.
function localMedia(n) {
  if (!isValidElement(n)) return n;
  const props = {};
  if (
    n.type === "source" &&
    n.props.src?.endsWith("/public/animation_compressed.mp4")
  )
    props.src = "/animation_compressed.mp4";
  if (
    n.type === "video" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    props.autoPlay = false;
  return n.props.children
    ? cloneElement(
        n,
        props,
        Array.isArray(n.props.children)
          ? Children.map(n.props.children, localMedia)
          : localMedia(n.props.children)
      )
    : cloneElement(n, props);
}
async function read(url) {
  const r = await fetch(url);
  if (!r.ok) throw Error("Load failed");
  return r.json();
}
async function main() {
  const lang = localStorage.getItem("prompt-language") || "en";
  const locale = /^[a-z]{2}$/.test(lang) ? lang : "en";
  const [catalog, messages] = await Promise.all([
    read("/data/catalog.json").then(includePublications),
    read(`/i18n/${locale}.json`).catch(() => read("/i18n/en.json")),
    loadIdentity(),
  ]);
  document.documentElement.lang = locale;
  document.documentElement.dir = ["ar", "fa", "he"].includes(locale)
    ? "rtl"
    : "ltr";
  document.documentElement.classList.toggle(
    "dark",
    localStorage.getItem("prompt-theme") === "dark"
  );
  window.holmMessages = messages;
  const path = location.pathname.replace(/\/$/, "");
  let page;
  if (!path) {
    const legacy = /^#p=([a-f0-9]{24})$/.exec(location.hash);
    if (legacy) {
      const row = catalog.entries.find((p) => p.id === legacy[1]);
      if (row) {
        location.replace(detailURL(row));
        return;
      }
    }
    page = localMedia(await HomePage());
  } else if (path === "/prompts") page = <Listing />;
  else if(/^\/prompts\/pub[a-f0-9]{32}$/.test(path)) page=<PublicPage id={path.slice(9)} catalog={catalog}/>;
  else if(path==='/me/prompts'||path==='/prompts/new'||/^\/prompts\/pvt[a-f0-9]{32}(?:\/edit)?$/.test(path)) page=<PrivatePage path={path}/>;
  else if (path === '/discover') page=<div className="flex flex-col"><h1 className="sr-only">Discover AI Prompts</h1><DiscoveryPrompts/></div>;
  else if (path === '/collection') page=<CollectionPage/>;
  else if (path === '/bots' || path.startsWith('/bots/')) {
    const [bots,teams]=await Promise.all(['bots','teams'].map(k=>read(`/data/directories/${k}.json`)));
    page=<BotDirectory path={path} bots={bots} teams={teams}/>;
  } else if(path==='/feed'||/^\/(categories|tags)(?:\/[^/]+)?$/.test(path))page=<TaxonomyPage path={path}/>;
  else if(path==='/docs/self-hosting')page=await SelfHosting();
  else if(path==='/presentation')page=<Presentation/>;
  else if(path==='/how-to-write-effective-prompts')page=await Guide();
  else if (['/skills','/taste'].includes(path) || /^\/@[^/]+$/.test(path)) page=<CatalogDirectory path={path}/>;
  else if (path === '/promptmasters') page=<><PromptmastersContent translations={messages.promptmasters}/><p className="container py-4 text-muted-foreground">Rankings from the packaged public snapshot, not votes on this instance.</p></>;
  else {
    const row = catalog.entries.find((p) => detailURL(p) === path);
    page = row ? (
      <Detail p={row} />
    ) : (
      <div className="container py-8">
        <h1>{strings.notFound}</h1>
        <p>This page is missing or not yet available on this Holm instance.</p>
        <a href="/prompts/">{messages.prompts.title}</a>
      </div>
    );
    if (row) document.title = `${row.title} · prompts.chat`;
  }
  createRoot(document.getElementById("root")).render(
    <IntlProvider locale={locale} messages={messages} timeZone="UTC">
      <Library.Provider value={catalog}>
        <div className="min-h-screen flex flex-col">
          <Header authProvider="credentials" allowRegistration={false} />
          <main className="flex-1">{page}</main>
          <Footer />
        </div>
        <Toaster />
      </Library.Provider>
    </IntlProvider>
  );
}
main().catch((e) => {
  console.error("Guest UI initialization failed:", e.message);
  const el = document.getElementById("root");
  el.replaceChildren(document.createTextNode(strings.failed + " "));
  const retry = document.createElement("button");
  retry.textContent = strings.retry;
  retry.onclick = () => location.reload();
  el.append(retry);
});
