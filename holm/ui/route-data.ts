// Start only the independent reads required by this route, in parallel. Never
// persist session or published rows: the latter may include a legacy audience.
import {includePublications} from './public-page';
import {loadIdentity} from './identity';
declare const __PUBLIC_DICTIONARIES__:{terms:string;locales:Record<string,string>};
declare const __COMMUNITY_CATALOG__:boolean;
declare const __DIRECTORY_SEEDS__:boolean;
const empty={entries:[],chunks:{},categories:[],tags:[]};
async function read(url:string){const res=await fetch(url);if(!res.ok)throw Error('Load failed');return res.json();}
export async function routeData(path:string,locale:string){
  const bot=/^\/bots(?:\/|$)/.test(path),team=/^\/bots\/teams(?:\/|$)/.test(path);
  const base=team?'/bots/teams':'/bots',suffix=path.slice(base.length+1);
  const directory=bot&&(!suffix||(__DIRECTORY_SEEDS__&&!suffix.includes('/')&&suffix!=='new'&&!/^(bot|hid)[0-9a-f]{32}(?:_|$)/.test(suffix)));
  const noCatalog=/^\/prompts\/pub[a-f0-9]{32}\/changes\//.test(path)||['/presentation','/docs/self-hosting','/how-to-write-effective-prompts','/promptmasters'].includes(path);
  const ownPrompt=['/prompts/new','/me/prompts'].includes(path)||/^\/prompts\/(?:pub|pvt)[a-f0-9]{32}(?:\/edit)?$/.test(path);
  const needsEntries=!noCatalog&&!bot&&!ownPrompt;
  const publications=needsEntries&&!['/taste'].includes(path);
  const catalogRead=noCatalog ? Promise.resolve(empty)
    : __COMMUNITY_CATALOG__&&needsEntries ? read('/data/catalog.json')
    : read(__PUBLIC_DICTIONARIES__.terms).then(({categories,tags})=>({...empty,categories,tags}));
  const [catalog,messages,,seedBots,seedTeams,localBots,localTeams]=await Promise.all([
    publications?includePublications(catalogRead):catalogRead,
    read(__PUBLIC_DICTIONARIES__.locales[locale]||__PUBLIC_DICTIONARIES__.locales.en),loadIdentity(),
    directory&&__DIRECTORY_SEEDS__?read('/data/directories/bots.json'):[],
    directory&&team&&__DIRECTORY_SEEDS__?read('/data/directories/teams.json'):[],
    directory?read('/api/bots?limit=64'):{bots:[]},directory&&team?read('/api/bots/teams'):{teams:[]},
  ]);
  return {catalog,messages,bots:[...localBots.bots,...seedBots],teams:[...localTeams.teams,...seedTeams],localTeams:localTeams.teams};
}
