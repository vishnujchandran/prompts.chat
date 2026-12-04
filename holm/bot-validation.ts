// Bundled into api/bot-validation.js at build time; no npm or network on the node.
import {z} from 'zod';
import {botConfigSchema,botPlatformsSchema,botColorSchema,botIconSchema,botComputerRequirementsSchema,installUrlSchema} from '../src/lib/bots/schema';
export {botTeamInputSchema as teamSchema} from '../src/lib/bots/team-schema';
export const botSchema=z.object({
 title:z.string().trim().min(1).max(200), description:z.string().trim().max(500).default(''), content:z.string().trim().min(1).max(32768), isPrivate:z.boolean(),
 botPlatforms:botPlatformsSchema, botIcon:botIconSchema.nullish(),botColor:botColorSchema.nullish(),computerRequirements:botComputerRequirementsSchema,
 installUrl:z.union([z.literal(''),installUrlSchema]).default(''), botConfig:botConfigSchema, categoryId:z.string().max(120).nullish(),tagIds:z.array(z.string().max(120)).max(50).default([]),type:z.literal('BOT').optional()
}).strict();
