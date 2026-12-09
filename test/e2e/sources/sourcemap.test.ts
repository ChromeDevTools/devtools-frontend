// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import type * as puppeteer from 'puppeteer-core';

import {expectError} from '../../conductor/events.js';
import {describe, it, setup} from '../conductor/mocha-interface.js';
import {
  CONSOLE_TAB_SELECTOR,
  focusConsolePrompt,
  getCurrentConsoleMessages,
  Level,
} from '../helpers/console-helpers.js';
import {openSoftContextMenuAndClickOnItem} from '../helpers/context-menu-helpers.js';
import {
  clickNthChildOfSelectedElementNode,
  focusElementsTree,
  waitForCSSPropertyValue,
  waitForElementsStyleSection,
} from '../helpers/elements-helpers.js';
import {openFileWithQuickOpen} from '../helpers/quick_open-helpers.js';
import {setIgnoreListPattern, togglePreferenceInSettingsTab} from '../helpers/settings-helpers.js';
import {
  addBreakpointForLine,
  expandSourceTreeItem,
  getBreakpointDecorators,
  getCallFrameNames,
  getValuesForScope,
  isBreakpointSet,
  isEqualOrAbbreviation,
  openFileInEditor,
  openSourceCodeEditorForFile,
  openSourcesPanel,
  PAUSE_INDICATOR_SELECTOR,
  readSourcesTreeView,
  reloadPageAndWaitForSourceFile,
  removeBreakpointForLine,
  RESUME_BUTTON,
  retrieveCodeMirrorEditorContent,
  retrieveTopCallFrameScriptLocation,
  retrieveTopCallFrameWithoutResuming,
  SourceFileEvents,
  STEP_INTO_BUTTON,
  STEP_OUT_BUTTON,
  STEP_OVER_BUTTON,
  waitForSourceFiles,
  waitForStackTopMatch,
} from '../helpers/sources-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';

async function waitForTextContent(selector: string, devToolsPage: DevToolsPage) {
  const element = await devToolsPage.waitFor(selector);
  return await element.evaluate(({textContent}) => textContent);
}

const DEVTOOLS_LINK = 'devtools-toolbar .devtools-link';
const INFOBAR_TEXT = '.infobar-info-text';

describe('The Sources Tab', function() {
  setup({enabledFeatures: ['DevToolsInstrumentationBreakpoints']});
  it('reliably hits breakpoints on worker with source map', async ({devToolsPage, inspectedPage}) => {
    await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-stepping-source.js',
                                      'sourcemap-breakpoint.html');

    // Add a breakpoint at first line of function multiline
    await addBreakpointForLine(devToolsPage, 4);

    // Navigate to a different site to refresh devtools and remove back-end state
    await inspectedPage.goTo('about:blank');

    // Navigate back to test page
    void inspectedPage.goToResource('sources/sourcemap-breakpoint.html');

    // wait for pause and check if we stopped at line 4
    await devToolsPage.waitFor(PAUSE_INDICATOR_SELECTOR);
    await devToolsPage.waitForFunction(async () => {
      const topCallFrame = await retrieveTopCallFrameWithoutResuming(devToolsPage);
      return topCallFrame === 'sourcemap-stepping-source.js:4';
    });

    // Resume
    await devToolsPage.click(RESUME_BUTTON);
  });
});

describe('The Sources Tab', function() {
  setup({});
  it('steps over a source line mapping to a range with several statements', async ({devToolsPage, inspectedPage}) => {
    await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-stepping-source.js',
                                      'sourcemap-stepping.html');
    // DevTools is contracting long filenames with ellipses.
    // Let us match the location with regexp to match even contracted locations.
    const breakLocationRegExp = /.*source\.js:12$/;
    const stepLocationRegExp = /.*source\.js:13$/;

    // Run to breakpoint
    await addBreakpointForLine(devToolsPage, 12);

    const scriptEvaluation = inspectedPage.evaluate('singleline();');

    const scriptLocation = await waitForStackTopMatch(devToolsPage, breakLocationRegExp);
    assert.match(scriptLocation, breakLocationRegExp);

    // Step over the mapped line
    await devToolsPage.click(STEP_OVER_BUTTON);

    const stepLocation = await waitForStackTopMatch(devToolsPage, stepLocationRegExp);
    assert.match(stepLocation, stepLocationRegExp);

    // Resume
    await devToolsPage.click(RESUME_BUTTON);
    await scriptEvaluation;
  });

  it('steps over a source line with mappings to several adjacent target lines',
     async ({devToolsPage, inspectedPage}) => {
       await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-stepping-source.js',
                                         'sourcemap-stepping.html');

       // DevTools is contracting long filenames with ellipses.
       // Let us match the location with regexp to match even contracted locations.
       const breakLocationRegExp = /.*source\.js:4$/;
       const stepLocationRegExp = /.*source\.js:5$/;

       // Run to breakpoint
       await addBreakpointForLine(devToolsPage, 4);

       const scriptEvaluation = inspectedPage.evaluate('multiline();');

       const scriptLocation = await waitForStackTopMatch(devToolsPage, breakLocationRegExp);
       assert.match(scriptLocation, breakLocationRegExp);

       // Step over the mapped line
       await devToolsPage.click(STEP_OVER_BUTTON);

       const stepLocation = await waitForStackTopMatch(devToolsPage, stepLocationRegExp);
       assert.match(stepLocation, stepLocationRegExp);

       // Resume
       await devToolsPage.click(RESUME_BUTTON);
       await scriptEvaluation;
     });

  it('steps out from a function, with source maps available (crbug/1283188)', async ({devToolsPage, inspectedPage}) => {
    await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-stepping-source.js',
                                      'sourcemap-stepping.html');

    // DevTools is contracting long filenames with ellipses.
    // Let us match the location with regexp to match even contracted locations.
    const breakLocationRegExp = /.*source\.js:4$/;
    const stepLocationRegExp = /sourcemap-stepping.html:6$/;

    // Run to breakpoint
    await addBreakpointForLine(devToolsPage, 4);

    const scriptEvaluation = inspectedPage.evaluate('outer();');

    const scriptLocation = await waitForStackTopMatch(devToolsPage, breakLocationRegExp);
    assert.match(scriptLocation, breakLocationRegExp);

    // Step out from breakpoint
    await devToolsPage.click(STEP_OUT_BUTTON);

    const stepLocation = await waitForStackTopMatch(devToolsPage, stepLocationRegExp);
    assert.match(stepLocation, stepLocationRegExp);

    // Resume
    await devToolsPage.click(RESUME_BUTTON);
    await scriptEvaluation;
  });

  it('stepping works at the end of a sourcemapped script (crbug/1305956)', async ({devToolsPage, inspectedPage}) => {
    await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-stepping-at-end.js',
                                      'sourcemap-stepping-at-end.html');

    // DevTools is contracting long filenames with ellipses.
    // Let us match the location with regexp to match even contracted locations.
    const breakLocationRegExp = /.*at-end\.js:2$/;
    const stepLocationRegExp = /.*at-end.html:6$/;

    for (const button of [STEP_INTO_BUTTON, STEP_OUT_BUTTON, STEP_OVER_BUTTON]) {
      // Run to debugger statement
      const scriptEvaluation = inspectedPage.evaluate('outer();');

      const scriptLocation = await waitForStackTopMatch(devToolsPage, breakLocationRegExp);
      assert.match(scriptLocation, breakLocationRegExp);

      // Step ${description} from debugger statement
      await devToolsPage.click(button);

      const stepLocation = await waitForStackTopMatch(devToolsPage, stepLocationRegExp);
      assert.match(stepLocation, stepLocationRegExp);

      // Resume
      await devToolsPage.click(RESUME_BUTTON);
      await scriptEvaluation;
    }
  });

  it('shows unminified identifiers in scopes and console', async ({devToolsPage, inspectedPage}) => {
    await devToolsPage.evaluate(() => {
      // @ts-expect-error different context
      DevToolsAPI.setUseSoftMenu(true);
    });
    await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-minified.js', 'sourcemap-minified.html');

    const breakLocationRegExp = /sourcemap-minified\.js:1$/;

    // Run to debugger statement
    const scriptEvaluation = inspectedPage.evaluate('sayHello(" world");');

    const scriptLocation = await waitForStackTopMatch(devToolsPage, breakLocationRegExp);
    assert.match(scriptLocation, breakLocationRegExp);

    // Check local variable is eventually un-minified
    const unminifiedVariable = 'element: div';
    await openSoftContextMenuAndClickOnItem(devToolsPage, '.cm-executionLine', 'Add source map…');

    // Enter the source map URL into the appropriate input box.
    await devToolsPage.click('.add-source-map');
    await devToolsPage.typeText('sourcemap-minified.map');
    await devToolsPage.pressKey('Enter');

    const scopeValues = await devToolsPage.waitForFunction(async () => {
      const values = await getValuesForScope(devToolsPage, 'Local', 0, 0);
      return (values?.includes(unminifiedVariable)) ? values : undefined;
    });
    assert.include(scopeValues, unminifiedVariable);

    // Check that expression evaluation understands unminified name
    await devToolsPage.click(CONSOLE_TAB_SELECTOR);
    await focusConsolePrompt(devToolsPage);
    await devToolsPage.pasteText('`Hello${text}!`');
    await devToolsPage.pressKey('Enter');

    // Wait for the console to be usable again.
    await devToolsPage.waitForFunction(
        () => devToolsPage.evaluate(() => document.querySelectorAll('.console-user-command-result').length === 1));
    const messages = await getCurrentConsoleMessages(devToolsPage, false, Level.All, undefined);

    assert.deepEqual(messages, ['\'Hello world!\'']);

    await openSourcesPanel(devToolsPage);

    // Resume
    await devToolsPage.click(RESUME_BUTTON);
    await scriptEvaluation;
  });

  it('shows unminified identifiers in scopes with minified names clash and nested scopes',
     async ({devToolsPage, inspectedPage}) => {
       await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-scopes-minified.js',
                                         'sourcemap-scopes-minified.html');

       const breakLocationOuterRegExp = /sourcemap-scopes-minified\.js:2$/;
       const breakLocationInnerRegExp = /sourcemap-scopes-minified\.js:5$/;

       const outerUnminifiedVariable = 'arg0: 10';
       const innerUnminifiedVariable = 'loop_var: 0';

       // Run to outer scope breakpoint
       await addBreakpointForLine(devToolsPage, 2);

       const scriptEvaluation = inspectedPage.evaluate('foo(10);');

       const scriptLocation = await waitForStackTopMatch(devToolsPage, breakLocationOuterRegExp);
       assert.match(scriptLocation, breakLocationOuterRegExp);

       // Check local scope variable is eventually un-minified
       {
         const scopeValues = await devToolsPage.waitForFunction(async () => {
           const values = await getValuesForScope(devToolsPage, 'Local', 0, 0);
           return (values?.includes(outerUnminifiedVariable)) ? values : undefined;
         });
         assert.include(scopeValues, outerUnminifiedVariable);
       }

       // Resume from outer breakpoint
       {
         await addBreakpointForLine(devToolsPage, 5);
         await devToolsPage.click(RESUME_BUTTON);
         const scriptLocation = await waitForStackTopMatch(devToolsPage, breakLocationInnerRegExp);
         assert.match(scriptLocation, breakLocationInnerRegExp);
       }

       // Check local and block scope variables are eventually un-minified
       const blockScopeValues = await devToolsPage.waitForFunction(async () => {
         const values = await getValuesForScope(devToolsPage, 'Block', 0, 0);
         return (values?.includes(innerUnminifiedVariable)) ? values : undefined;
       });
       assert.include(blockScopeValues, innerUnminifiedVariable);

       const scopeValues = await devToolsPage.waitForFunction(async () => {
         const values = await getValuesForScope(devToolsPage, 'Local', 0, 0);
         return (values?.includes(outerUnminifiedVariable)) ? values : undefined;
       });
       assert.include(scopeValues, outerUnminifiedVariable);

       // Resume from inner breakpoint
       await removeBreakpointForLine(devToolsPage, 2);
       await removeBreakpointForLine(devToolsPage, 5);
       await devToolsPage.click(RESUME_BUTTON);
       await scriptEvaluation;
     });

  it('shows unminified function name in stack trace', async ({devToolsPage, inspectedPage}) => {
    await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-minified-function-name-compiled.js',
                                      'sourcemap-minified-function-name.html');

    const breakLocationOuterRegExp = /sourcemap-.*-compiled\.js:1$/;

    // Run to breakpoint
    const scriptEvaluation = inspectedPage.evaluate('o(1, 2)');

    const scriptLocation = await waitForStackTopMatch(devToolsPage, breakLocationOuterRegExp);
    assert.match(scriptLocation, breakLocationOuterRegExp);

    // Add source map
    await openSoftContextMenuAndClickOnItem(devToolsPage, '.cm-line', 'Add source map…');

    // Enter the source map URL into the appropriate input box.
    await devToolsPage.click('.add-source-map');
    await devToolsPage.typeText('sourcemap-minified-function-name-compiled.map');
    await devToolsPage.pressKey('Enter');

    // Check function name is eventually un-minified
    const functionName = await devToolsPage.waitForFunction(async () => {
      const functionName = await waitForTextContent('.call-frame-title-text', devToolsPage);
      return functionName && functionName === 'unminified' ? functionName : undefined;
    });
    assert.strictEqual(functionName, 'unminified');

    // Resume execution
    await devToolsPage.click(RESUME_BUTTON);
    await scriptEvaluation;
  });

  it('sets breakpoints in source-mapped scripts and resolves paused call stack frames',
     async ({devToolsPage, inspectedPage}) => {
       const longBarId = `ba${'r'.repeat(449)}`;
       const addElementsSource = [
         'function addElements()',
         '{',
         '    var button = document.createElement(\'button\');',
         '    button.id = \'test\';',
         '    button.addEventListener(\'click\', handleClick, true);',
         '    document.body.appendChild(button);',
         '',
         '    var bar = document.createElement(\'div\');',
         `    bar.id = '${longBarId}';`,
         '    document.body.appendChild(bar);',
         '}',
         '',
         'function handleClick(event)',
         '{',
         '    var handler = new ClickHandler();',
         '    handler.handle(event);',
         '}',
       ].join('\n');
       const source2Source = [
         'function ClickHandler()',
         '{',
         '}',
         '',
         'ClickHandler.prototype.handle = function(event)',
         '{',
         '    console.log(\'button clicked!\');',
         '}',
       ].join('\n');
       const sourceMap = {
         version: 3,
         file: 'compiled-2.js',
         sourceRoot: '',
         sources: ['add-elements.js', 'source2.js'],
         sourcesContent: [addElementsSource, source2Source],
         names: [],
         mappings: [
           'AAAA;IAEI,IAAI,MAAM,GAAG,QAAQ,CAAC,aAAa,CAAC,QAAQ,CAAC,CAAC;',
           'IAC9C,MAAM,CAAC,EAAE,GAAG,MAAM,CAAC;',
           'IACnB,MAAM,CAAC,gBAAgB,CAAC,OAAO,EAAE,WAAW,EAAE,IAAI,CAAC,CAAC;',
           'IACpD,QAAQ,CAAC,IAAI,CAAC,WAAW,CAAC,MAAM,CAAC,CAAC;',
           'IAElC,IAAI,GAAG,GAAG,QAAQ,CAAC,aAAa,CAAC,KAAK,CAAC,CAAC;',
           'IACxC,GAAG,CAAC,EAAE,GAAG,ocAAoc,CAAC;',
           'IAC9c,QAAQ,CAAC,IAAI,CAAC,WAAW,CAAC,GAAG,CAAC,CAAC;',
           'AACnC,CAAC;AAED,qBAAqB,KAAK;',
           'IAEtB,IAAI,OAAO,GAAG,IAAI,YAAY,EAAE,CAAC;',
           'IACjC,OAAO,CAAC,MAAM,CAAC,KAAK,CAAC,CAAC;',
           'AAC1B,CAAC;AChBD;AAEA,CAAC;AAED,YAAY,CAAC,SAAS,CAAC,MAAM,GAAG,UAAS,KAAK;',
           'IAE1C,OAAO,CAAC,GAAG,CAAC,iBAAiB,CAAC,CAAC;',
           'AACnC,CAAC,CAAA',
         ].join(''),
       };
       const encodedSourceMap = Buffer.from(JSON.stringify(sourceMap)).toString('base64');
       const compiledScript = [
         'function addElements() {',
         '    var button = document.createElement(\'button\');',
         '    button.id = \'test\';',
         '    button.addEventListener(\'click\', handleClick, true);',
         '    document.body.appendChild(button);',
         '    var bar = document.createElement(\'div\');',
         `    bar.id = '${longBarId}';`,
         '    document.body.appendChild(bar);',
         '}',
         'function handleClick(event) {',
         '    var handler = new ClickHandler();',
         '    handler.handle(event);',
         '}',
         'function ClickHandler() {',
         '}',
         'ClickHandler.prototype.handle = function (event) {',
         '    console.log(\'button clicked!\');',
         '};',
         '//# sourceURL=compiled-2.js',
         `//# sourceMappingURL=data:application/json;base64,${encodedSourceMap}`,
       ].join('\n');
       const clickDriverScript = [
         'function clickButton()',
         '{',
         '    document.getElementById(\'test\').click();',
         '}',
         '//# sourceURL=compiler-source-mapping-debug.js',
       ].join('\n');

       await inspectedPage.goToResource('empty.html');
       await openSourcesPanel(devToolsPage);

       await waitForSourceFiles(devToolsPage, SourceFileEvents.ADDED_TO_SOURCE_TREE,
                                files => files.some(f => f.endsWith('add-elements.js')), async () => {
                                  await inspectedPage.evaluate((compiled, driver) => {
                                    for (const code of [compiled, driver]) {
                                      const script = document.createElement('script');
                                      script.textContent = code;
                                      document.head.appendChild(script);
                                    }
                                    (window as unknown as {addElements: () => void}).addElements();
                                  }, compiledScript, clickDriverScript);
                                });

       await openFileWithQuickOpen(devToolsPage, 'add-elements.js', 0);
       const content = await retrieveCodeMirrorEditorContent(devToolsPage);
       assert.include(content.join('\n'), 'var handler = new ClickHandler();');

       await addBreakpointForLine(devToolsPage, 15);
       await inspectedPage.evaluate('setTimeout(clickButton, 0)');

       await devToolsPage.waitFor(PAUSE_INDICATOR_SELECTOR);

       const frames = await devToolsPage.waitForFunction(async () => {
         const names = await getCallFrameNames(devToolsPage);
         const locationElements =
             await devToolsPage.$$('.call-frame-item:not([hidden]):not(.hidden) .call-frame-location');
         try {
           if (names.length < 2 || locationElements.length < 2) {
             return undefined;
           }
           const locations = await Promise.all(locationElements.slice(0, 2).map(
               el => el.evaluate(n => ({text: n.textContent ?? '', title: n.getAttribute('title') ?? ''}))));
           if (locations[0].text.startsWith('compiled-2.js:')) {
             return undefined;
           }
           return {names: names.slice(0, 2), locations};
         } finally {
           await Promise.all(locationElements.map(el => el.dispose()));
         }
       });
       assert.deepEqual(frames.names, ['handleClick', 'clickButton']);
       assert.deepEqual(frames.locations[0], {text: 'add-elements.js:15', title: 'add-elements.js:15'});
       assert.strictEqual(frames.locations[1].title, 'compiler-source-mapping-debug.js:3');
       assert.isTrue(
           isEqualOrAbbreviation(frames.locations[1].text, 'compiler-source-mapping-debug.js:3'),
           `Unexpected abbreviated frame location "${frames.locations[1].text}"`,
       );

       const executionLine = await devToolsPage.waitForFunction(async () => {
         const element = await devToolsPage.$('.cm-executionLine');
         if (!element) {
           return undefined;
         }
         try {
           return await element.evaluate(line => {
             const index = [...line.parentElement?.childNodes || []].indexOf(line);
             const lineNumbers = line.closest('.cm-editor')?.querySelector('.cm-lineNumbers');
             const lineNumber = Number(lineNumbers?.childNodes[index + 1]?.textContent);
             return lineNumber ? {lineNumber, text: line.textContent ?? ''} : undefined;
           });
         } finally {
           await element.dispose();
         }
       });
       assert.deepEqual(executionLine, {
         lineNumber: 15,
         text: '    var handler = new ClickHandler();',
       });

       await devToolsPage.click(RESUME_BUTTON);
       await devToolsPage.waitForNone(PAUSE_INDICATOR_SELECTOR);
     });

  it('automatically ignore-lists third party code from source maps', async ({devToolsPage, inspectedPage}) => {
    await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'webpack-main.js', 'webpack-index.html');

    const breakLocationOuterRegExp = /index\.js:12$/;

    // Run to breakpoint
    const scriptEvaluation = inspectedPage.evaluate('window.foo()');

    const scriptLocation = await waitForStackTopMatch(devToolsPage, breakLocationOuterRegExp);
    assert.match(scriptLocation, breakLocationOuterRegExp);
    assert.deepEqual(await getCallFrameNames(devToolsPage), ['baz', 'bar', 'foo', '(anonymous)']);

    // Toggle to show ignore-listed frames
    await devToolsPage.click('.ignore-listed-checkbox');
    await devToolsPage.waitFor('.ignore-listed-call-frame:not([hidden])');
    assert.deepEqual(await getCallFrameNames(devToolsPage), ['baz', 'vendor', 'bar', 'foo', '(anonymous)']);

    // Toggle back off
    await devToolsPage.click('.ignore-listed-checkbox');
    await devToolsPage.waitFor('.ignore-listed-call-frame[hidden]');
    assert.deepEqual(await getCallFrameNames(devToolsPage), ['baz', 'bar', 'foo', '(anonymous)']);

    // Resume execution
    await devToolsPage.click(RESUME_BUTTON);
    await scriptEvaluation;
  });

  it('updates decorators for removed breakpoints in case of code-splitting (crbug.com/1251675)',
     async ({devToolsPage, inspectedPage}) => {
       await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-disjoint.js',
                                         'sourcemap-disjoint.html');
       assert.deepEqual(await getBreakpointDecorators(devToolsPage, false, 0), []);
       await addBreakpointForLine(devToolsPage, 2);
       assert.deepEqual(await getBreakpointDecorators(devToolsPage, false, 1), [2]);
       await removeBreakpointForLine(devToolsPage, 2);
       assert.deepEqual(await getBreakpointDecorators(devToolsPage, false, 0), []);
     });

  it('links to the correct origins for source-mapped resources', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('sources/sourcemap-origin.html');
    await openSourcesPanel(devToolsPage);

    // Check origin of source-mapped JavaScript
    {
      await openFileInEditor(devToolsPage, 'sourcemap-origin.js');
      const linkText = await waitForTextContent(DEVTOOLS_LINK, devToolsPage);
      assert.strictEqual(linkText, 'sourcemap-origin.min.js');
    }

    // Check origin of source-mapped SASS
    {
      await openFileInEditor(devToolsPage, 'sourcemap-origin.scss');
      const linkText = await waitForTextContent(DEVTOOLS_LINK, devToolsPage);
      assert.strictEqual(linkText, 'sourcemap-origin.css');
    }

    // Check origin of source-mapped JavaScript with URL clash
    {
      await openFileInEditor(devToolsPage, 'sourcemap-origin.clash.js');
      const linkText = await waitForTextContent(DEVTOOLS_LINK, devToolsPage);
      assert.strictEqual(linkText, 'sourcemap-origin.clash.js');
    }
  });

  it('shows Source map loaded infobar', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('sources/sourcemap-origin.html');
    await openSourcesPanel(devToolsPage);

    // Get infobar text
    await openFileInEditor(devToolsPage, 'sourcemap-origin.min.js');
    const infobarText = await waitForTextContent(INFOBAR_TEXT, devToolsPage);
    assert.strictEqual(infobarText, 'Source map loaded');
  });

  it('shows Source map loaded infobar after attaching', async ({devToolsPage, inspectedPage}) => {
    await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-minified.js', 'sourcemap-minified.html');

    // Attach source map
    await openSoftContextMenuAndClickOnItem(devToolsPage, '.cm-line', 'Add source map…');

    // Enter the source map URL into the appropriate input box.
    await devToolsPage.click('.add-source-map');
    await devToolsPage.typeText('sourcemap-minified.map');
    await devToolsPage.pressKey('Enter');

    // Get infobar text
    const infobarText = await waitForTextContent(INFOBAR_TEXT, devToolsPage);
    assert.strictEqual(infobarText, 'Source map loaded');
  });

  it('shows Source map skipped infobar', async ({devToolsPage, inspectedPage}) => {
    await setIgnoreListPattern(devToolsPage, '.min.js');
    await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-origin.min.js', 'sourcemap-origin.html');

    // Get infobar texts
    await openFileInEditor(devToolsPage, 'sourcemap-origin.min.js');
    await devToolsPage.waitFor('.infobar-warning');
    await devToolsPage.waitFor('.infobar-info');
    const infobarTexts = await devToolsPage.getVisibleTextContents(INFOBAR_TEXT);
    assert.deepEqual(infobarTexts,
                     ['This script is on the debugger’s ignore list', 'Source map skipped for this file']);
  });

  it('shows Source map error infobar after failing to attach', async ({devToolsPage, inspectedPage}) => {
    await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-minified.js', 'sourcemap-minified.html');

    // Attach source map
    await openSoftContextMenuAndClickOnItem(devToolsPage, '.cm-line', 'Add source map…');

    // Enter the source map URL into the appropriate input box.
    await devToolsPage.click('.add-source-map');
    await devToolsPage.typeText('sourcemap-invalid.map');
    await devToolsPage.pressKey('Enter');

    // Get infobar text
    const infobarText = await waitForTextContent(INFOBAR_TEXT, devToolsPage);
    assert.strictEqual(infobarText, 'Source map failed to load');
  });

  describe('can deal with code-splitting', () => {
    it('sets multiple breakpoints in case of code-splitting', async ({devToolsPage, inspectedPage}) => {
      await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-codesplit.ts',
                                        'sourcemap-codesplit.html');
      await addBreakpointForLine(devToolsPage, 3);

      for (let i = 0; i < 2; ++i) {
        const scriptLocation =
            await retrieveTopCallFrameScriptLocation(devToolsPage, inspectedPage, `functions[${i}]();`);
        assert.deepEqual(scriptLocation, 'sourcemap-codesplit.ts:3');
      }
    });

    it('restores breakpoints correctly in case of code-splitting (crbug.com/1412033)',
       async ({devToolsPage, inspectedPage}) => {
         // Load the initial setup with only one script pointing to `codesplitting-bar.ts`...
         await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'codesplitting-bar.ts', 'codesplitting.html');

         // ...and set a breakpoint inside `bar()`.
         await addBreakpointForLine(devToolsPage, 2);

         // Now load the second script pointing to `codesplitting-bar.ts`...
         await inspectedPage.evaluate('addSecond();');

         // ...and eventually wait for the breakpoint to be restored in line 2.
         await devToolsPage.waitForFunction(async () => await isBreakpointSet(devToolsPage, 2));

         // Eventually we should stop on the breakpoint in the `codesplitting-second.js`.
         await devToolsPage.waitForFunction(() => {
           return Promise.race([
             inspectedPage.evaluate('second()').then(() => false),
             devToolsPage.waitFor(PAUSE_INDICATOR_SELECTOR).then(() => true),
           ]);
         });
         await devToolsPage.click(RESUME_BUTTON);
       });

    it('hits breakpoints reliably after reload in case of code-splitting (crbug.com/1490369)',
       async ({devToolsPage, inspectedPage}) => {
         // Set the breakpoint inside `shared()` in `shared.js`.
         await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'shared.js', 'codesplitting-race.html');
         await addBreakpointForLine(devToolsPage, 2);
         await devToolsPage.waitForFunction(async () => await isBreakpointSet(devToolsPage, 2));

         // Reload the page.
         const reloadPromise = inspectedPage.reload();

         // Now the debugger should pause twice reliably.
         await devToolsPage.waitFor(PAUSE_INDICATOR_SELECTOR);
         await devToolsPage.click(RESUME_BUTTON);
         await devToolsPage.waitFor(PAUSE_INDICATOR_SELECTOR);
         await devToolsPage.click(RESUME_BUTTON);

         await reloadPromise;
       });
  });

  describe('can deal with hot module replacement', () => {
    // The tests in here simulate Hot Module Replacement (HMR) workflows related
    // to how DevTools deals with source maps in these situations.

    it('correctly handles URL clashes between compiled and source-mapped scripts',
       async ({devToolsPage, inspectedPage}) => {
         // Load the "initial bundle"...
         await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'index.js', 'sourcemap-hmr.html');

         // ...and check that index.js content is as expected.
         // In particular, this asserts that the front-end does not get creative in
         // appending suffixes like '? [sm]' to the index.js here.
         const initialContent = await retrieveCodeMirrorEditorContent(devToolsPage);
         assert.deepEqual(initialContent, [
           'globalThis.hello = () => {',
           '  console.log("Hello world!");',
           '}',
           '',
         ]);

         // Simulate the hot module replacement for index.js...
         await inspectedPage.evaluate('update();');

         // ...and wait for its content to load (should just replace
         // the existing tab contents for index.js). We perform this
         // check by waiting until the editor contents differ from
         // the initial contents, and then asserting that it looks
         // as expected afterwards.
         const updatedContent = await devToolsPage.waitForFunction(async () => {
           const content = await retrieveCodeMirrorEditorContent(devToolsPage);
           if (content.length !== initialContent.length) {
             return content;
           }
           for (let i = 0; i < content.length; ++i) {
             if (content[i] !== initialContent[i]) {
               return content;
             }
           }
           return undefined;
         });
         assert.deepEqual(updatedContent, [
           'globalThis.hello = () => {',
           '  console.log("Hello UPDATED world!");',
           '}',
           '',
         ]);
       });

    it('correctly maintains breakpoints from initial bundle to replacement', async ({devToolsPage, inspectedPage}) => {
      // Load the "initial bundle" and set a breakpoint on the second line.
      await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'index.js', 'sourcemap-hmr.html');
      await addBreakpointForLine(devToolsPage, 2);

      // Simulate the hot module replacement for index.js
      await inspectedPage.evaluate('update();');

      // Wait for the "hot module replacement" to take effect for index.js.
      await devToolsPage.waitForFunction(async () => {
        const content = await retrieveCodeMirrorEditorContent(devToolsPage);
        return content[1].includes('UPDATED');
      });

      // Wait for the breakpoint to appear on line 2 of the updated index.js.
      await devToolsPage.waitForFunction(async () => await isBreakpointSet(devToolsPage, 2));
    });

    it('correctly maintains breakpoints from replacement to initial bundle (across reloads)',
       async ({devToolsPage, inspectedPage}) => {
         // Load the "initial bundle".
         await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'index.js', 'sourcemap-hmr.html');

         // Simulate the hot module replacement for index.js
         await inspectedPage.evaluate('update();');

         // Wait for the "hot module replacement" to take effect for index.js.
         await devToolsPage.waitForFunction(async () => {
           const content = await retrieveCodeMirrorEditorContent(devToolsPage);
           return content[1].includes('UPDATED');
         });

         // Set a breakpoint on the second line.
         await addBreakpointForLine(devToolsPage, 2);

         // Reload the page and re-open (the initial) index.js.
         await reloadPageAndWaitForSourceFile(devToolsPage, inspectedPage, 'index.js');

         // Check that the breakpoint still exists on line 2.
         assert.isTrue(await isBreakpointSet(devToolsPage, 2));
       });
  });

  it('displays an error message when loading a source-map-referred file fails',
     async ({devToolsPage, inspectedPage}) => {
       const domainName = `localhost:${inspectedPage.serverPort}`;
       const folder = 'test/e2e/resources';
       const expectedErrorText = `Couldn’t load content for https://${domainName}/${
           folder}/sourcemap-src-not-loaded.ts (HTTP error: status code 404, net::ERR_HTTP_RESPONSE_CODE_FAILURE)`;
       const expectedLoadError = expectError(expectedErrorText);
       try {
         await inspectedPage.goToResource('empty.html');
         await openSourcesPanel(devToolsPage);

         const sourceMap = {
           version: 3,
           sources: ['./sourcemap-src-not-loaded.ts'],
           names: [],
           mappings: 'AAAA',
         };
         const encodedMap = Buffer.from(JSON.stringify(sourceMap)).toString('base64');
         const commentPrefix = '//' +
             '# ';
         const jsLines = [
           'const value = 42;',
           `${commentPrefix}sourceMappingURL=data:application/json;base64,${encodedMap}`,
           `${commentPrefix}sourceURL=sourcemap-src-not-loaded.js`,
         ];
         const scriptText = jsLines.join('\n');

         await inspectedPage.evaluate(text => {
           const scriptElement = document.createElement('script');
           scriptElement.textContent = text;
           document.head.appendChild(scriptElement);
         }, scriptText);

         for (const selector of ['[aria-label="top, frame"]',
                                 `[aria-label="${domainName}, domain"]`,
                                 `[aria-label="${folder}, nw-folder"]`,
         ]) {
           const item = await devToolsPage.waitFor(selector);
           const expanded = await item.evaluate(node => node.getAttribute('aria-expanded') === 'true');
           await item.dispose();
           if (!expanded) {
             const clicked = await devToolsPage.click(selector, {clickOptions: {count: 2, offset: {x: 40, y: 10}}});
             await clicked.dispose();
             await devToolsPage.waitFor(`${selector}[aria-expanded="true"]`);
           }
         }

         await devToolsPage.waitFor('[aria-label="sourcemap-src-not-loaded.js, file"]');
         await devToolsPage.waitFor('[aria-label="sourcemap-src-not-loaded.ts, file"]');

         await openFileInEditor(devToolsPage, 'sourcemap-src-not-loaded.js');
         const jsEditorContent = await devToolsPage.waitForFunction(async () => {
           const lines = await retrieveCodeMirrorEditorContent(devToolsPage);
           return lines.some(line => line.length > 0) ? lines : undefined;
         });
         assert.deepEqual(jsEditorContent, jsLines);

         const closeButton = await devToolsPage.click('[aria-label="Close sourcemap-src-not-loaded.js"]');
         await closeButton.dispose();
         const tsItem = await devToolsPage.click('[aria-label="sourcemap-src-not-loaded.ts, file"]',
                                                 {clickOptions: {count: 2, offset: {x: 40, y: 10}}});
         await tsItem.dispose();
         await devToolsPage.waitFor('[aria-label="sourcemap-src-not-loaded.ts"][aria-selected="true"]');

         const tsEditorContent = await devToolsPage.waitForFunction(async () => {
           const lines = await devToolsPage.getVisibleTextContents('.cm-line');
           return lines.some(line => line.length > 0) ? lines : undefined;
         });
         assert.deepEqual(tsEditorContent, [expectedErrorText]);
         assert.isDefined(expectedLoadError.caught);
       } finally {
         expectedLoadError.drop();
       }
     });

  it('can attach sourcemaps to CSS files from a context menu', async ({devToolsPage, inspectedPage}) => {
    await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'sourcemap-css.css', 'sourcemap-css-noinline.html');

    const bodyLine = await devToolsPage.waitForFunction(async () => {
      const lines = await devToolsPage.$$('.cm-line');
      for (const line of lines) {
        const text = await line.evaluate(node => node.textContent);
        if (text?.includes('body ')) {
          return line;
        }
      }
      return undefined;
    });
    await (bodyLine as puppeteer.ElementHandle).click({button: 'right'});
    await devToolsPage.click('aria/Add source map…');
    await devToolsPage.waitFor('.add-source-map');
    await devToolsPage.typeText('sourcemap-css-absolute.map');
    await devToolsPage.pressKey('Enter');

    await devToolsPage.waitFor('[aria-label="app.scss, file"]');
  });
});

async function readSourcesTreeExcludingPuppeteer(devToolsPage: DevToolsPage): Promise<string[]> {
  const tree = await readSourcesTreeView(devToolsPage);
  return tree.filter(item => !item.startsWith('pptr:'));
}

describe('The Sources Tab', () => {
  setup({devToolsSettings: {'css-source-maps-enabled': true}});

  it('adds and removes CSS sourcemap sources when toggling CSS source maps setting',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource('empty.html');
       await openSourcesPanel(devToolsPage);

       await waitForSourceFiles(
           devToolsPage,
           SourceFileEvents.ADDED_TO_SOURCE_TREE,
           files => files.some(file => file.endsWith('sourcemap-origin.scss')) &&
               files.some(file => file.endsWith('sourcemap-style-2.scss')),
           async () => {
             await inspectedPage.evaluate(() => {
               const link = document.createElement('link');
               link.rel = 'stylesheet';
               link.href = '/test/e2e/resources/sources/sourcemap-origin.css';
               document.head.appendChild(link);

               const sourceMap = JSON.stringify({
                 version: 3,
                 mappings: 'AAAA,uBAAwB,CACpB,UAAW,CACP,MAAM,CAAE,cAAc,CACtB,KAAK,CAAE,IAAI',
                 sources: ['sourcemap-style-2.scss'],
                 names: [],
                 file: 'sourcemap-style-2.css',
               });
               const style = document.createElement('style');
               style.textContent = '@media (min-width: 6px){#container{border:1px solid blue;color:blue}}\n' +
                   `/*# sourceURL=${location.origin}/test/e2e/resources/sources/sourcemap-style-2.css */\n` +
                   `/*# sourceMappingURL=data:application/json;charset=utf-8,${encodeURIComponent(sourceMap)} */`;
               document.head.appendChild(style);
             });
           },
       );

       await expandSourceTreeItem(devToolsPage, '[aria-label="top, frame"]');
       await expandSourceTreeItem(devToolsPage, `[aria-label="localhost:${inspectedPage.serverPort}, domain"]`);
       await expandSourceTreeItem(devToolsPage, '[aria-label="test/e2e/resources, nw-folder"]');
       await expandSourceTreeItem(devToolsPage, '[aria-label="sources, nw-folder"]');

       const expectedTreeWithSourceMaps = [
         'top',
         'localhost:XXXX',
         'test/e2e/resources',
         'sources',
         'sourcemap-origin.css',
         'sourcemap-origin.scss',
         'sourcemap-style-2.css',
         'sourcemap-style-2.scss',
         'empty.html',
       ];
       const expectedTreeWithoutSourceMaps = [
         'top',
         'localhost:XXXX',
         'test/e2e/resources',
         'sources',
         'sourcemap-origin.css',
         'sourcemap-style-2.css',
         'empty.html',
       ];

       await devToolsPage.waitForFunction(async () => {
         const tree = await readSourcesTreeExcludingPuppeteer(devToolsPage);
         return tree.includes('sourcemap-origin.scss') && tree.includes('sourcemap-style-2.scss');
       });
       assert.deepEqual(await readSourcesTreeExcludingPuppeteer(devToolsPage), expectedTreeWithSourceMaps);

       await togglePreferenceInSettingsTab(devToolsPage, 'CSS source maps', false);
       await devToolsPage.waitForFunction(async () => {
         const tree = await readSourcesTreeExcludingPuppeteer(devToolsPage);
         return !tree.some(item => item.endsWith('.scss'));
       });
       assert.deepEqual(await readSourcesTreeExcludingPuppeteer(devToolsPage), expectedTreeWithoutSourceMaps);

       await togglePreferenceInSettingsTab(devToolsPage, 'CSS source maps', true);
       await devToolsPage.waitForFunction(async () => {
         const tree = await readSourcesTreeExcludingPuppeteer(devToolsPage);
         return tree.includes('sourcemap-origin.scss') && tree.includes('sourcemap-style-2.scss');
       });
       assert.deepEqual(await readSourcesTreeExcludingPuppeteer(devToolsPage), expectedTreeWithSourceMaps);
     });
});

describe('JavaScript source maps setting', () => {
  setup({devToolsSettings: {'js-source-maps-enabled': true}});

  async function waitForSourcesTreeExcludingPuppeteer(devToolsPage: DevToolsPage, expectedTree: string[]) {
    await devToolsPage.waitForFunction(async () => {
      const tree = await readSourcesTreeExcludingPuppeteer(devToolsPage);
      if (tree.length !== expectedTree.length) {
        return false;
      }
      return tree.every((item, index) => item === expectedTree[index]);
    });
    assert.deepEqual(await readSourcesTreeExcludingPuppeteer(devToolsPage), expectedTree);
  }

  it('adds and removes JavaScript sourcemap sources when toggling JavaScript source maps setting',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource('empty.html');
       await openSourcesPanel(devToolsPage);

       await waitForSourceFiles(
           devToolsPage,
           SourceFileEvents.ADDED_TO_SOURCE_TREE,
           files => files.some(file => file.endsWith('sourcemap-script.js')) &&
               files.some(file => file.endsWith('sourcemap-typescript.ts')),
           async () => {
             await inspectedPage.evaluate(() => {
               const sourceMap = JSON.stringify({
                 version: 3,
                 file: 'sourcemap-script.js',
                 sourceRoot: '',
                 sources: ['sourcemap-typescript.ts'],
                 names: [],
                 mappings: 'AAAA',
               });
               const script = document.createElement('script');
               script.textContent = 'window.foo = console.log.bind(console, \'foo\');\n' +
                   `//# sourceURL=${location.origin}/test/e2e/resources/sources/sourcemap-script.js\n` +
                   `//# sourceMappingURL=data:application/json;charset=utf-8,${encodeURIComponent(sourceMap)}`;
               document.head.appendChild(script);
             });
           },
       );

       await expandSourceTreeItem(devToolsPage, '[aria-label="top, frame"]');
       await expandSourceTreeItem(devToolsPage, `[aria-label="localhost:${inspectedPage.serverPort}, domain"]`);
       await expandSourceTreeItem(devToolsPage, '[aria-label="test/e2e/resources, nw-folder"]');
       await expandSourceTreeItem(devToolsPage, '[aria-label="sources, nw-folder"]');

       const expectedTreeWithSourceMaps = [
         'top',
         'localhost:XXXX',
         'test/e2e/resources',
         'sources',
         'sourcemap-script.js',
         'sourcemap-typescript.ts',
         'empty.html',
       ];
       const expectedTreeWithoutSourceMaps = [
         'top',
         'localhost:XXXX',
         'test/e2e/resources',
         'sources',
         'sourcemap-script.js',
         'empty.html',
       ];

       await waitForSourcesTreeExcludingPuppeteer(devToolsPage, expectedTreeWithSourceMaps);

       await togglePreferenceInSettingsTab(devToolsPage, 'JavaScript source maps', false);
       await waitForSourcesTreeExcludingPuppeteer(devToolsPage, expectedTreeWithoutSourceMaps);

       await togglePreferenceInSettingsTab(devToolsPage, 'JavaScript source maps', true);
       await waitForSourcesTreeExcludingPuppeteer(devToolsPage, expectedTreeWithSourceMaps);
     });
});

describe('The Elements Tab', () => {
  async function clickStyleValueWithModifiers(selector: string, name: string, value: string, location: string,
                                              devToolsPage: DevToolsPage) {
    const element = await waitForCSSPropertyValue(devToolsPage, selector, name, value, location);
    // Click with offset to skip swatches.

    await devToolsPage.clickElement(
        element,
        {
          clickOptions: {offset: {x: 20, y: 5}},
          modifiers: {control: true},
        },
    );
  }

  it('links to the right SASS source for inline CSS with relative sourcemap (crbug.com/787792)',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource('sources/sourcemap-css-inline-relative.html');
       // Prepare elements tab
       await waitForElementsStyleSection(devToolsPage, '<body');
       await focusElementsTree(devToolsPage);
       await clickNthChildOfSelectedElementNode(devToolsPage, 1);
       await clickStyleValueWithModifiers('body .text', 'color', 'green', 'app.scss:6', devToolsPage);

       await devToolsPage.waitForElementWithTextContent('Line 12, column 9');
     });

  it('links to the right SASS source for inline CSS with absolute sourcemap (crbug.com/787792)',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource('sources/sourcemap-css-dynamic-link.html');
       // Prepare elements tab
       await waitForElementsStyleSection(devToolsPage, '<body');
       await focusElementsTree(devToolsPage);
       await clickNthChildOfSelectedElementNode(devToolsPage, 1);
       await clickStyleValueWithModifiers('body .text', 'color', 'green', 'app.scss:6', devToolsPage);
       await devToolsPage.waitForElementWithTextContent('Line 12, column 9');
     });

  it('links to the right SASS source for dynamically added CSS style tags (crbug.com/787792)',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource('sources/sourcemap-css-dynamic.html');
       // Prepare elements tab
       await waitForElementsStyleSection(devToolsPage, '<body');
       await focusElementsTree(devToolsPage);
       await clickNthChildOfSelectedElementNode(devToolsPage, 1);
       await clickStyleValueWithModifiers('body .text', 'color', 'green', 'app.scss:6', devToolsPage);
       await devToolsPage.waitForElementWithTextContent('Line 12, column 9');
     });

  it('links to the right SASS source for dynamically added CSS link tags (crbug.com/787792)',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource('sources/sourcemap-css-dynamic-link.html');
       // Prepare elements tab
       await waitForElementsStyleSection(devToolsPage, '<body');
       await focusElementsTree(devToolsPage);
       await clickNthChildOfSelectedElementNode(devToolsPage, 1);
       await clickStyleValueWithModifiers('body .text', 'color', 'green', 'app.scss:6', devToolsPage);
       await devToolsPage.waitForElementWithTextContent('Line 12, column 9');
     });
});
