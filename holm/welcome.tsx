// Build-only, signed-out self-host hero. No session, catalog, discovery component,
// serialized React state, client bundle, or runtime data dependencies.
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ArrowRight, CircleUserRound, Github, Menu} from 'lucide-react';
import {Button} from '../src/components/ui/button';
import config from '../prompts.config';
import messages from '../messages/en.json';

const name='Prompt Library', login='/login', sections=[['Teams','/bots/teams'],['Bots','/bots'],['Skills','/skills'],['Prompts','/prompts'],['Promptmasters','/promptmasters']];
const enter=(path:string)=>'/login?return='+encodeURIComponent(path);
const links=sections.map(([label,path])=><a key={path} href={enter(path)} className="px-3 py-1.5 rounded-md whitespace-nowrap hover:bg-accent">{label}</a>);
function Welcome(){return <html lang="en" className="theme-default density-default"><head><meta charSet="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>{name}</title><link rel="icon" href="/icon.png"/><link rel="stylesheet" href="/welcome.css"/></head><body className="antialiased font-sans"><div className="relative min-h-screen supports-[height:100dvh]:min-h-dvh flex flex-col">
  <header className="sticky top-0 z-50 border-b bg-background/95"><div className="container flex h-12 items-center gap-2 sm:gap-4">
    <details className="relative md:hidden"><summary className="list-none cursor-pointer p-1.5" aria-label="Menu"><Menu className="size-4"/></summary><nav className="absolute z-50 start-0 top-full flex flex-col bg-background border rounded-md p-2 text-sm">{links}</nav></details>
    <a href="/" className="flex gap-2"><img src="/logo.svg" alt="" width="20" height="20"/><span className="font-semibold leading-none mt-[2px]">{name}</span></a><nav className="hidden md:flex items-center gap-1 text-sm">{links}</nav><div className="ms-auto"><button type="button" popoverTarget="guest-account" aria-label="Holm account" className="grid size-8 place-items-center rounded-full border bg-muted text-muted-foreground hover:text-foreground focus-visible:ring-2"><CircleUserRound aria-hidden="true" className="size-5"/></button><div id="guest-account" popover="auto" className="pointer-events-none fixed inset-x-0 top-12 bottom-auto m-0 w-full overflow-visible border-0 bg-transparent p-0"><div className="container flex justify-end"><div className="pointer-events-auto rounded-md border bg-background p-1 shadow-md"><a className="block min-w-32 rounded-sm px-3 py-2 text-sm hover:bg-accent focus-visible:ring-2" href={login}>Sign in</a></div></div></div></div></div></header>
  <main className="flex flex-1 flex-col"><section className="relative flex flex-1 items-center py-12 md:py-16 overflow-hidden">
    <div className="absolute top-0 end-0 bottom-0 w-1/2 hidden md:block pointer-events-none overflow-hidden"><div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-transparent z-10"/><img src="/logo.svg" alt="" width="800" height="800" className="absolute top-1/2 -translate-y-1/2 -end-20 w-[150%] h-auto opacity-15"/></div>
    <div className="container relative z-20"><div className="max-w-2xl lg:max-w-xl xl:max-w-2xl"><h1 className="text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl lg:text-5xl text-primary">{name}</h1><p className="mt-6 text-muted-foreground text-lg max-w-xl">{config.branding.description}</p><div className="mt-10 flex flex-wrap gap-3"><Button size="lg" asChild><a href={enter('/prompts')}>{messages.homepage.browsePrompts}<ArrowRight className="ml-1.5 h-4 w-4"/></a></Button></div></div></div>
  </section></main><footer className="border-t"><div className="container flex items-center justify-between text-xs text-muted-foreground h-10"><span>CC0 · {name}</span><a className="flex items-center gap-1 hover:underline" href="https://github.com/f/prompts.chat" rel="noopener noreferrer"><Github className="size-4"/>GitHub</a></div></footer>
</div></body></html>}
process.stdout.write('<!doctype html>'+renderToStaticMarkup(<Welcome/>));
