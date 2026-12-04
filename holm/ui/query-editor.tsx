import React from 'react';
// The upstream popover normally downloads Monaco. Use an offline, keyboard-
// accessible field for the same query instead of loading a third-party script.
export default function QueryEditor({value,onChange,height}){return <textarea aria-label="Hugging Face dataset SQL" dir="ltr" value={value} onChange={e=>onChange(e.target.value)} spellCheck={false} style={{height}} className="block w-full resize-none bg-background p-2 font-mono text-xs"/>;}
