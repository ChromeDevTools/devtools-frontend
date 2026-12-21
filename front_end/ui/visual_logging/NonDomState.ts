// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import type {Loggable} from './Loggable.js';
import type {LoggingConfig} from './LoggingConfig.js';

export interface LoggableRegistration {
  loggable: Loggable;
  config: LoggingConfig;
  parent?: Loggable;
  size?: DOMRect;
}

let registry = new WeakMap<Loggable, LoggableRegistration[]>();
let registrations = new WeakMap<Loggable, LoggableRegistration>();

function getLoggables(parent?: Loggable): LoggableRegistration[] {
  return registry.get(parent || nullParent) || [];
}

export function registerLoggable(loggable: Loggable, config: LoggingConfig, parent?: Loggable, size?: DOMRect): void {
  const registration: LoggableRegistration = {loggable, config, parent, size};
  const values = getLoggables(parent);
  values.push(registration);
  registry.set(parent || nullParent, values);
  registrations.set(loggable, registration);
}

export function getNonDomLoggable(loggable: Loggable): LoggableRegistration|undefined {
  return registrations.get(loggable);
}

export function hasNonDomLoggables(parent?: Loggable): boolean {
  return registry.has(parent || nullParent);
}

export function getNonDomLoggables(parent?: Loggable): LoggableRegistration[] {
  return [...getLoggables(parent)];
}

export function unregisterLoggable(loggable: Loggable): void {
  const registration = registrations.get(loggable);
  if (!registration) {
    return;
  }
  registrations.delete(loggable);
  const parentKey = registration.parent || nullParent;
  const values = registry.get(parentKey);
  if (!values) {
    return;
  }
  const remaining = values.filter(entry => entry.loggable !== loggable);
  if (remaining.length) {
    registry.set(parentKey, remaining);
  } else {
    registry.delete(parentKey);
  }
}

export function unregisterLoggables(parent?: Loggable): void {
  for (const entry of getLoggables(parent)) {
    registrations.delete(entry.loggable);
  }
  registry.delete(parent || nullParent);
}

export function unregisterAllLoggables(): void {
  registry = new WeakMap();
  registrations = new WeakMap();
}

const nullParent = {};
