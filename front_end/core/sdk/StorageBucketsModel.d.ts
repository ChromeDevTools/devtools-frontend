import type * as ProtocolProxyApi from '../../generated/protocol-proxy-api.js';
import type * as Protocol from '../../generated/protocol.js';
import { SDKModel } from './SDKModel.js';
import { type Target } from './Target.js';
export declare class StorageBucketsModel extends SDKModel<EventTypes> implements ProtocolProxyApi.StorageDispatcher {
    #private;
    readonly storageAgent: ProtocolProxyApi.StorageApi;
    constructor(target: Target);
    getBuckets(): Set<Protocol.Storage.StorageBucketInfo>;
    getBucketsForStorageKey(storageKey: string): Set<Protocol.Storage.StorageBucketInfo>;
    getDefaultBucketForStorageKey(storageKey: string): Protocol.Storage.StorageBucketInfo | null;
    getBucketById(bucketId: string): Protocol.Storage.StorageBucketInfo | null;
    getBucketByName(storageKey: string, bucketName?: string): Protocol.Storage.StorageBucketInfo | null;
    deleteBucket(bucket: Protocol.Storage.StorageBucket): void;
    enable(): void;
    storageBucketCreatedOrUpdated({ bucketInfo }: Protocol.Storage.StorageBucketCreatedOrUpdatedEvent): void;
    storageBucketDeleted({ bucketId }: Protocol.Storage.StorageBucketDeletedEvent): void;
}
export declare const enum Events {
    BUCKET_ADDED = "BucketAdded",
    BUCKET_REMOVED = "BucketRemoved",
    BUCKET_CHANGED = "BucketChanged"
}
export interface BucketEvent {
    model: StorageBucketsModel;
    bucketInfo: Protocol.Storage.StorageBucketInfo;
}
export interface EventTypes {
    [Events.BUCKET_ADDED]: BucketEvent;
    [Events.BUCKET_REMOVED]: BucketEvent;
    [Events.BUCKET_CHANGED]: BucketEvent;
}
