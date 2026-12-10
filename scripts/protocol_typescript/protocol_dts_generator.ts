// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/*
 * this script was taken from https://github.com/ChromeDevTools/devtools-protocol/tree/master/scripts
 * and adjusted slightly to fit within devtools-frontend
 *
 * Usage:
 *   node protocol_dts_generator.ts --output-dir <dir> <protocol.json>...
 *
 * Writes protocol.ts, protocol-mapping.d.ts, protocol-proxy-api.d.ts,
 * InspectorBackendCommands.ts and InspectorBackendMetadata.ts into <dir> from
 * the domains of the given PDL-derived protocol JSON files. The command line
 * matches the copy of this script in Chromium
 * (third_party/blink/public/devtools_protocol/scripts).
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import {parseArgs} from 'node:util';

import type {Protocol, ProtocolSchema} from './protocol_schema.js';

// Allowlist of CDP domains generated for DevTools. Only domains actively used
// by DevTools are included so that unused or deprecated domains (e.g. Console)
// are not emitted. Keep sorted.
const includedDomains = new Set([
  'Accessibility', 'Ads',
  'Animation',     'Audits',
  'Autofill',      'BackgroundService',
  'Browser',       'CSS',
  'CacheStorage',  'CrashReportContext',
  'DOM',           'DOMDebugger',
  'DOMSnapshot',   'DOMStorage',
  'Debugger',      'DeviceOrientation',
  'Emulation',     'EventBreakpoints',
  'Extensions',    'Fetch',
  'HeapProfiler',  'IO',
  'IndexedDB',     'Input',
  'Inspector',     'LayerTree',
  'Log',           'Media',
  'Memory',        'Network',
  'Overlay',       'Page',
  'Performance',   'Preload',
  'Profiler',      'Runtime',
  'Security',      'ServiceWorker',
  'Storage',       'SystemInfo',
  'Target',        'Tracing',
  'WebAudio',      'WebAuthn',
  'WebMCP',
]);

let numIndents = 0;
let emitStr = '';

const emit = (str: string) => {
  emitStr += str;
};

const getIndent = () => '  '.repeat(numIndents);  // 2 spaced indents

const emitIndent = () => {
  emitStr += getIndent();
};

const emitLine = (str?: string) => {
  if (str) {
    emitIndent();
    emit(`${str}\n`);
  } else {
    emit('\n');
  }
};

const emitOpenBlock = (str: string, openChar = ' {') => {
  emitLine(`${str}${openChar}`);
  numIndents++;
};

const emitCloseBlock = (closeChar = '}') => {
  numIndents--;
  emitLine(closeChar);
};

const emitHeaderComments = () => {
  emitLine('// Copyright 2020 The Chromium Authors');
  emitLine('// Use of this source code is governed by a BSD-style license that can be');
  emitLine('// found in the LICENSE file.');
  emitLine();
  emitLine('/**');
  emitLine(' * This file is auto-generated, do not edit manually. *');
  emitLine(' */');
  emitLine();
};

const emitModule = (domains: Protocol.Domain[]) => {
  emitHeaderComments();
  emitGlobalTypeDefs();
  domains.forEach(emitDomain);
};

const emitGlobalTypeDefs = () => {
  emitLine();
  emitLine('export type integer = number;');
  emitLine('export type binary = string;');
  emitLine('export type EnumerableEnum<T> = {[K in keyof T]: T[K]};');
  emitLine('export interface ProtocolResponseWithError {');
  numIndents++;
  emitLine('/** Returns an error message if the request failed. */');
  emitLine('getError(): string|undefined;');
  numIndents--;
  emitLine('}');
  emitLine('type OpaqueType<Tag extends string> = {protocolOpaqueTypeTag: Tag};');
  emitLine('type OpaqueIdentifier<RepresentationType, Tag extends string> = RepresentationType&OpaqueType<Tag>;');
};

const emitDomain = (domain: Protocol.Domain) => {
  const domainName = toTitleCase(domain.domain);
  emitLine();
  emitTsComment(domain);
  emitOpenBlock(`export namespace ${domainName}`);
  if (domain.types) {
    domain.types.forEach(emitDomainType.bind(null, domain));
  }
  if (domain.commands) {
    domain.commands.forEach(emitCommand);
  }
  if (domain.events) {
    domain.events.forEach(emitEvent);
  }
  emitCloseBlock();
};

const getCommentLines = (description: string) => {
  return description.split(/\r?\n/g).map(l => l ? l : '');
};

const emitTsComment =
    (object: Protocol.Event|Protocol.PropertyType|Protocol.DomainType|Protocol.Command|Protocol.Domain) => {
      const commentLines = object.description ? getCommentLines(object.description) : [];
      if ('deprecated' in object && object.deprecated) {
        commentLines.push('@deprecated');
      }

      if (commentLines.length) {
        emitDescription(commentLines);
      }
    };

const emitDescription = (lines: string[]) => {
  emitLine('/**');
  lines.map(l => l ? emitLine(` * ${l.replaceAll('*/', '*\\/')}`) : emitLine(' *'));
  emitLine(' */');
};

const isPropertyInlineEnum = (prop: Protocol.ProtocolType): boolean => {
  if ('$ref' in prop) {
    return false;
  }
  return prop.type === 'string' && prop.enum !== null && prop.enum !== undefined;
};

const getPropertyDef = (interfaceName: string, prop: Protocol.PropertyType): string => {
  // Quote key if it has a . in it.
  const propName = prop.name.includes('.') ? `'${prop.name}'` : prop.name;
  let type: string;
  if (isPropertyInlineEnum(prop)) {
    type = interfaceName + toTitleCase(prop.name);
  } else {
    type = getPropertyType(interfaceName, prop);
  }
  return `${propName}${prop.optional ? '?' : ''}: ${type}`;
};

const getPropertyType = (interfaceName: string, prop: Protocol.ProtocolType): string => {
  if ('$ref' in prop) {
    return prop.$ref;
  }
  if (prop.type === 'array') {
    return `${getPropertyType(interfaceName, prop.items)}[]`;
  }
  if (prop.type === 'object') {
    if (!prop.properties) {
      // TODO: actually 'any'? or can use generic '[key: string]: string'?
      return 'any';
    }
    // hack: access indent, \n directly
    let objStr = '{\n';
    numIndents++;
    objStr += prop.properties.map(p => `${getIndent()}${getPropertyDef(interfaceName, p)};\n`).join('');
    numIndents--;
    objStr += `${getIndent()}}`;
    return objStr;
  }
  return prop.type;
};

const emitProperty = (interfaceName: string, prop: Protocol.PropertyType) => {
  emitTsComment(prop);
  emitLine(`${getPropertyDef(interfaceName, prop)};`);
};

const emitInterface = (interfaceName: string, props?: Protocol.PropertyType[], optionalExtendsClause = '') => {
  emitOpenBlock(`export interface ${interfaceName}${optionalExtendsClause}`);
  props ? props.forEach(prop => emitProperty(interfaceName, prop)) : emitLine('[key: string]: string;');
  emitCloseBlock();
};

const emitEnum = (enumName: string, enumValues: string[]) => {
  emitOpenBlock(`export const enum ${enumName}`);
  enumValues.forEach(value => {
    emitLine(`${fixCamelCase(value)} = '${value}',`);
  });
  emitCloseBlock();
};

const fixCamelCase = (name: string): string => {
  let prefix = '';
  let result = name;
  if (name[0] === '-') {
    prefix = 'Negative';
    result = name.substring(1);
  }
  const refined = result.split('-').map(toTitleCase).join('');
  return prefix + refined.replace(/HTML|XML|WML|API/i, match => match.toUpperCase());
};

const emitInlineEnumForDomainType = (type: Protocol.DomainType) => {
  if (type.type === 'object') {
    emitInlineEnums(type.id, type.properties);
  }
};

const emitInlineEnumsForCommands = (command: Protocol.Command) => {
  emitInlineEnums(toCmdRequestName(command.name), command.parameters);
  emitInlineEnums(toCmdResponseName(command.name), command.returns);
};

const emitInlineEnumsForEvents = (event: Protocol.Event) => {
  emitInlineEnums(toEventPayloadName(event.name), event.parameters);
};

const emitInlineEnums = (prefix: string, propertyTypes?: Protocol.PropertyType[]) => {
  if (!propertyTypes) {
    return;
  }
  for (const type of propertyTypes) {
    if (isPropertyInlineEnum(type)) {
      emitLine();
      const enumName = prefix + toTitleCase(type.name);
      emitEnum(enumName, (type as Protocol.StringType).enum ?? []);
    }
  }
};

// Please keep the keys sorted.
const identifierTypesOverride = new Map([
  ['IO.StreamHandle', true],
  ['Page.ScriptIdentifier', true],
]);

function isIdentifierTypeName(identifierName: string): boolean {
  const looksLikeIdentifierName = identifierName.endsWith('Id') || identifierName.endsWith('ID');
  const override = identifierTypesOverride.get(identifierName);
  return looksLikeIdentifierName && override !== false || override || false;
}

const emitDomainType = (domain: Protocol.Domain, type: Protocol.DomainType) => {
  // Check if this type is an object that declares inline enum types for some of its properties.
  // These inline enums must be emitted first.
  emitInlineEnumForDomainType(type);

  emitLine();
  emitTsComment(type);

  if (type.type === 'object') {
    emitInterface(type.id, type.properties);
  } else if (type.type === 'string' && type.enum) {
    // Explicit enums declared as separate types that inherit from 'string'.
    emitEnum(type.id, type.enum);
  } else if (isIdentifierTypeName(`${domain.domain}.${type.id}`)) {
    const representationType = getPropertyType(type.id, type);
    const tag = `Protocol.${domain.domain}.${type.id}`;
    const opaqueType = `OpaqueIdentifier<${representationType}, '${tag}'>`;
    emitLine(`export type ${type.id} = ${opaqueType};`);
  } else {
    emitLine(`export type ${type.id} = ${getPropertyType(type.id, type)};`);
  }
};

const toTitleCase = (str: string) => str[0].toUpperCase() + str.substr(1);

const toCmdRequestName = (commandName: string) => `${toTitleCase(commandName)}Request`;

const toCmdResponseName = (commandName: string) => `${toTitleCase(commandName)}Response`;

const emitCommand = (command: Protocol.Command) => {
  emitInlineEnumsForCommands(command);

  // TODO(bckenny): should description be emitted for params and return types?
  if (command.parameters) {
    emitLine();
    emitInterface(toCmdRequestName(command.name), command.parameters);
  }

  if (command.returns) {
    emitLine();
    emitInterface(toCmdResponseName(command.name), command.returns, ' extends ProtocolResponseWithError');
  }
};

const toEventPayloadName = (eventName: string) => `${toTitleCase(eventName)}Event`;

const emitEvent = (event: Protocol.Event) => {
  if (!event.parameters) {
    return;
  }

  emitInlineEnumsForEvents(event);

  emitLine();
  emitTsComment(event);
  emitInterface(toEventPayloadName(event.name), event.parameters);
};

const getEventMapping =
    (event: Protocol.Event, domainName: string, modulePrefix: string): Protocol.RefType&Protocol.PropertyBaseType => {
      // Use TS3.0+ tuples
      const payloadType = event.parameters ? `[${modulePrefix}.${domainName}.${toEventPayloadName(event.name)}]` : '[]';

      return {
        // domain-prefixed name since it will be used outside of the module.
        name: `${domainName}.${event.name}`,
        description: event.description,
        $ref: payloadType,
      };
    };

const isWeakInterface = (params: Protocol.PropertyType[]): boolean => {
  return params.every(p => Boolean(p.optional));
};

const getCommandMapping = (command: Protocol.Command, domainName: string,
                           modulePrefix: string): Protocol.ObjectType&Protocol.PropertyBaseType => {
  const prefix = `${modulePrefix}.${domainName}.`;
  // Use TS3.0+ tuples for paramsType
  let requestType = '[]';
  if (command.parameters) {
    const optional = isWeakInterface(command.parameters) ? '?' : '';
    requestType = '[' + prefix + toCmdRequestName(command.name) + optional + ']';
  }
  const responseType = command.returns ? prefix + toCmdResponseName(command.name) : 'void';

  return {
    type: 'object',
    name: `${domainName}.${command.name}`,
    description: command.description,
    properties: [
      {
        name: 'paramsType',
        $ref: requestType,
      },
      {
        name: 'returnType',
        $ref: responseType,
      },
    ],
  };
};

const emitMapping = (moduleName: string, protocolModuleName: string, domains: Protocol.Domain[]) => {
  moduleName = toTitleCase(moduleName);
  emitHeaderComments();
  emitLine();
  emitLine('import type * as Protocol from \'./protocol.js\'');
  emitLine();
  emitDescription(['Mappings from protocol event and command names to the types required for them.']);
  emitOpenBlock(`export namespace ${moduleName}`);

  const protocolModulePrefix = toTitleCase(protocolModuleName);
  const eventDefs = domains
                        .map(d => {
                          const domainName = toTitleCase(d.domain);
                          return (d.events || []).map(e => getEventMapping(e, domainName, protocolModulePrefix));
                        })
                        .flat();
  emitInterface('Events', eventDefs);

  emitLine();

  const commandDefs = domains
                          .map(d => {
                            const domainName = toTitleCase(d.domain);
                            return (d.commands || []).map(c => getCommandMapping(c, domainName, protocolModulePrefix));
                          })
                          .flat();
  emitInterface('Commands', commandDefs);

  emitCloseBlock();
  emitLine();
  emitLine(`export default ${moduleName};`);
};

const emitApiCommand = (command: Protocol.Command, domainName: string, modulePrefix: string) => {
  const prefix = `${modulePrefix}.${domainName}.`;
  emitTsComment(command);
  const params = command.parameters ? `params: ${prefix}${toCmdRequestName(command.name)}` : '';
  const response =
      command.returns ? `${prefix}${toCmdResponseName(command.name)}` : 'Protocol.ProtocolResponseWithError';
  emitLine(`invoke_${command.name}(${params}): Promise<${response}>;`);
  emitLine();
};

const emitApiEvent = (event: Protocol.Event, domainName: string, modulePrefix: string) => {
  const prefix = `${modulePrefix}.${domainName}.`;
  emitTsComment(event);
  const params = event.parameters ? `params: ${prefix}${toEventPayloadName(event.name)}` : '';
  // Event handlers are optional, so that dispatchers only need to implement the
  // events they care about. Adding new events to the protocol therefore doesn't
  // require changes to existing dispatchers.
  emitLine(`${event.name}?(${params}): void;`);
  emitLine();
};

const emitDomainApi = (domain: Protocol.Domain, modulePrefix: string) => {
  emitLine();
  const domainName = toTitleCase(domain.domain);
  if (domainName.startsWith('I')) {
    emitLine('// eslint thinks this is us prefixing our interfaces but it\'s not!');
    emitLine('// eslint-disable-next-line @typescript-eslint/interface-name-prefix');
  }
  emitOpenBlock(`export interface ${domainName}Api`);
  if (domain.commands) {
    domain.commands.forEach(c => emitApiCommand(c, domainName, modulePrefix));
  }
  emitCloseBlock();
  emitOpenBlock(`export interface ${domainName}Dispatcher`);
  if (domain.events) {
    domain.events.forEach(e => emitApiEvent(e, domainName, modulePrefix));
  }
  emitCloseBlock();
};

const emitApi = (moduleName: string, protocolModuleName: string, domains: Protocol.Domain[]) => {
  moduleName = toTitleCase(moduleName);
  emitHeaderComments();
  emitLine();
  emitLine('import type * as Protocol from \'./protocol.js\'');
  emitLine();
  emitDescription(['API generated from Protocol commands and events.']);
  emitOpenBlock(`declare namespace ${moduleName}`);

  emitLine();
  emitLine('export type ProtocolDomainName = keyof ProtocolApi;');

  emitLine();
  emitOpenBlock('export interface ProtocolApi');
  domains.forEach(d => {
    emitLine(`${d.domain}: ${d.domain}Api;`);
    emitLine();
  });
  emitCloseBlock();

  emitLine();
  emitOpenBlock('export interface ProtocolDispatchers');
  domains.forEach(d => {
    emitLine(`${d.domain}: ${d.domain}Dispatcher;`);
    emitLine();
  });
  emitCloseBlock();

  emitLine();
  const protocolModulePrefix = toTitleCase(protocolModuleName);
  domains.forEach(d => emitDomainApi(d, protocolModulePrefix));
  emitCloseBlock();
  emitLine();
  emitLine('export = ProtocolProxyApi;');
};

const toRawJsType = (jsonType: string): string => {
  switch (jsonType) {
    case 'boolean':
      return 'boolean';
    case 'string':
    case 'binary':
      return 'string';
    case 'array':
      return 'array';
    case 'object':
      return 'object';
    case 'integer':
    case 'number':
      return 'number';
    case 'any':
      return 'any';
    default:
      throw new Error(`Unknown protocol type: ${jsonType}`);
  }
};

const buildRawTypeMap = (domains: Protocol.Domain[]): Map<string, Map<string, string>> => {
  const typeMap = new Map<string, Map<string, string>>();
  for (const domain of domains) {
    const domainTypes = new Map<string, string>();
    typeMap.set(domain.domain, domainTypes);
    for (const type of domain.types ?? []) {
      domainTypes.set(type.id, toRawJsType(type.type));
    }
  }
  return typeMap;
};

const resolveRawJsType = (
    param: Protocol.ProtocolType,
    scopeDomain: string,
    typeMap: Map<string, Map<string, string>>,
    ): string => {
  if ('$ref' in param) {
    const dotIndex = param.$ref.indexOf('.');
    const domainName = dotIndex === -1 ? scopeDomain : param.$ref.slice(0, dotIndex);
    const typeName = dotIndex === -1 ? param.$ref : param.$ref.slice(dotIndex + 1);
    const rawType = typeMap.get(domainName)?.get(typeName);
    if (!rawType) {
      throw new Error(`Unknown protocol $ref: ${domainName}.${typeName}`);
    }
    return rawType;
  }
  return toRawJsType(param.type);
};

const formatBackendDescription = (description = ''): string => {
  return description.replace(/\r\n|\r|\n/g, ' ');
};

const qualifyTypeRef = (ref: string, domainName: string): string => {
  return ref.includes('.') ? ref : `${domainName}.${ref}`;
};

const emitBackendEnum = (enumName: string, values: string[]) => {
  const members = values.map(value => `${fixCamelCase(value)}: ${JSON.stringify(value)}`).join(', ');
  emitLine(`inspectorBackend.registerEnum(${JSON.stringify(enumName)}, {${members}});`);
};

const convertBackendParameter = (
    param: Protocol.PropertyType|Protocol.DomainType,
    domainName: string,
    enumName: string|null,
    typeMap: Map<string, Map<string, string>>,
    ): string => {
  const name = 'name' in param ? param.name : param.id;
  const description = formatBackendDescription(param.description);
  const jsBindType = resolveRawJsType(param, domainName, typeMap);

  let typeRef: string|null = '$ref' in param ? qualifyTypeRef(param.$ref, domainName) : null;
  if (jsBindType === 'array' && 'items' in param && param.items) {
    if ('$ref' in param.items) {
      typeRef = qualifyTypeRef(param.items.$ref, domainName);
    } else if ('type' in param.items) {
      typeRef = param.items.type;
    }
  }
  if (isPropertyInlineEnum(param) && enumName) {
    typeRef = enumName;
  }

  return JSON.stringify({
    name,
    type: jsBindType,
    optional: Boolean('optional' in param && param.optional),
    description,
    typeRef,
  });
};

const emitInspectorBackendCommands = (domains: Protocol.Domain[]) => {
  emitLine('// Copyright 2020 The Chromium Authors');
  emitLine('// Use of this source code is governed by a BSD-style license that can be');
  emitLine('// found in the LICENSE file.');
  emitLine('// File is generated by scripts/protocol_typescript/protocol_dts_generator.ts');
  emitLine();
  emitLine();
  emitLine('export interface InspectorBackendAPI {');
  emitLine('  registerCommand(command: string): void;');
  emitLine('  registerEnum(type: string, values: Record<string, string>): void;');
  emitLine('  registerEvent(event: string, params: string[]): void;');
  emitLine('}');
  emitLine();
  emitLine('export function registerCommands(inspectorBackend: InspectorBackendAPI): void {');
  emitLine();
  emitLine();

  for (const domain of domains) {
    const domainName = domain.domain;
    emitLine(`// ${domainName}.`);

    for (const type of domain.types ?? []) {
      if (type.type === 'string' && type.enum) {
        emitBackendEnum(`${domainName}.${type.id}`, type.enum);
      } else if (type.type === 'object') {
        for (const prop of type.properties ?? []) {
          if (isPropertyInlineEnum(prop)) {
            emitBackendEnum(
                `${domainName}.${type.id}${toTitleCase(prop.name)}`,
                (prop as Protocol.StringType).enum ?? [],
            );
          }
        }
      }
    }

    for (const event of domain.events ?? []) {
      for (const param of event.parameters ?? []) {
        if (isPropertyInlineEnum(param)) {
          emitBackendEnum(
              `${domainName}.${toTitleCase(event.name)}Event${toTitleCase(param.name)}`,
              (param as Protocol.StringType).enum ?? [],
          );
        }
      }
      const eventParams = JSON.stringify((event.parameters ?? []).map(param => param.name));
      emitLine(`inspectorBackend.registerEvent(${JSON.stringify(`${domainName}.${event.name}`)}, ${eventParams});`);
    }

    for (const command of domain.commands ?? []) {
      for (const param of command.parameters ?? []) {
        if (isPropertyInlineEnum(param)) {
          const enumName = `${domainName}.${toTitleCase(command.name)}Request${toTitleCase(param.name)}`;
          emitBackendEnum(enumName, (param as Protocol.StringType).enum ?? []);
        }
      }
      emitLine(`inspectorBackend.registerCommand(${JSON.stringify(`${domainName}.${command.name}`)});`);
    }

    emitLine();
  }

  emitLine('}');
};

const emitInspectorBackendMetadata = (domains: Protocol.Domain[], allDomains: Protocol.Domain[]) => {
  const typeMap = buildRawTypeMap(allDomains);

  emitLine('// Copyright 2026 The Chromium Authors');
  emitLine('// Use of this source code is governed by a BSD-style license that can be');
  emitLine('// found in the LICENSE file.');
  emitLine('// File is generated by scripts/protocol_typescript/protocol_dts_generator.ts');
  emitLine();
  emitLine();
  emitLine('export interface CommandParameter {');
  emitLine('  name: string;');
  emitLine('  type: string;');
  emitLine('  optional: boolean;');
  emitLine('  description: string;');
  emitLine('  typeRef: string|null;');
  emitLine('}');
  emitLine();
  emitLine('export interface CommandMetadata {');
  emitLine('  parameters: CommandParameter[];');
  emitLine('  description: string;');
  emitLine('  replyArgs: string[];');
  emitLine('}');
  emitLine();
  emitLine('export interface ProtocolMetadata {');
  emitLine('  commands: Map<string, CommandMetadata>;');
  emitLine('  types: Map<string, CommandParameter[]>;');
  emitLine('}');
  emitLine();
  emitOpenBlock('export function getProtocolMetadata(): ProtocolMetadata');
  emitLine('const commands = new Map<string, CommandMetadata>();');
  emitLine('const types = new Map<string, CommandParameter[]>();');
  emitLine();

  for (const domain of domains) {
    const domainName = domain.domain;
    emitLine(`// ${domainName}.`);

    for (const command of domain.commands ?? []) {
      const cmdParams: string[] = [];
      for (const param of command.parameters ?? []) {
        let enumName: string|null = null;
        if (isPropertyInlineEnum(param)) {
          enumName = `${domainName}.${toTitleCase(command.name)}Request${toTitleCase(param.name)}`;
        }
        cmdParams.push(convertBackendParameter(param, domainName, enumName, typeMap));
      }
      const replyArgs = JSON.stringify((command.returns ?? []).map(ret => ret.name));
      const description = JSON.stringify(formatBackendDescription(command.description));
      emitLine(
          `commands.set(${JSON.stringify(`${domainName}.${command.name}`)}, {parameters: [${
              cmdParams.join(', ')}], replyArgs: ${replyArgs}, description: ${description}});`,
      );
    }

    for (const type of domain.types ?? []) {
      if (type.type === 'object' && type.properties) {
        const props = type.properties.map(prop => convertBackendParameter(prop, domainName, null, typeMap));
        emitLine(`types.set(${JSON.stringify(`${domainName}.${type.id}`)}, [${props.join(', ')}]);`);
      } else if (type.type === 'array') {
        const param = convertBackendParameter(type, domainName, null, typeMap);
        emitLine(`types.set(${JSON.stringify(`${domainName}.${type.id}`)}, [${param}]);`);
      }
    }

    emitLine();
  }

  emitLine('return {commands, types};');
  emitCloseBlock();
};

const flushEmitToFile = (path: string) => {
  fs.writeFileSync(path, emitStr, {encoding: 'utf-8'});
  numIndents = 0;
  emitStr = '';
};

const parseCliArgs = (argv: string[]) => {
  const {values, positionals: protocolFiles} = parseArgs({
    args: argv,
    options: {
      'output-dir': {
        type: 'string',
      },
    },
    allowPositionals: true,
    strict: true,
  });
  const outputDir = values['output-dir'];
  if (!outputDir) {
    throw new Error('--output-dir is required');
  }
  if (protocolFiles.length === 0) {
    throw new Error('At least one protocol JSON file is required');
  }
  return {outputDir, protocolFiles};
};

const main = () => {
  const {outputDir, protocolFiles} = parseCliArgs(process.argv.slice(2));

  const allDomains: Protocol.Domain[] = [];
  const protocolDomains: Protocol.Domain[] = [];
  for (const file of protocolFiles) {
    const protocol = JSON.parse(fs.readFileSync(file, 'utf-8')) as ProtocolSchema;
    allDomains.push(...protocol.domains);
    protocolDomains.push(...protocol.domains.filter(({domain}) => includedDomains.has(domain)));
  }

  fs.mkdirSync(outputDir, {recursive: true});

  const destProtocolFilePath = path.join(outputDir, 'protocol.ts');
  const protocolModuleName = path.basename(destProtocolFilePath, '.ts');
  emitModule(protocolDomains);
  flushEmitToFile(destProtocolFilePath);

  const destMappingFilePath = path.join(outputDir, 'protocol-mapping.d.ts');
  const mappingModuleName = 'ProtocolMapping';
  emitMapping(mappingModuleName, protocolModuleName, protocolDomains);
  flushEmitToFile(destMappingFilePath);

  const destApiFilePath = path.join(outputDir, 'protocol-proxy-api.d.ts');
  const apiModuleName = 'ProtocolProxyApi';
  emitApi(apiModuleName, protocolModuleName, protocolDomains);
  flushEmitToFile(destApiFilePath);

  const destBackendCommandsFilePath = path.join(outputDir, 'InspectorBackendCommands.ts');
  emitInspectorBackendCommands(protocolDomains);
  flushEmitToFile(destBackendCommandsFilePath);

  const destBackendMetadataFilePath = path.join(outputDir, 'InspectorBackendMetadata.ts');
  emitInspectorBackendMetadata(protocolDomains, allDomains);
  flushEmitToFile(destBackendMetadataFilePath);
};

main();
