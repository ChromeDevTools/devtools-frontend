import { type LitTemplate, type TemplateResult } from '../../../ui/lit/lit.js';
import type { MetricRating } from './Utils.js';
export type CompareRating = 'better' | 'worse' | 'similar';
export declare function renderCompareText(options: {
    metric: string;
    rating: MetricRating;
    localValue: TemplateResult;
    compare?: CompareRating;
}): LitTemplate;
export declare function renderDetailedCompareText(options: {
    metric: string;
    localRating: MetricRating;
    localValue: TemplateResult;
    percent: string;
    fieldValue: TemplateResult;
    fieldRating?: MetricRating;
}): LitTemplate;
