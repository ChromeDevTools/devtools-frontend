export interface CommandParameter {
    name: string;
    type: string;
    optional: boolean;
    description: string;
    typeRef: string | null;
}
export interface CommandMetadata {
    parameters: CommandParameter[];
    description: string;
    replyArgs: string[];
}
export interface ProtocolMetadata {
    commands: Map<string, CommandMetadata>;
    types: Map<string, CommandParameter[]>;
}
export declare function getProtocolMetadata(): ProtocolMetadata;
