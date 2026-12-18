var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/third_party/i18n/i18n-impl.ts
var i18n_impl_exports = {};
__export(i18n_impl_exports, {
  I18n: () => I18n
});

// ../../front_end/third_party/i18n/localized-string-set.ts
var localized_string_set_exports = {};
__export(localized_string_set_exports, {
  LocalizedStringSet: () => LocalizedStringSet,
  RegisteredFileStrings: () => RegisteredFileStrings
});
import * as IntlMessageFormat from "../intl-messageformat/intl-messageformat.js";
var RegisteredFileStrings = class {
  constructor(filename, stringStructure, localizedMessages) {
    this.filename = filename;
    this.stringStructure = stringStructure;
    this.localizedMessages = localizedMessages;
  }
  filename;
  stringStructure;
  localizedMessages;
  localizedStringSet;
  getLocalizedStringSetFor(locale) {
    if (this.localizedStringSet) {
      return this.localizedStringSet;
    }
    const localeData = this.localizedMessages.get(locale);
    if (!localeData) {
      throw new Error(`No locale data registered for '${locale}'`);
    }
    this.localizedStringSet = new LocalizedStringSet(this.filename, this.stringStructure, locale, localeData);
    return this.localizedStringSet;
  }
};
var LocalizedStringSet = class {
  constructor(filename, stringStructure, locale, localizedMessages) {
    this.filename = filename;
    this.stringStructure = stringStructure;
    this.localizedMessages = localizedMessages;
    this.localeForFormatter = locale === "en-XA" || locale === "en-XL" ? "de-DE" : locale;
  }
  filename;
  stringStructure;
  localizedMessages;
  cachedSimpleStrings = /* @__PURE__ */ new Map();
  cachedMessageFormatters = /* @__PURE__ */ new Map();
  keyByMessage;
  /** For pseudo locales, use 'de-DE' for number formatting */
  localeForFormatter;
  getLocalizedString(message, values) {
    if (!values || Object.keys(values).length === 0) {
      return this.getSimpleLocalizedString(message);
    }
    return this.getFormattedLocalizedString(message, values);
  }
  getKeyByMessage() {
    if (!this.keyByMessage) {
      this.keyByMessage = /* @__PURE__ */ new Map();
      for (const [key, value] of Object.entries(this.stringStructure)) {
        if (!this.keyByMessage.has(value)) {
          this.keyByMessage.set(value, key);
        }
      }
    }
    return this.keyByMessage;
  }
  getMessageToTranslate(message) {
    const keyname = this.getKeyByMessage().get(message);
    if (!keyname) {
      throw new Error(`Unable to locate '${message}' in UIStrings object`);
    }
    const i18nId = `${this.filename} | ${keyname}`;
    const localeMessage = this.localizedMessages[i18nId];
    if (localeMessage) {
      return localeMessage.message;
    }
    return stripBackticks(message);
  }
  getMessageFormatterFor(message) {
    const messageToTranslate = this.getMessageToTranslate(message);
    return new IntlMessageFormat.IntlMessageFormat(messageToTranslate, this.localeForFormatter, void 0, { ignoreTag: true });
  }
  getSimpleLocalizedString(message) {
    const cachedSimpleString = this.cachedSimpleStrings.get(message);
    if (cachedSimpleString !== void 0) {
      return cachedSimpleString;
    }
    const messageToTranslate = this.getMessageToTranslate(message);
    if (!messageToTranslate.includes("{") && !messageToTranslate.includes("}") && !messageToTranslate.includes("'")) {
      this.cachedSimpleStrings.set(message, messageToTranslate);
      return messageToTranslate;
    }
    const formatter = new IntlMessageFormat.IntlMessageFormat(messageToTranslate, this.localeForFormatter, void 0, { ignoreTag: true });
    try {
      const translatedString = formatter.format();
      this.cachedSimpleStrings.set(message, translatedString);
      return translatedString;
    } catch {
      const fallbackFormatter = new IntlMessageFormat.IntlMessageFormat(stripBackticks(message), this.localeForFormatter, void 0, { ignoreTag: true });
      const translatedString = fallbackFormatter.format();
      this.cachedSimpleStrings.set(message, translatedString);
      return translatedString;
    }
  }
  getFormattedLocalizedString(message, values) {
    let formatter = this.cachedMessageFormatters.get(message);
    if (!formatter) {
      formatter = this.getMessageFormatterFor(message);
      this.cachedMessageFormatters.set(message, formatter);
    }
    try {
      return formatter.format(values);
    } catch {
      const formatter2 = new IntlMessageFormat.IntlMessageFormat(stripBackticks(message), this.localeForFormatter, void 0, { ignoreTag: true });
      return formatter2.format(values);
    }
  }
};
function stripBackticks(message) {
  return message.includes("`") ? message.replaceAll("`", "") : message;
}

// ../../front_end/third_party/i18n/i18n-impl.ts
var I18n = class {
  supportedLocales;
  localeData = /* @__PURE__ */ new Map();
  defaultLocale;
  constructor(supportedLocales, defaultLocale) {
    this.defaultLocale = defaultLocale;
    this.supportedLocales = new Set(supportedLocales);
  }
  registerLocaleData(locale, messages) {
    this.localeData.set(locale, messages);
  }
  hasLocaleDataForTest(locale) {
    return this.localeData.has(locale);
  }
  resetLocaleDataForTest() {
    this.localeData.clear();
  }
  registerFileStrings(filename, stringStructure) {
    return new RegisteredFileStrings(filename, stringStructure, this.localeData);
  }
  /**
   * Look up the best available locale for the requested language through these fall backs:
   * - exact match
   * - progressively shorter prefixes (`de-CH-1996` -> `de-CH` -> `de`)
   * - the default locale if no match is found
   */
  lookupClosestSupportedLocale(locale) {
    const canonicalLocale = Intl.getCanonicalLocales(locale)[0];
    const localeParts = canonicalLocale.split("-");
    while (localeParts.length) {
      const candidate = localeParts.join("-");
      if (this.supportedLocales.has(candidate)) {
        return candidate;
      }
      localeParts.pop();
    }
    return this.defaultLocale;
  }
};
export {
  i18n_impl_exports as I18n,
  localized_string_set_exports as LocalizedStringSet
};
//# sourceMappingURL=i18n.js.map
