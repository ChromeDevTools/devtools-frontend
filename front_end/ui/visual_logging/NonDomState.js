let registry = new WeakMap();
let registrations = new WeakMap();
function getLoggables(parent) {
    return registry.get(parent || nullParent) || [];
}
export function registerLoggable(loggable, config, parent, size) {
    const registration = { loggable, config, parent, size };
    const values = getLoggables(parent);
    values.push(registration);
    registry.set(parent || nullParent, values);
    registrations.set(loggable, registration);
}
export function getNonDomLoggable(loggable) {
    return registrations.get(loggable);
}
export function hasNonDomLoggables(parent) {
    return registry.has(parent || nullParent);
}
export function getNonDomLoggables(parent) {
    return [...getLoggables(parent)];
}
export function unregisterLoggable(loggable) {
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
    }
    else {
        registry.delete(parentKey);
    }
}
export function unregisterLoggables(parent) {
    for (const entry of getLoggables(parent)) {
        registrations.delete(entry.loggable);
    }
    registry.delete(parent || nullParent);
}
export function unregisterAllLoggables() {
    registry = new WeakMap();
    registrations = new WeakMap();
}
const nullParent = {};
//# sourceMappingURL=NonDomState.js.map