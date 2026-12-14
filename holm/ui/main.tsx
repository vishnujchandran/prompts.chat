import React, { Children, cloneElement, isValidElement } from "react";
import { createRoot } from "react-dom/client";
import { IntlProvider } from "use-intl";
import { Toaster } from "sonner";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Library, Listing, Detail, detailURL } from "./library";
import {SkillsIndex} from './listing-pages';
import {PagePending} from './page-placeholder';
import {HolmApiDocs} from './api-docs';
import {HolmPrivacyPage, HolmTermsPage} from './legal-pages';
import {HolmSettingsPage} from './settings-page';
const LocalBotPage=React.lazy(()=>import('./editor-routes').then(m=>({default:m.LocalBotPage})));
const PrivatePage=React.lazy(()=>import('./editor-routes').then(m=>({default:m.PrivatePage})));
const ReviewPage=React.lazy(()=>import('./editor-routes').then(m=>({default:m.ReviewPage})));
const Presentation=React.lazy(()=>import('./reference-routes').then(m=>({default:m.Presentation})));
import {BotDirectory, CatalogDirectory} from './directories';
import { PromptmastersContent } from '@/components/promptmasters/promptmasters-content';
import {routeData} from './route-data';
import { DiscoveryPrompts } from './home';
import {TaxonomyPage} from './taxonomy';
import {PublicPage} from './public-page';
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
declare const __COMMUNITY_CATALOG__: boolean;
async function main() {
  const lang = localStorage.getItem("prompt-language") || "en";
  const locale = /^[a-z]{2}$/.test(lang) ? lang : "en";
  const path=location.pathname.replace(/\/$/,'');
  const homeView=path===''?import('../../src/app/page'):null;
  const {catalog,messages,bots,teams,localTeams}=await routeData(path,locale);
  document.documentElement.lang = locale;
  document.documentElement.dir = ["ar", "fa", "he"].includes(locale)
    ? "rtl"
    : "ltr";
  document.documentElement.classList.toggle(
    "dark",
    localStorage.getItem("prompt-theme") === "dark"
  );
  window.holmMessages = messages;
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
    page = localMedia(await (await homeView!).default());
  } else if (path === "/prompts") page = <Listing />;
  else if(/^\/prompts\/pub[a-f0-9]{32}\/changes\/(?:new|cr[a-f0-9]{32})$/.test(path))page=<ReviewPage id={path.split('/')[2]} change={path.split('/')[4]}/>;
  else if(/^\/prompts\/pub[a-f0-9]{32}$/.test(path)) page=<PublicPage id={path.slice(9)} catalog={catalog}/>;
  else if(path==='/me/prompts'||path==='/prompts/new'||/^\/prompts\/pvt[a-f0-9]{32}(?:\/edit)?$/.test(path)) page=<PrivatePage path={path}/>;
  else if (path === '/discover') page=<div className="flex flex-col"><h1 className="sr-only">Discover AI Prompts</h1><DiscoveryPrompts/></div>;
  else if (path === '/collection') page=<CollectionPage/>;
  else if (path === '/bots' || path.startsWith('/bots/')) {
    const isTeam=path==='/bots/teams'||path.startsWith('/bots/teams/'), base=isTeam?'/bots/teams':'/bots';
    const [part,action,extra]=path.slice(base.length+1).split('/');
    if(extra!==undefined||(action&&action!=='edit')||(part==='new'&&action))page=<section className="container py-8"><h1>Not available</h1><a href={base}>Back to directory</a></section>;
    else if(part==='new')page=<LocalBotPage team={isTeam}/>;
    else if(!isTeam&&/^(bot|hid)[0-9a-f]{32}(?:_|$)/.test(part))page=<LocalBotPage team={false} recordKey={part.split('_')[0]} edit={action==='edit'}/>;
    else {
      if(isTeam&&part&&(!__COMMUNITY_CATALOG__||action==='edit'||localTeams.some(t=>t.slug===part)))page=<LocalBotPage team recordKey={part} edit={action==='edit'}/>;
      else page=<BotDirectory path={path} bots={bots} teams={teams}/>;
    }
  } else if(path==='/feed'||/^\/(categories|tags)(?:\/[^/]+)?$/.test(path))page=<TaxonomyPage path={path}/>;
  else if(path==='/docs/self-hosting')page=await (await import('./reference-routes')).SelfHosting();
  else if(path==='/docs/api')page=<HolmApiDocs/>;
  else if(path==='/privacy')page=<HolmPrivacyPage/>;
  else if(path==='/terms')page=<HolmTermsPage/>;
  else if(path==='/settings')page=<HolmSettingsPage/>;
  else if(path==='/presentation')page=<Presentation/>;
  else if(path==='/how-to-write-effective-prompts')page=await (await import('./reference-routes')).Guide();
  else if(path==='/skills')page=<SkillsIndex/>;
  else if (path==='/taste' || /^\/@[^/]+$/.test(path)) page=<CatalogDirectory path={path}/>;
  else if (path === '/promptmasters') page=<><PromptmastersContent translations={messages.promptmasters}/><p className="container py-4 text-muted-foreground">{__COMMUNITY_CATALOG__?'Rankings from the packaged public snapshot, not votes on this instance.':'There are no local rankings. Voting is not enabled on this installation.'}</p></>;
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
          <main className="flex-1"><React.Suspense fallback={<PagePending/>}>{page}</React.Suspense></main>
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
