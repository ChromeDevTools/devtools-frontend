import * as SDK from '../../core/sdk/sdk.js';
import type * as Trace from '../../models/trace/trace.js';
/**
 * The TracingSessionIdForWorker -> workerId mapping comes straight from trace
 * events, i.e. from an untrusted producer (any renderer in the recording, or a
 * trace file). Only honour it when it actually names a worker target that
 * belongs to the inspected page; never let it select an arbitrary attached
 * target such as a cross-site iframe.
 *
 * The walk starts at the target itself: when DevTools inspects a worker
 * directly (e.g. from chrome://inspect/#workers), the worker is the root target
 * and has no parent.
 */
export declare function isWorkerTargetOfInspectedPage(target: SDK.Target.Target, targetManager: SDK.TargetManager.TargetManager): boolean;
/**
 * If the event's thread was identified as belonging to a worker, this will
 * return the target representing that worker. Otherwise, we return the primary
 * page's target.
 **/
export declare function targetForEvent(parsedTrace: Trace.TraceModel.ParsedTrace, event: Trace.Types.Events.Event): SDK.Target.Target | null;
