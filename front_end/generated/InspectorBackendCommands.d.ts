export interface InspectorBackendAPI {
    registerCommand(command: string): void;
    registerEnum(type: string, values: Record<string, string>): void;
    registerEvent(event: string, params: string[]): void;
}
export declare function registerCommands(inspectorBackend: InspectorBackendAPI): void;
