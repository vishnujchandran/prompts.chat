// The private TEXT form does not mount AI/media/skill controls. It must not enumerate
// another member's identity for collaborator lookup or send prompt text to a provider.
export const ContributorSearch=()=> <p className="text-sm text-muted-foreground">Private to you.</p>;
export function PromptBuilder(){throw Error('AI generation not configured');}
export function MediaGenerator(){throw Error('Media generation not configured');}
export function SkillEditor(){throw Error('Skill authoring not enabled');}
