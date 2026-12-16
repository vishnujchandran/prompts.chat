import React, { useMemo, useState } from 'react';
import { ArrowBigUp, Bot, Calendar, FileText, GitPullRequest, Heart, ImageIcon, Settings, Users, UsersRound } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getBotUrl } from '@/lib/urls';
import { Cards, useCatalog } from './library';
import { McpServerPopup } from './holm-mcp-popup';
import { identity } from './identity';

export function handleFor(value?: string | null) {
  return String(value || 'member')
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'member';
}

function displayForHandle(handle: string, rows: any[], bots: any[], teams: any[]) {
  return [...rows, ...bots, ...teams].find((item) => handleFor(item.username || item.author) === handle)?.author || handle;
}

function avatarForHandle(handle: string, rows: any[], bots: any[], teams: any[]) {
  return [...rows, ...bots, ...teams].find((item) => handleFor(item.username || item.author) === handle)?.authorAvatar || null;
}

function Stat({ icon: Icon, value, label }: { icon: any; value: React.ReactNode; label: string }) {
  return <div className="flex items-center gap-1.5">
    <Icon className="h-4 w-4 text-muted-foreground" />
    <span className="font-medium">{value}</span>
    <span className="text-muted-foreground">{label}</span>
  </div>;
}

function ActivityStrip({ dates }: { dates: string[] }) {
  const data = useMemo(() => {
    const map = new Map<string, number>();
    for (const value of dates) {
      if (!value) continue;
      const key = new Date(value).toISOString().slice(0, 10);
      map.set(key, (map.get(key) || 0) + 1);
    }
    const today = new Date();
    const start = new Date(today);
    start.setDate(today.getDate() - 364);
    start.setDate(start.getDate() - start.getDay());
    const weeks: { date: Date; key: string; count: number }[][] = [];
    let week: { date: Date; key: string; count: number }[] = [];
    const cursor = new Date(start);
    while (cursor <= today) {
      const key = cursor.toISOString().slice(0, 10);
      week.push({ date: new Date(cursor), key, count: map.get(key) || 0 });
      if (cursor.getDay() === 6) { weeks.push(week); week = []; }
      cursor.setDate(cursor.getDate() + 1);
    }
    if (week.length) weeks.push(week);
    const months: { label: string; col: number }[] = [];
    let last = -1;
    weeks.forEach((days, col) => {
      const first = days[0]?.date;
      if (!first) return;
      const month = first.getMonth();
      if (month !== last) {
        months.push({ label: first.toLocaleDateString(undefined, { month: 'short' }), col });
        last = month;
      }
    });
    return { weeks, months, max: Math.max(1, ...Array.from(map.values())), total: Array.from(map.values()).reduce((a, b) => a + b, 0) };
  }, [dates]);
  const level = (count: number) => {
    if (!count) return 0;
    if (count === 1) return 1;
    const ratio = count / data.max;
    return ratio <= 0.25 ? 1 : ratio <= 0.5 ? 2 : ratio <= 0.75 ? 3 : 4;
  };
  const color = (count: number) => ['bg-muted', 'bg-primary/20', 'bg-primary/40', 'bg-primary/70', 'bg-primary'][level(count)];
  const labels = ['', 'M', '', 'W', '', 'F', ''];
  return <div className="w-full overflow-x-auto">
    <div className="mb-3 text-sm text-muted-foreground">{data.total} contribution{data.total === 1 ? '' : 's'} in the last year</div>
    <div className="inline-block min-w-max">
      <div className="relative ml-5 mb-1 h-4 text-xs text-muted-foreground">
        {data.months.map((month, i) => <span key={`${month.label}-${i}`} className="absolute" style={{ left: `${month.col * 13}px` }}>{month.label}</span>)}
      </div>
      <div className="flex gap-1">
        <div className="mr-1 flex flex-col gap-1 text-xs text-muted-foreground">
          {labels.map((label, index) => <div key={index} className="h-[10px] leading-[10px] text-[9px]">{label}</div>)}
        </div>
        <div className="flex gap-1" aria-label="Public activity heatmap">
          {data.weeks.map((week, weekIndex) => <div key={weekIndex} className="flex flex-col gap-1">
            {Array.from({ length: 7 }).map((_, dayIndex) => {
              const day = week.find((item) => item.date.getDay() === dayIndex);
              if (!day) return <span key={dayIndex} className="h-[10px] w-[10px]" />;
              const title = `${day.count} contribution${day.count === 1 ? '' : 's'} on ${day.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
              return <span key={day.key} title={title} className={`h-[10px] w-[10px] rounded-sm ${color(day.count)}`} />;
            })}
          </div>)}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-1 text-xs text-muted-foreground">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((count) => <span key={count} className={`h-[10px] w-[10px] rounded-sm ${['bg-muted', 'bg-primary/20', 'bg-primary/40', 'bg-primary/70', 'bg-primary'][count]}`} />)}
        <span>More</span>
      </div>
    </div>
  </div>;
}

function BotProfileCard({ bot, index }: { bot: any; index: number }) {
  return <a href={getBotUrl(bot.id, bot.slug)} className="group block rounded-lg border p-4 transition-colors hover:bg-muted/50">
    <div className="flex items-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-medium text-muted-foreground">{index}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate font-medium group-hover:underline">{bot.title}</h3>
          {bot.color && <Badge variant="secondary" className="shrink-0 capitalize">{bot.color}</Badge>}
        </div>
        {bot.description && <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">{bot.description}</p>}
        {bot.platforms?.length ? <p className="mt-3 text-xs text-muted-foreground">{bot.platforms.join(' · ')}</p> : null}
      </div>
    </div>
  </a>;
}

function TeamProfileCard({ team, index }: { team: any; index: number }) {
  return <a href={`/bots/teams/${team.slug}`} className="group block rounded-lg border p-4 transition-colors hover:bg-muted/50">
    <div className="flex items-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-medium text-muted-foreground">{index}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate font-medium group-hover:underline">{team.title}</h3>
          <Badge variant="secondary" className="shrink-0">{team.memberCount || team.members?.length || 0} members</Badge>
        </div>
        {team.description && <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">{team.description}</p>}
      </div>
    </div>
  </a>;
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="text-center py-12 border rounded-lg bg-muted/30">
    <p className="font-medium">{title}</p>
    <p className="mt-1 text-sm text-muted-foreground">{description}</p>
  </div>;
}

export function PublicProfile({ handle, bots = [], teams = [] }: { handle: string; bots?: any[]; teams?: any[] }) {
  const catalog = useCatalog();
  const initialTab = (() => {
    const value = new URLSearchParams(location.search).get('tab');
    return value === 'bots' || value === 'teams' || value === 'contributions' || value === 'likes' || value === 'examples' || value === 'changes' ? value : 'prompts';
  })();
  const [active, setActive] = useState(initialTab);
  const promptRows = useMemo(() => catalog.entries.filter((row: any) => handleFor(row.username || row.author) === handle), [catalog, handle]);
  const publicBots = useMemo(() => bots.filter((bot: any) => !bot.isPrivate && handleFor(bot.username || bot.author) === handle), [bots, handle]);
  const publicTeams = useMemo(() => teams.filter((team: any) => handleFor(team.username || team.author) === handle), [teams, handle]);
  const display = displayForHandle(handle, promptRows, publicBots, publicTeams);
  const avatar = avatarForHandle(handle, promptRows, publicBots, publicTeams);
  const initial = (display || handle).charAt(0).toUpperCase();
  const signedInHandle = handleFor(identity?.member?.name || null);
  const isOwner = !!identity?.member && signedInHandle === handle;
  const activityDates = [...promptRows.map((p: any) => p.date).filter(Boolean), ...bots.map((b: any) => b.updatedAt).filter(Boolean)];
  const changeTabDisabled = true;

  function changeTab(value: string) {
    setActive(value);
    const url = new URL(location.href);
    if (value === 'prompts') url.searchParams.delete('tab'); else url.searchParams.set('tab', value);
    history.replaceState(null, '', url);
  }

  return <div className="container py-6">
    <div className="flex flex-col gap-4 mb-8">
      <div className="flex items-center gap-4">
        <Avatar className="h-16 w-16 md:h-20 md:w-20 shrink-0">
          <AvatarImage src={avatar || undefined} />
          <AvatarFallback className="text-xl md:text-2xl">{initial}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl md:text-2xl font-bold truncate">{display}</h1>
          </div>
          <p className="text-muted-foreground text-sm">@{handle}</p>
        </div>
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <McpServerPopup resource="prompts" />
          {isOwner && <Button variant="outline" size="sm" asChild>
            <a href="/settings">
              <Settings className="h-4 w-4 mr-1.5" />
              Edit profile
            </a>
          </Button>}
        </div>
      </div>

      <div className="md:hidden flex gap-2">
        <McpServerPopup resource="prompts" />
        {isOwner && <Button variant="outline" size="sm" asChild className="flex-1">
          <a href="/settings">
            <Settings className="h-4 w-4 mr-1.5" />
            Edit profile
          </a>
        </Button>}
      </div>

      <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-6 text-sm">
        <Stat icon={FileText} value={promptRows.length} label="prompts" />
        <Stat icon={Bot} value={publicBots.length} label="bots" />
        <Stat icon={UsersRound} value={publicTeams.length} label="teams" />
        <Stat icon={ArrowBigUp} value="—" label="upvotes received" />
        <Stat icon={Users} value="—" label="contributions" />
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <Calendar className="h-4 w-4" />
          <span>Public Holm profile</span>
        </div>
      </div>
    </div>

    <div className="mb-6">
      <ActivityStrip dates={activityDates} />
    </div>

    <Tabs value={active} onValueChange={changeTab} className="w-full">
      <TabsList className="mb-4">
        <TabsTrigger value="prompts" className="gap-2"><FileText className="h-4 w-4" />Prompts</TabsTrigger>
        <TabsTrigger value="bots" className="gap-2"><Bot className="h-4 w-4" />Bots{publicBots.length > 0 && <Badge variant="secondary" className="ml-1 h-5 min-w-5 px-1 text-xs">{publicBots.length}</Badge>}</TabsTrigger>
        <TabsTrigger value="teams" className="gap-2"><UsersRound className="h-4 w-4" />Teams{publicTeams.length > 0 && <Badge variant="secondary" className="ml-1 h-5 min-w-5 px-1 text-xs">{publicTeams.length}</Badge>}</TabsTrigger>
        <TabsTrigger value="contributions" className="gap-2"><Users className="h-4 w-4" />Contributions</TabsTrigger>
        <TabsTrigger value="likes" className="gap-2"><Heart className="h-4 w-4" />Likes</TabsTrigger>
        <TabsTrigger value="examples" className="gap-2"><ImageIcon className="h-4 w-4" />Examples</TabsTrigger>
        <TabsTrigger value="changes" className="gap-2" disabled={changeTabDisabled}><GitPullRequest className="h-4 w-4" />Changes</TabsTrigger>
      </TabsList>

      <TabsContent value="prompts">
        {promptRows.length ? <Cards rows={promptRows} layout="listing" /> : <EmptyState title="No prompts" description="No public prompts have been published by this profile yet." />}
      </TabsContent>

      <TabsContent value="bots">
        {publicBots.length ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{publicBots.map((bot, index) => <BotProfileCard key={bot.id} bot={bot} index={index + 1} />)}</div> : <EmptyState title="No bots" description="No public bots have been published by this profile yet." />}
      </TabsContent>

      <TabsContent value="teams">
        {publicTeams.length ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{publicTeams.map((team, index) => <TeamProfileCard key={team.slug} team={team} index={index + 1} />)}</div> : <EmptyState title="No teams" description="No public teams have been published by this profile yet." />}
      </TabsContent>

      <TabsContent value="contributions"><EmptyState title="No contributions" description="Contribution history is not tracked in this Holm adapter yet." /></TabsContent>
      <TabsContent value="likes"><EmptyState title="No likes" description="Likes are not enabled on this Holm installation." /></TabsContent>
      <TabsContent value="examples"><EmptyState title="No examples" description="Media examples are not enabled on this Holm installation." /></TabsContent>
      <TabsContent value="changes"><EmptyState title="No changes" description="Change request history is not shown on this Holm profile yet." /></TabsContent>
    </Tabs>
  </div>;
}
