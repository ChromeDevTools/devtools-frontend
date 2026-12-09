// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {CONSOLE_ALL_MESSAGES_SELECTOR, navigateToConsoleTab} from '../helpers/console-helpers.js';
import {togglePreferenceInSettingsTab} from '../helpers/settings-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

interface CustomPreviewState {
  headerCount: number;
  unexpandedCount: number;
  readyBodyCount: number;
  pendingStandardSectionCount: number;
  texts: string[];
}

async function clearConsole(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click('[aria-label="Clear console"]');
  await devToolsPage.waitForNone('.console-message-wrapper');
}

async function readCustomPreviewState(devToolsPage: DevToolsPage): Promise<CustomPreviewState> {
  return await devToolsPage.evaluate(selector => {
    let headerCount = 0;
    let unexpandedCount = 0;
    let readyBodyCount = 0;
    let pendingStandardSectionCount = 0;
    const visit = (root: ParentNode): void => {
      for (const el of root.querySelectorAll('*')) {
        if (el.classList.contains('custom-expandable-section-header')) {
          headerCount++;
          if (!el.classList.contains('expanded')) {
            unexpandedCount++;
          }
        } else if (el instanceof HTMLElement && el.classList.contains('custom-expandable-section-body') && !el.hidden &&
                   Boolean(el.textContent)) {
          readyBodyCount++;
        } else if (el.classList.contains('custom-expandable-section-standard-section') && !el.deepTextContent()) {
          pendingStandardSectionCount++;
        }
        if (el.shadowRoot) {
          visit(el.shadowRoot);
        }
      }
    };
    const elements = Array.from(document.querySelectorAll(selector));
    for (const el of elements) {
      visit(el);
    }
    return {
      headerCount,
      unexpandedCount,
      readyBodyCount,
      pendingStandardSectionCount,
      texts: elements.map(el => el.deepTextContent()),
    };
  }, CONSOLE_ALL_MESSAGES_SELECTOR);
}

async function enableCustomFormatters(devToolsPage: DevToolsPage, inspectedPage: InspectedPage): Promise<void> {
  await inspectedPage.goToResource('empty.html');
  await navigateToConsoleTab(devToolsPage);
  await togglePreferenceInSettingsTab(devToolsPage, 'Custom formatters', true);
  // Wait until V8 Inspector receives Runtime.setCustomObjectFormatterEnabled(true).
  await inspectedPage.evaluate(() => {
    interface ProbeFormatter {
      header: (x: {isProbe?: boolean}) => unknown;
      hasBody: () => boolean;
    }
    const w = window as unknown as {
      customFormatterActive?: boolean,
      devtoolsFormatters?: ProbeFormatter[],
    };
    w.customFormatterActive = false;
    w.devtoolsFormatters = [{
      header(x: {isProbe?: boolean}) {
        if (x?.isProbe) {
          w.customFormatterActive = true;
          return ['span', {}, 'probe'];
        }
        return null;
      },
      hasBody() {
        return false;
      },
    }];
  });

  await devToolsPage.waitForFunction(async () => {
    return await inspectedPage.evaluate(() => {
      const w = window as unknown as {customFormatterActive?: boolean};
      if (!w.customFormatterActive) {
        // eslint-disable-next-line no-console
        console.log({isProbe: true});
      }
      return Boolean(w.customFormatterActive);
    });
  });

  await devToolsPage.waitForFunction(async () => {
    return await devToolsPage.evaluate(selector => {
      return Array.from(document.querySelectorAll(selector)).some(el => el.deepTextContent() === 'probe');
    }, CONSOLE_ALL_MESSAGES_SELECTOR);
  });

  await clearConsole(devToolsPage);
}

async function expandCustomPreviewsAndGetMessages(devToolsPage: DevToolsPage, expectedMessageCount: number,
                                                  expectedHeaderCount: number): Promise<string[]> {
  await devToolsPage.waitForFunction(async () => {
    const state = await readCustomPreviewState(devToolsPage);
    return state.texts.length === expectedMessageCount && state.headerCount === expectedHeaderCount;
  });

  for (let remaining = expectedHeaderCount - 1; remaining >= 0; --remaining) {
    await devToolsPage.click('.custom-expandable-section-header:not(.expanded)');
    await devToolsPage.waitForFunction(async () => {
      const {unexpandedCount} = await readCustomPreviewState(devToolsPage);
      return unexpandedCount === remaining;
    });
  }

  return await devToolsPage.waitForFunction(async () => {
    const state = await readCustomPreviewState(devToolsPage);
    if (state.texts.length !== expectedMessageCount || state.readyBodyCount !== expectedHeaderCount ||
        state.pendingStandardSectionCount > 0 || state.texts.some(text => !text)) {
      return undefined;
    }
    return state.texts;
  });
}

describe('Console custom formatters', () => {
  it('formats objects with multiple custom formatters and preserves binding after swapping',
     async ({devToolsPage, inspectedPage}) => {
       await enableCustomFormatters(devToolsPage, inspectedPage);
       await inspectedPage.evaluate(() => {
         interface TestObject {
           name?: string;
           formattableBy1?: boolean;
           formattableBy2?: boolean;
         }
         interface Formatter {
           header: (x: TestObject) => unknown;
           hasBody: () => boolean;
           body: (x: TestObject) => unknown;
         }

         const a: TestObject = {name: 'a', formattableBy1: true};
         const b: TestObject = {name: 'b', formattableBy2: true};
         const c: TestObject = {name: 'c', formattableBy1: true, formattableBy2: true};
         const formatter1: Formatter = {
           header(x) {
             if (!x.formattableBy1) {
               return null;
             }
             return ['span', {}, 'Header formatted by 1 ', x.name];
           },
           hasBody() {
             return true;
           },
           body(x) {
             return ['span', {}, 'Body formatted by 1 ', x.name];
           },
         };
         const formatter2: Formatter = {
           header(x) {
             if (!x.formattableBy2) {
               return null;
             }
             return ['span', {}, 'Header formatted by 2 ', x.name];
           },
           hasBody() {
             return true;
           },
           body(x) {
             return ['span', {}, 'Body formatted by 2 ', x.name];
           },
         };

         const w = window as unknown as {devtoolsFormatters?: Formatter[]};
         w.devtoolsFormatters = [formatter1, formatter2];
         /* eslint-disable no-console */
         console.log(a);
         console.log(b);
         console.log(c);
         /* eslint-enable no-console */
         // Swap formatters: header and body must still be generated by the same formatter.
         w.devtoolsFormatters = [formatter2, formatter1];
       });

       const messages = await expandCustomPreviewsAndGetMessages(devToolsPage, 3, 3);
       assert.deepEqual(messages, [
         'Header formatted by 1 aBody formatted by 1 a',
         'Header formatted by 2 bBody formatted by 2 b',
         'Header formatted by 1 cBody formatted by 1 c',
       ]);
     });

  it('forwards config objects across nested custom formatters', async ({devToolsPage, inspectedPage}) => {
    await enableCustomFormatters(devToolsPage, inspectedPage);
    await inspectedPage.evaluate(() => {
      interface FormatterConfig {
        info?: string;
      }
      interface Formatter {
        header: (x: unknown, config?: FormatterConfig) => unknown;
        hasBody: (x: unknown, config?: FormatterConfig) => boolean | string | undefined;
        body: (x: unknown, config?: FormatterConfig) => unknown;
      }

      const configTest = {};
      const formatterWithConfig1: Formatter = {
        header(x, config) {
          if (x !== configTest || config) {
            return null;
          }
          return [
            'span',
            {},
            'Formatter with config ',
            ['object', {object: x, config: {info: 'additional info'}}],
          ];
        },
        hasBody() {
          return false;
        },
        body() {
          throw new Error('Unreachable');
        },
      };
      const formatterWithConfig2: Formatter = {
        header(x, config) {
          if (x !== configTest || !config) {
            return null;
          }
          return ['span', {}, 'Header ', 'info: ', config.info];
        },
        hasBody(_x, config) {
          return config?.info;
        },
        body(_x, config) {
          return ['span', {}, 'body', 'info: ', config?.info];
        },
      };

      const w = window as unknown as {devtoolsFormatters?: Formatter[]};
      w.devtoolsFormatters = [formatterWithConfig1, formatterWithConfig2];
      // eslint-disable-next-line no-console
      console.log(configTest);
    });

    const messages = await expandCustomPreviewsAndGetMessages(devToolsPage, 1, 1);
    assert.deepEqual(messages, [
      'Formatter with config Header info: additional infobodyinfo: additional info',
    ]);
  });

  it('reports an error when a self-referencing formatter exceeds the inline depth limit',
     async ({devToolsPage, inspectedPage}) => {
       await enableCustomFormatters(devToolsPage, inspectedPage);
       await inspectedPage.evaluate(() => {
         interface Formatter {
           header: (x: unknown) => unknown;
           hasBody: () => boolean;
           body: () => unknown;
         }

         const selfReferenceTest = {};
         const selfReferencingFormatter: Formatter = {
           header(x) {
             if (x !== selfReferenceTest) {
               return null;
             }
             return ['span', {}, 'Formatter with config ', ['object', {object: x}]];
           },
           hasBody() {
             return false;
           },
           body() {
             throw new Error('Unreachable');
           },
         };

         const w = window as unknown as {devtoolsFormatters?: Formatter[]};
         w.devtoolsFormatters = [selfReferencingFormatter];
         // eslint-disable-next-line no-console
         console.log(selfReferenceTest);
       });

       const messages = await expandCustomPreviewsAndGetMessages(devToolsPage, 2, 0);
       assert.deepEqual(messages, [
         'Formatter with config Formatter with config Formatter with config Formatter with config ' +
             'Formatter with config Formatter with config Formatter with config Formatter with config ' +
             'Formatter with config Formatter with config Object',
         'Custom Formatter Failed: Uncaught Too deep hierarchy of inlined custom previews',
       ]);
     });
});
