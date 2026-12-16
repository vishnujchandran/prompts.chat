import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useTranslations } from "use-intl";
import { ArrowBigUp, History, Plus } from "lucide-react";
import { PromptCard } from "@/components/prompts/prompt-card";
import { PromptFilters } from "@/components/prompts/prompt-filters";
import { Masonry } from '@/components/ui/masonry';
import { PromptList } from '@/components/prompts/prompt-list';
import { PromptAuthor } from "@/components/prompts/prompt-author";
import { InteractivePromptContent } from "@/components/prompts/interactive-prompt-content";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getPromptUrl } from "@/lib/urls";
import { useSearchParams } from "./bridges";
import {DatasetTools} from './dataset-tools';
import { McpServerPopup } from './holm-mcp-popup';
import { identity } from './identity';
import { BookmarkButton } from './collection';
import strings from "../en.json";

type Term = { id: string; name: string; slug: string; color?: string };
type Row = {
  id: string;
  publicId?: string;
  slug: string;
  title: string;
  author: string;
  username?: string;
  authorAvatar?: string | null;
  contributors?: string[];
  structuredFormat?: string;
  type: string;
  kind?: string;
  content?: string;
  excerpt: string;
  category?: Term;
  tags?: Term[];
  description?: string;
  votes?: number;
  date?: string;
  featured?: boolean;
};
export type Catalog = { entries: Row[]; chunks: Record<string, string>; categories?:Term[]; tags?:Term[] };
export const Library = createContext<Catalog>({ entries: [], chunks: {} });
export const useCatalog = () => useContext(Library);
export const detailURL = (p: Row) => getPromptUrl(p.publicId || p.id, p.slug);
const cache = new Map<string, Promise<Record<string, string>>>();
export async function full(p: Row, catalog: Catalog) {
  if(/^pub[a-f0-9]{32}$/.test(p.id)){
    if(typeof p.content==='string')return p.content;
    const res=await fetch('/api/published/'+p.id,{cache:'no-store'});if(!res.ok)throw Error('Publication unavailable');
    return (await res.json()).content;
  }
  const file = catalog.chunks[p.id.slice(0, 2)];
  let pending = cache.get(file);
  if (!pending) {
    pending = fetch("/data/" + file).then((r) => {
      if (!r.ok) throw Error("chunk");
      return r.json();
    });
    cache.set(file, pending);
    pending.catch(() => {
      if (cache.get(file) === pending) cache.delete(file);
    });
    if (cache.size > 40) cache.delete(cache.keys().next().value!);
  }
  const text = (await pending)[p.id];
  if (typeof text !== "string") throw Error("body");
  return text;
}
const byName = (name: string, avatar: string | null = null) => ({
  id: name,
  name,
  username: name,
  avatar,
});
const author = (p: Row) => {
  const name = p.username || p.author.split(",")[0];
  const sameSignedInMember = identity?.member && (identity.member.name === p.author || identity.member.name === name);
  return byName(name, p.authorAvatar || (sameSignedInMember ? identity.member.picture : null) || null);
};
function useBodies(rows: Row[]) {
  const catalog = useCatalog();
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<{
    rows?: Row[];
    texts?: string[];
    failed?: boolean;
  }>({});
  useEffect(() => {
    let active = true;
    Promise.all(rows.map((p) => full(p, catalog))).then(
      (texts) => {
        if (active) setState({ rows, texts });
      },
      () => {
        if (active) setState({ rows, failed: true });
      }
    );
    return () => {
      active = false;
    };
  }, [catalog, rows, retry]);
  return {
    ...(state.rows === rows ? state : {}),
    retry: () => {
      setState({});
      setRetry((v) => v + 1);
    },
  };
}
export function cardData(p:Row,content:string){return {...p,id:p.publicId||p.id,content,description:p.description||null,structuredFormat:p.structuredFormat||null,mediaUrl:null,isPrivate:false,author:author(p),contributors:p.contributors?.map(byName),category:p.category||null,tags:(p.tags||[]).map(tag=>({tag})),voteCount:p.votes,createdAt:new Date(p.date||0)};}
const listingColumns = { default: 1, md: 2, lg: 2, xl: 3 };
import {Pending} from './loading';
export function Cards({ rows, layout = 'grid' }: { rows: Row[]; layout?: 'grid' | 'listing' }) {
  const s = useBodies(rows);
  if (s.failed)
    return (
      <button onClick={s.retry}>
        {strings.bodyFailed} {strings.retry}
      </button>
    );
  if (!s.texts) return <Pending cards={rows.length}/>;
  const cards = rows.map((p, i) => (
        <PromptCard
          key={p.id}
          prompt={cardData(p,s.texts![i])}
        />
      ));
  return layout === 'listing'
    ? <Masonry columnCount={listingColumns} gap={16}>{cards}</Masonry>
    : <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{cards}</div>;
}
export function Listing() {
  const t = useTranslations(),
    catalog = useCatalog(),
    params = useSearchParams(),
    filters = Object.fromEntries(params);
  const query = params.toString();
  const [limit, more] = useState(18);
  useEffect(() => more(18), [query]);
  const { categories, tags } = useMemo(() => {
    const cats = new Map(),
      labels = new Map();
    for (const p of catalog.entries) {
      if (p.category) {
        const c = p.category;
        cats.set(c.slug, {
          ...c,
          parentId: null,
          count: (cats.get(c.slug)?.count || 0) + 1,
        });
      }
      for (const tag of p.tags || []) labels.set(tag.slug, tag);
    }
    return {
      categories: [...cats.values()].sort((a, b) => b.count - a.count),
      tags: [...labels.values()].sort((a, b) => a.name.localeCompare(b.name)),
    };
  }, [catalog]);
  const filtered = useMemo(() => {
    const q = new URLSearchParams(query),
      words = (q.get("q") || "")
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean),
      tagSlugs = (q.get("tag") || "").split(",").filter(Boolean);
    const matches = catalog.entries.filter((p) => {
      if (
        (q.get("type") && p.type !== q.get("type")) ||
        (q.get("category") && p.category?.slug !== q.get("category"))
      )
        return false;
      if (!tagSlugs.every((slug) => p.tags?.some((tag) => tag.slug === slug)))
        return false;
      if (!words.length) return true;
      const text = [
        p.title,
        p.author,
        p.excerpt,
        p.description,
        p.category?.name,
        ...(p.tags || []).map((t) => t.name),
      ]
        .join(" ")
        .toLowerCase();
      return words.every((w) => text.includes(w));
    });
    return matches.sort((a, b) =>
      q.get("sort") === "upvotes"
        ? (b.votes || 0) - (a.votes || 0)
        : q.get("sort") === "oldest"
        ? (a.date || "9999").localeCompare(b.date || "9999")
        : (b.date || "").localeCompare(a.date || "")
    );
  }, [catalog, query]);
  const rows = useMemo(() => filtered.slice(0, limit), [filtered, limit]);
  return (
    <section className="container py-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div className="flex items-baseline gap-2">
          <h1 className="text-lg font-semibold">{t('prompts.title')}</h1>
          <span className="text-xs text-muted-foreground" role="status">{t('search.found', {count:filtered.length})}</span>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex items-center gap-2">
            <DatasetTools/>
            <McpServerPopup />
          </div>
          <Button size="sm" className="h-8 text-xs w-full sm:w-auto" asChild><a href="/prompts/new"><Plus className="h-3.5 w-3.5 mr-1"/>{t('prompts.create')}</a></Button>
        </div>
      </div>
      {/* The snapshot has no pin flags. Upstream leaves this slot empty without pins. */}
      <div className="mb-4" />
      <div className="flex flex-col lg:flex-row gap-6">
        <aside className="w-full lg:w-56 shrink-0 lg:sticky lg:top-16 lg:self-start lg:max-h-[calc(100vh-5rem)] lg:overflow-y-auto">
          <PromptFilters
            categories={categories}
            tags={tags}
            currentFilters={filters}
            aiSearchEnabled={false}
            primaryFilter={{
              param: "type",
              label: t("prompts.promptType"),
              options: ["TEXT", "STRUCTURED", "IMAGE"].map((value) => ({
                value,
                label: t("prompts.types." + value.toLowerCase()),
              })),
            }}
          />
        </aside>
        <div className="flex-1 min-w-0">
          {rows.length ? (
            <Cards rows={rows} layout="listing" />
          ) : !catalog.entries.length && !filters.q ? (
            <div className="rounded-lg border p-8 text-center"><h2 className="text-lg font-semibold">No public prompts yet</h2><p className="mt-2 text-sm text-muted-foreground">Prompts published on this installation will appear here. Private drafts stay in your account.</p></div>
          ) : (
            <PromptList prompts={[]} currentPage={1} totalPages={1} />
          )}
          {limit < filtered.length && (
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => more((n) => n + 18)}
            >
              {t("prompts.loadMore")}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
export function Detail({ p }: { p: Row }) {
  const t = useTranslations(),
    rows = useMemo(() => [p], [p]),
    s = useBodies(rows);
  return (
    <article className="container max-w-4xl py-8">
      <div className="flex items-center gap-4 mb-2">
        <button
          disabled
          title={strings.membersLater}
          className="flex flex-col items-center justify-center w-14 h-14 shrink-0 rounded-full border-2 text-muted-foreground"
        >
          <ArrowBigUp className="size-5" />
          {p.votes ?? "—"}
        </button>
        <h1 className="text-3xl font-bold">{p.title}</h1>
      </div>
      {p.description && (
        <p className="text-muted-foreground">{p.description}</p>
      )}
      <div className="flex flex-wrap items-center gap-4 my-6 text-sm text-muted-foreground">
        <PromptAuthor author={author(p)} />
        {p.contributors?.length ? <span>+{p.contributors.length}</span> : null}
        {p.date && (
          <time dateTime={p.date}>
            {new Intl.DateTimeFormat(document.documentElement.lang, {
              dateStyle: "medium",
            }).format(new Date(p.date))}
          </time>
        )}
      </div>
      <div className="flex flex-wrap gap-2 mb-6">
        {p.category && (
          <a href={"/categories/" + encodeURIComponent(p.category.slug)}>
            <Badge variant="outline">{p.category.name}</Badge>
          </a>
        )}
        {p.tags?.map((tag) => (
          <a
            key={tag.id}
            href={"/tags/" + encodeURIComponent(tag.slug)}
          >
            <Badge variant="secondary">{tag.name}</Badge>
          </a>
        ))}
      </div>
      <div className="flex items-center justify-between mb-6">
        <div className="inline-flex items-center h-9 rounded-lg bg-muted p-1 text-sm font-medium">
          <span className="rounded-md bg-background px-2 py-1">
            {t("prompts.promptContent")}
          </span>
          <button
            disabled
            title={strings.versionsLater}
            className="inline-flex items-center gap-1 px-2 text-muted-foreground"
          >
            <History className="size-4" />
            {t("prompts.versions")}
          </button>
        </div>
        <BookmarkButton id={p.id}/>
      </div>
      {s.failed ? (
        <button onClick={s.retry}>
          {strings.bodyFailed} {strings.retry}
        </button>
      ) : s.texts ? (
        <InteractivePromptContent
          content={s.texts[0]}
          promptType={p.type}
          title={t("prompts.promptContent")}
          isStructured={!!p.structuredFormat}
          structuredFormat={p.structuredFormat}
          promptTitle={p.title}
          shareTitle={p.title}
        />
      ) : (
        <Pending/>
      )}
    </article>
  );
}
