import {buildWelcome} from './welcome-build.mjs';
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
const bundle = await build({
  metafile: true,
  absWorkingDir: here,
  entryPoints: ["ui/main.tsx"],
  outfile: path.resolve(out, "app.js"),
  bundle: true,
  minify: true,
  jsx: "automatic",
  platform: "browser",
  target: "es2022",
  nodePaths: [path.join(here, "node_modules")],
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "holm-guest",
      setup(b) {
        installTaxonomyViews(b,root,here);
        b.onLoad({filter:/\/components\/prompts\/prompt-form\.tsx$/}, async ({path:file})=>({contents:privateForm(await fs.readFile(file,'utf8')),loader:'tsx',resolveDir:path.dirname(file)}));
        b.onResolve({filter:/^holm-private-io$/},()=>({path:path.join(here,'ui/private-io.ts')}));
        b.onLoad({filter:/\/layout\/create-menu\.tsx$/},async ({path:file})=>({contents:(await fs.readFile(file,'utf8')).replace('CREATE_ITEMS.map','CREATE_ITEMS.filter(item=>item.key==="prompt").map'),loader:'tsx',resolveDir:path.dirname(file)}));
        // Preserve both upstream menus (language, theme, member actions). Adapt only the identity controls.
        b.onLoad({filter:/\/components\/layout\/header\.tsx$/},async ({path:file})=>{
          let source=await fs.readFile(file,'utf8');
          function swap(original,replacement){if(source.split(original).length!==2)throw Error('Review upstream header identity slot');source=source.replace(original,replacement);}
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
  `\n@source "../src/app/page.tsx";\n@source "../src/app/docs/self-hosting";\n@source "../src/app/presentation";\n@source "../src/app/categories";\n@source "../src/app/tags";\n@source "../src/app/feed";\n@source "../src/app/how-to-write-effective-prompts";\n@source "../src/components";\n@source "./ui";\n` +
  (await fs.readFile(path.join(here, "ui/local.css"), "utf8"));
const result = await postcss([
  tailwind({ base: here, optimize: true }),
]).process(css, { from: path.join(here, "guest.css") });
await fs.writeFile(path.join(out, "style.css"), result.css);
await buildWelcome(here,out,srcCSS);
