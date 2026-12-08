import type * as Common from '../../core/common/common.js';
export declare class JavaScriptMetadataImpl implements Common.JavaScriptMetaData.JavaScriptMetaData {
    #private;
    static instance(opts?: {
        forceNew: boolean | null;
    }): JavaScriptMetadataImpl;
    constructor();
    signaturesForNativeFunction(name: string): string[][] | null;
    signaturesForInstanceMethod(name: string, receiverClassName: string): string[][] | null;
    signaturesForStaticMethod(name: string, receiverConstructorName: string): string[][] | null;
}
