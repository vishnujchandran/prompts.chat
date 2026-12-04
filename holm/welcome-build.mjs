import {build} from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';

export async function buildWelcome(here,web,globalStyles,community){
 const root=path.dirname(here),tmp=await fs.mkdtemp(path.join(os.tmpdir(),'prompt-welcome-'));
 try{
  const entry=path.join(tmp,'welcome.cjs');
  await build({absWorkingDir:here,entryPoints:['welcome.tsx','loading-build.tsx'],outdir:tmp,outExtension:{'.js':'.cjs'},platform:'node',format:'cjs',bundle:true,jsx:'automatic',nodePaths:[path.join(here,'node_modules')],define:{__COMMUNITY_CATALOG__:JSON.stringify(community),'process.env.NODE_ENV':'"production"'},plugins:[{name:'welcome-config',setup(b){
   b.onResolve({filter:/^@\/lib\/config$/},()=>({namespace:'welcome',path:'config'}));b.onLoad({filter:/.*/,namespace:'welcome'},()=>({contents:'export const defineConfig = config => config;'}));
   b.onResolve({filter:/^@\/components\/ui\/skeleton$/},()=>({path:path.join(root,'src/components/ui/skeleton.tsx')}));
   b.onResolve({filter:/^@\/lib\/utils$/},()=>({path:path.join(root,'src/lib/utils.ts')}));
  }}]});
  await fs.writeFile(path.join(web,'../loaders.json'),execFileSync(process.execPath,[path.join(tmp,'loading-build.cjs')]));
  await fs.writeFile(path.join(web,'../api/welcome.html'),execFileSync(process.execPath,[entry]));
  const css=globalStyles.replace('@import "tailwindcss";', '@import "tailwindcss" source(none);')+'\n@source "./welcome.tsx";\n@source "../src/components/ui/button.tsx";\n'+await fs.readFile(path.join(here,'ui/local.css'),'utf8');
  const result=await postcss([tailwind({base:here,optimize:true})]).process(css,{from:path.join(here,'welcome.css')});await fs.writeFile(path.join(web,'welcome.css'),result.css);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
}
