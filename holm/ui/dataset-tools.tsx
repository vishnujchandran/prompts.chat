import React from 'react';
import {HFDataStudioDropdown} from '@/components/prompts/hf-data-studio-dropdown';
import config from '../../prompts.config';
// Exactly as upstream, this opens the public Hugging Face dataset. No installation
// data, search terms, member IDs or prompt bodies are passed to the viewer.
export function DatasetTools({listing}:{listing?:'bots'|'skills'|'teams'}){
  if(config.homepage?.useCloneBranding)return null;
  return <div className="flex items-center gap-2" title="Explore the public prompts.chat dataset on Hugging Face"><HFDataStudioDropdown listing={listing} aiGenerationEnabled={false}/></div>;
}
