import {buildWelcome} from './welcome-build.mjs';
import {installDisplayViews} from './display-views.mjs';
import {installReviewViews} from './review-views.mjs';
import {installListingViews} from './listing-views.mjs';
import {installTeamViews} from './team-views.mjs';
import {installTaxonomyViews} from './taxonomy-views.mjs';
import {privateForm} from './private-form.mjs';
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.dirname(here),
  out = process.argv[2];
const community=process.argv.includes('--include-community-catalog');
const directorySeeds=process.argv.includes('--include-directory-seeds');
if (!out) throw Error("Expected temporary web output directory");
const bridges = "ui/bridges.tsx",
  home = "ui/home.tsx";
// Replace infrastructure edges, not the upstream page/component source.
const map = new Map(
  Object.entries({
    "next/link": "link",
    "next/image": "image",
    "next/font/google": bridges,
    "next/navigation": bridges,
    "next-auth/react": bridges,
    "next-themes": bridges,
    "next-intl": "intl",
    "next-intl/server": bridges,
    "@/lib/config": bridges,
    "@/lib/auth": bridges,
    "@/lib/i18n/client": bridges,
    "@/lib/analytics": bridges,
    "@/lib/seo": bridges,
    "@/components/seo/structured-data": bridges,
    "@/components/providers/branding-provider": bridges,
    "@/components/prompts/hero-categories": home,
    "@/components/prompts/discovery-prompts": home,
    "@/components/prompts/prompt-author": "ui/prompt-author.tsx",
    "@/components/layout/notification-bell": bridges,
    "@/components/action-buttons/action-button-trigger": bridges,
    "@/components/action-buttons/injected-action-button": bridges,
    "@/components/action-buttons/use-action-button": bridges,
    "@/components/prompts/pin-button": bridges,
    "@/components/prompts/audio-player": bridges,
    "@/components/ui/code-editor": bridges,
    "./translate-button": bridges,
    "./download-prompt-dropdown": bridges,
    "@/../prompts.config": "config",
    "@/../public/context7.svg": "context7",
    "@/../public/deepwiki.svg": "asset",
  })
);
const dictionaries=JSON.parse(await fs.readFile(path.resolve(out,'../dictionaries.json'),'utf8'));
const bundle = await build({
  metafile: true,
  absWorkingDir: here,
  entryPoints: ["ui/main.tsx"],
  outdir: path.resolve(out),
  entryNames: 'assets/app-[hash]', chunkNames: 'assets/[name]-[hash]', format:'esm', splitting:true,
  bundle: true,
  minify: true,
  jsx: "automatic",
  platform: "browser",
  target: "es2022",
  nodePaths: [path.join(here, "node_modules")],
  define: { __PUBLIC_DICTIONARIES__:JSON.stringify(dictionaries), __COMMUNITY_CATALOG__: JSON.stringify(community), __DIRECTORY_SEEDS__: JSON.stringify(directorySeeds), "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "holm-guest",
      setup(b) {
        b.onLoad({filter:/\/promptmasters\/promptmasters-content\.tsx$/},async ({path:file})=>{
          const source=await fs.readFile(file,'utf8'), marker='    fetchLeaderboards();\n  }, []);';
          if(source.split(marker).length!==2)throw Error('Review upstream leaderboard loading path');
          return {contents:'import {PagePending} from "holm-page-placeholder";\n'+source.replace(marker,marker+'\n  if(loading)return <PagePending rows/>;'),loader:'tsx',resolveDir:path.dirname(file)};
        });
        b.onResolve({filter:/^holm-page-placeholder$/},()=>({path:path.join(here,'ui/page-placeholder.tsx')}));
        b.onLoad({filter:/\/(bot-form|bot-team-form)\.tsx$/},async ({path:file})=>{
          const team=file.endsWith('bot-team-form.tsx'),source=await fs.readFile(file,'utf8'),marker='const router = useRouter();';
          if(source.split(marker).length!==2)throw Error('Review upstream bot form transport');
          const setup=`${marker}\nconst [createKey]=useState(()=>crypto.randomUUID());const write=(url,init)=>authoringWrite(url,init,createKey,${team?'team':'initialData'}?.revision);`;
          let adapted=source.replace(marker,setup).replaceAll('await fetch(','await write(');
          if(!team){const visibility='<Switch checked={field.value} onCheckedChange={field.onChange} />';if(!adapted.includes(visibility))throw Error('Review bot visibility switch');adapted=adapted.replace(visibility,'<Switch disabled={mode==="edit"} checked={field.value} onCheckedChange={field.onChange} />');}
          return {contents:'import {authoringWrite} from "holm-authoring-io";\n'+adapted,loader:'tsx',resolveDir:path.dirname(file)};
        });
        b.onResolve({filter:/^holm-authoring-io$/},()=>({path:path.join(here,'ui/authoring-io.ts')}));
        b.onResolve({filter:/^@monaco-editor\/react$/},a=>a.importer.endsWith('/hf-data-studio-dropdown.tsx')?{path:path.join(here,'ui/query-editor.tsx')}:undefined);
        b.onResolve({filter:/^@\/data\/sql-examples\.json$/},()=>({path:path.join(root,'src/data/sql-examples.json')}));
        installDisplayViews(b,root);
        installReviewViews(b,root,here);
        installListingViews(b,root,here);
        installTeamViews(b,root,here);
        installTaxonomyViews(b,root,here);
        b.onLoad({filter:/\/components\/prompts\/prompt-form\.tsx$/}, async ({path:file})=>({contents:privateForm(await fs.readFile(file,'utf8')),loader:'tsx',resolveDir:path.dirname(file)}));
        b.onResolve({filter:/^holm-private-io$/},()=>({path:path.join(here,'ui/private-io.ts')}));
        b.onLoad({filter:/\/layout\/create-menu\.tsx$/},async ({path:file})=>({contents:(await fs.readFile(file,'utf8')).replace('CREATE_ITEMS.map','CREATE_ITEMS.filter(item=>["prompt","bot","team"].includes(item.key)).map'),loader:'tsx',resolveDir:path.dirname(file)}));
        // Preserve both upstream menus (language, theme, member actions). Adapt only the identity controls.
        b.onLoad({filter:/\/components\/layout\/header\.tsx$/},async ({path:file})=>{
          let source=await fs.readFile(file,'utf8');
          function swap(original,replacement){if(source.split(original).length!==2)throw Error('Review upstream header identity slot');source=source.replace(original,replacement);}
          swap('import { useBranding } from', 'import { useHeaderBranding as useBranding } from');
          swap('<Button variant="ghost" className="relative h-8 gap-2 px-2">','<Button variant="ghost" size="icon" aria-label="Holm account" className="size-8 rounded-full p-0">');
          swap('<Avatar className="h-6 w-6">','<Avatar className="size-8 rounded-full">');
          swap('<span className="hidden sm:inline text-sm font-medium">\n                    @{user.username}\n                  </span>',''); // name remains in the open account menu
          swap('href={`/@${user.username}`}','href="/me/prompts"');
          swap('<Button variant="ghost" size="sm" className="h-8 text-xs" asChild>\n                <Link href="/login">{t("nav.login")}</Link>\n              </Button>','<GuestAccount />');
          swap('<DropdownMenuItem onClick={() => {\n                  analyticsAuth.logout();','<MemberAccountItem />\n                <DropdownMenuItem onClick={() => {\n                  analyticsAuth.logout();');
          return {contents:source+'\nimport {GuestAccount,MemberAccountItem} from "holm-account-slot";',loader:'tsx',resolveDir:path.dirname(file)};
        });
        b.onResolve({filter:/^holm-account-slot$/},()=>({path:path.join(here,'ui/account.tsx')}));
        b.onResolve({ filter: /.*/ }, (args) => {
          if(args.importer.endsWith('/prompts/prompt-form.tsx')&&['./prompt-builder','./media-generator','./skill-editor','./contributor-search'].includes(args.path))return {path:path.join(here,'ui/private-form-services.tsx')};
          if(args.path==='@/components/ui/sheet' && args.importer.endsWith('/layout/header.tsx'))
            return {path:path.join(here,'ui/navigation-sheet.tsx')};
          let v = map.get(args.path);
          if (v === "config")
            return { path: path.join(root, "prompts.config.ts") };
          if (["link", "image", "intl", "asset", "context7"].includes(v))
            return { path: v, namespace: "bridge" };
          if (v) return { path: path.join(here, v) };
          if (args.path.startsWith("@/")) {
            const base = path.resolve(root, "src", args.path.slice(2));
            for (const suffix of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"])
              if (existsSync(base + suffix) && suffix !== "")
                return { path: base + suffix };
          }
        });
        b.onLoad({ filter: /.*/, namespace: "bridge" }, ({ path: id }) => ({
          contents:
            id === "intl"
              ? "export {useTranslations,useLocale} from 'use-intl'"
              : id === 'context7' ? "export default '/context7.svg'"
              : id === "asset"
              ? "export default '/deepwiki.svg'"
              : `export {${
                  id === "link" ? "Link" : "Image"
                } as default} from './ui/bridges'`,
          resolveDir: here,
        }));
      },
    },
  ],
});
// Let the HTML parser discover static module dependencies alongside the entry.
// Dynamic imports are intentionally not preloaded.
if (process.env.HOLM_BUNDLE_REPORT) await fs.writeFile(process.env.HOLM_BUNDLE_REPORT, JSON.stringify(bundle.metafile));
const outputs=bundle.metafile.outputs,entry=Object.keys(outputs).find(k=>outputs[k].entryPoint==='ui/main.tsx');
if(!entry)throw Error('Missing app entry in build graph');
const eager=new Set();
function visit(k){for(const imp of outputs[k].imports){if(imp.kind!=='import-statement'||imp.external||eager.has(imp.path))continue;eager.add(imp.path);visit(imp.path);}}
visit(entry);
const urlPath=k=>path.relative(path.resolve(out),path.resolve(here,k));
await fs.writeFile(path.resolve(out,'../modules.json'),JSON.stringify({entry:urlPath(entry),preload:[...eager].map(urlPath),modules:Object.keys(outputs).map(urlPath)}));
// Ship local fonts and license text for bundled dependencies (including Radix and icons).
const deps = new Set();
for (const input of Object.keys(bundle.metafile.inputs)) {
  const match = input.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/);
  if (match) deps.add(match[1]);
}
for (const [font, style] of [
  ["inter", "normal"],
  ["playfair-display", "italic"],
  ["geist-mono", "normal"],
]) {
  const pkg = "@fontsource-variable/" + font;
  deps.add(pkg);
  await fs.copyFile(
    path.join(
      here,
      "node_modules",
      pkg,
      "files",
      `${font}-latin-wght-${style}.woff2`
    ),
    path.join(out, `${font}.woff2`)
  );
}
let licenses = "";
for (const dep of [...deps].sort()) {
  const base = path.join(here, "node_modules", dep),
    files = (await fs.readdir(base)).filter((f) =>
      /^(licen[sc]e|copying)(\.|$)/i.test(f)
    );
  for (const f of files)
    licenses +=
      `\n${dep} — ${f}\n` + (await fs.readFile(path.join(base, f), "utf8"));
}
await fs.writeFile(path.join(out, "notices", "dependencies.txt"), licenses);
const srcCSS = await fs.readFile(
  path.join(root, "src/app/globals.css"),
  "utf8"
);
const css =
  srcCSS.replace(
    '@import "tailwindcss";',
    '@import "tailwindcss" source(none);'
  ) +
  `\n@source "../src/app/bots";\n@source "../src/app/skills/page.tsx";\n@source "../src/app/prompts/(list)/loading.tsx";\n@source "../src/app/prompts/[id]/loading.tsx";\n@source "../src/app/page.tsx";\n@source "../src/app/docs/self-hosting";\n@source "../src/app/presentation";\n@source "../src/app/categories";\n@source "../src/app/tags";\n@source "../src/app/feed";\n@source "../src/app/how-to-write-effective-prompts";\n@source "../src/components";\n@source "./ui";\n` +
  (await fs.readFile(path.join(here, "ui/local.css"), "utf8"));
const result = await postcss([
  tailwind({ base: here, optimize: true }),
]).process(css, { from: path.join(here, "guest.css") });
await fs.writeFile(path.join(out, "style.css"), result.css);
await buildWelcome(here,out,srcCSS,community);
