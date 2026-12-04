import type * as Protocol from '../../generated/protocol.js';
import { ProfileNode, ProfileTreeModel } from './ProfileTreeModel.js';
interface LegacyProfileNode {
    id: number;
    callFrame?: undefined;
    functionName: string;
    scriptId: Protocol.Runtime.ScriptId;
    url: string;
    lineNumber: number;
    columnNumber: number;
    hitCount?: number;
    positionTicks?: Protocol.Profiler.PositionTickInfo[];
    deoptReason?: string;
}
export declare class CPUProfileNode extends ProfileNode {
    id: number;
    self: number;
    positionTicks: Protocol.Profiler.PositionTickInfo[] | undefined;
    deoptReason: string | null;
    constructor(node: Protocol.Profiler.ProfileNode | LegacyProfileNode, samplingInterval: number);
}
export declare class CPUProfileDataModel extends ProfileTreeModel {
    #private;
    profileStartTime: number;
    profileEndTime: number;
    timestamps: number[];
    samples: number[] | undefined;
    /**
     * Contains trace ids assigned to samples, if any. Trace ids are
     * keyed by the sample index in the profile. These are only created
     * for CPU profiles coming from traces.
     */
    traceIds?: Record<string, number>;
    /**
     * Each item in the `lines` array contains the script line executing
     * when the sample in that array position was taken.
     */
    lines?: number[];
    /**
     * Same as `lines` above, but with the script column.
     */
    columns?: number[];
    totalHitCount: number;
    profileHead: CPUProfileNode;
    gcNode?: ProfileNode;
    programNode?: ProfileNode;
    idleNode?: ProfileNode;
    constructor(profile: ExtendedProfile);
    /**
     * Traverses the call tree derived from the samples calling back when a call is opened
     * and when it's closed
     */
    forEachFrame(openFrameCallback: (depth: number, node: ProfileNode, sampleIndex: number, timestamp: number) => void, closeFrameCallback: (depth: number, node: ProfileNode, sampleIndex: number, timestamp: number, dur: number, selfTime: number) => void, startTime?: number, stopTime?: number): void;
    /**
     * Returns the node that corresponds to a given index of a sample.
     */
    nodeByIndex(index: number): ProfileNode | null;
    /**
     * Returns the node that corresponds to a given node id.
     */
    nodeById(nodeId: number): ProfileNode | null;
    nodes(): ProfileNode[] | null;
}
/** Format used by profiles coming from traces. **/
export type ExtendedProfileNode = Protocol.Profiler.ProfileNode & {
    parent?: number;
};
export type ExtendedProfile = Protocol.Profiler.Profile & {
    nodes: Protocol.Profiler.ProfileNode[] | ExtendedProfileNode[];
    lines?: number[];
    columns?: number[];
    /**
     * A sample can be manually collected with v8::CpuProfiler::collectSample.
     * When this is done an id (trace id) can be passed to the API to
     * identify the collected sample in the resulting CPU profile. We
     * do this for several trace events, to efficiently calculate their
     * stack trace and improve the JS flamechart we build.
     *
     * This property, only present if there's any trace id provided within profileChunks,
     * contains the mapping of the trace ids with the shape traceId -> nodeId.
     */
    traceIds?: Record<string, number>;
};
export {};
