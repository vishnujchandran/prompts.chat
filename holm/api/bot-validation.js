// Compact Holm-runtime validators for local bot/team authoring. Keep this file
// dependency-free: Holm contract validation parses every api module once a
// contract exists.
const platforms=new Set(['GROK_BOT','OPENCLAW','HERMES','AUTOGPT','DOTS','DUET','MUSE']);
const icons=new Set(['bot','sparkles','rocket','brain','zap','mail','inbox','message-square','bell','calendar','clock','newspaper','megaphone','search','radar','globe','plane','receipt','wallet','dollar-sign','chart','briefcase','shopping-cart','code','terminal','git-branch','bug','shield','book-open','graduation-cap','lightbulb','wrench','palette','camera','music','heart','coffee']);
const colors=new Set(['slate','red','orange','amber','lime','emerald','teal','sky','blue','indigo','violet','pink']);
const computers=new Set(['CLOUD','LOCAL']);
const ok=(data)=>({success:true,data});
const bad=(message)=>({success:false,error:{issues:[{message}]}});
const str=(v,max=Infinity)=>typeof v==='string'&&v.trim().length<=max;
const clean=s=>String(s??'').trim();
function stringArray(value,max,itemMax=120){return Array.isArray(value)&&value.length<=max&&value.every(x=>typeof x==='string'&&x.trim()&&x.trim().length<=itemMax)}
function validateConfig(value){
  if(!value||typeof value!=='object')return bad('Bot configuration is required');
  const routines=Array.isArray(value.routines)?value.routines:[], skills=Array.isArray(value.skills)?value.skills:[], connectors=Array.isArray(value.connectors)?value.connectors:[];
  if(routines.length>20||skills.length>20||connectors.length>20)return bad('Too many bot configuration entries');
  for(const r of routines){if(!r||typeof r!=='object'||!str(r.name,100)||!['schedule','event'].includes(r.type)||!str(r.trigger,200)||!str(r.triggerLabel,200)||!str(r.prompt,4000)||!clean(r.name)||!clean(r.trigger)||!clean(r.prompt))return bad('Invalid routine');}
  for(const s of skills){if(!s||typeof s!=='object'||!str(s.name,100)||!str(s.description,500)||!str(s.source,300)||!clean(s.name))return bad('Invalid skill');}
  if(!connectors.every(c=>typeof c==='string'&&clean(c)&&clean(c).length<=50))return bad('Invalid connector');
  return ok({routines:routines.map(r=>({name:clean(r.name),type:r.type,trigger:clean(r.trigger),triggerLabel:clean(r.triggerLabel),prompt:clean(r.prompt)})),skills:skills.map(s=>({name:clean(s.name),description:clean(s.description),source:clean(s.source)})),connectors:connectors.map(clean)});
}
export const botSchema={safeParse(input){
  if(!input||typeof input!=='object')return bad('JSON object required');
  const title=clean(input.title), description=clean(input.description), content=clean(input.content);
  if(!title||title.length>200)return bad('Title is required');
  if(description.length>500)return bad('Description is too long');
  if(!content||content.length>32768)return bad('Instructions are required');
  if(typeof input.isPrivate!=='boolean')return bad('Visibility is required');
  if(!Array.isArray(input.botPlatforms)||input.botPlatforms.length<1||input.botPlatforms.length>platforms.size||!input.botPlatforms.every(p=>platforms.has(p)))return bad('Select at least one platform');
  const botIcon=input.botIcon==null?null:input.botIcon, botColor=input.botColor==null?null:input.botColor;
  if(botIcon!==null&&!icons.has(botIcon))return bad('Invalid icon');
  if(botColor!==null&&!colors.has(botColor))return bad('Invalid color');
  const reqs=Array.isArray(input.computerRequirements)?input.computerRequirements:[];
  if(reqs.length>10||!reqs.every(r=>computers.has(r)))return bad('Invalid computer requirements');
  const config=validateConfig(input.botConfig);if(!config.success)return config;
  if(input.installUrl&&(!str(input.installUrl,2048)||!/^https:\/\//.test(input.installUrl)))return bad('Install URL must use https');
  if(input.categoryId!=null&&!str(input.categoryId,120))return bad('Invalid category');
  if(!stringArray(input.tagIds??[],50,120))return bad('Invalid tags');
  return ok({title,description,content,isPrivate:input.isPrivate,botPlatforms:[...new Set(input.botPlatforms)].filter(p=>platforms.has(p)),botIcon,botColor,computerRequirements:[...new Set(reqs)].filter(r=>computers.has(r)),installUrl:clean(input.installUrl),botConfig:config.data,categoryId:input.categoryId??null,tagIds:[...new Set((input.tagIds??[]).map(clean))],type:input.type});
}};
export const teamSchema={safeParse(input){
  if(!input||typeof input!=='object')return bad('JSON object required');
  const title=clean(input.title), description=clean(input.description);
  if(!title||title.length>120)return bad('Title is required');
  if(description.length>4000)return bad('Description is too long');
  if(input.categoryId!=null&&!str(input.categoryId,120))return bad('Invalid category');
  if(!stringArray(input.tagIds??[],10,120))return bad('Invalid tags');
  if(!Array.isArray(input.members)||input.members.length<2||input.members.length>12)return bad('Choose between two and twelve bots');
  const members=input.members.map(m=>({botId:clean(m?.botId),role:m?.role==null?null:clean(m.role),description:m?.description==null?null:clean(m.description)}));
  if(members.some(m=>!m.botId||m.role?.length>80||m.description?.length>500))return bad('Invalid team member');
  if(new Set(members.map(m=>m.botId)).size!==members.length)return bad('Each bot can only be added to a team once');
  const ids=new Set(members.map(m=>m.botId)), links=Array.isArray(input.links)?input.links:[];
  if(links.length>40)return bad('Too many handoffs');
  const seen=new Set(),cleanLinks=[];
  for(const l of links){const fromBotId=clean(l?.fromBotId),toBotId=clean(l?.toBotId),label=clean(l?.label);if(!fromBotId||!toBotId||label.length>200)return bad('Invalid handoff');if(fromBotId===toBotId)return bad('A bot cannot hand off to itself');if(!ids.has(fromBotId)||!ids.has(toBotId))return bad('Handoffs can only connect bots of the team');const key=fromBotId+'>'+toBotId;if(seen.has(key))return bad('Each handoff can only be added once');seen.add(key);cleanLinks.push({fromBotId,toBotId,label});}
  return ok({title,description,categoryId:input.categoryId??null,tagIds:[...new Set((input.tagIds??[]).map(clean))],members,links:cleanLinks});
}};
