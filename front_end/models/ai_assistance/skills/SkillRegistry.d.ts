import type { Skill, SkillName } from './Skill.js';
export declare const SKILLS: Record<SkillName, Skill>;
/**
 * Returns the skills currently enabled at runtime.
 */
export declare function getAvailableSkills(): Skill[];
