// Explicit adapter for the upstream private-text authoring milestone. Fail the build on drift.
export function privateForm(source){
 const swap=(a,b)=>{if(source.split(a).length!==2)throw Error('Review pinned PromptForm: '+a.slice(0,65));source=source.replace(a,b)};
 swap('useState(() => getBuilderData())','useState(() => null)'); // no import from another identity's tab storage
 swap('const isDirty = form.formState.isDirty;', 'const committed = useRef(false); const isDirty = form.formState.isDirty;');
 swap('if (isDirty) {','if (isDirty && !committed.current) {');
 swap('const response = await fetch(url, {','const response = await writePrivatePrompt(url, {');
 swap('if (result.error === "rate_limit") {','if(result.error===\"publication_limit\"){toast.error(\"Member copy saved, but this instance has reached its public prompt limit.\");return;} if (response.status===409 || response.status===403 || response.status===401 || response.status===413) { toast.error(response.status===409?"This prompt changed in another tab. Your edits have not been saved.":response.status===413?"Prompt is too large to save.":"Session changed. Your edits have not been saved."); return; }\n        if (result.error === "rate_limit") {');
 swap('router.push(getPromptUrl(result.id || promptId, result.slug));','committed.current=true;router.push(getPromptUrl(result.id || promptId, result.slug));');
 for(const type of ['STRUCTURED','SKILL','TASTE'])swap(`<SelectItem value="${type}">`,`<SelectItem disabled value="${type}">`);
 swap('onClick={() => form.setValue("type", type)}','disabled={type!=="TEXT"} onClick={() => form.setValue("type", type)}');
 swap('{promptType !== "SKILL" && promptType !== "TASTE" && (','{false && (');
 return source+'\nimport {writePrivatePrompt} from "holm-private-io";';
}
