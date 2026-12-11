// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Root from '../../../core/root/root.js';
import { PerformanceTraceFormatter } from '../data_formatters/PerformanceTraceFormatter.js';
import { skill as lighthouseSkill } from './lighthouse.skill.js';
import { skill as networkSkill } from './network.skill.js';
import { skill as performanceSkill } from './performance.skill.js';
import { skill as sourcesSkill } from './sources.skill.js';
import { skill as storageSkill } from './storage.skill.js';
import { skill as stylingSkill } from './styling.skill.js';
import { skill as webmcpSkill } from './webmcp.skill.js';
export const SKILLS = {
    styling: stylingSkill,
    network: networkSkill,
    // Append compressed format descriptions as facts to deduplicate across
    // PerformanceTraceContext and learnSkills(['performance']) without inflating
    // performanceSkill.description in the unloaded skills manifest.
    performance: {
        ...performanceSkill,
        facts: [
            PerformanceTraceFormatter.networkDataFormatFact,
            PerformanceTraceFormatter.callFrameDataFormatFact,
        ],
    },
    storage: storageSkill,
    sources: sourcesSkill,
    lighthouse: lighthouseSkill,
    webmcp: {
        ...webmcpSkill,
        isEnabled: () => Boolean(Root.Runtime.hostConfig.devToolsAiAssistanceWebMcp?.enabled),
    },
};
/**
 * Returns the skills currently enabled at runtime.
 */
export function getAvailableSkills() {
    return Object.values(SKILLS).filter(skill => skill.isEnabled?.() ?? true);
}
//# sourceMappingURL=SkillRegistry.js.map