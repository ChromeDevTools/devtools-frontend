// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it, setup} from '../conductor/mocha-interface.js';
import {
  ensureResourceSectionIsExpanded,
  getAndExpandSpecificIssueByTitle,
  getResourcesElement,
  navigateToIssuesTab,
  waitForTableFromResourceSectionContents,
} from '../helpers/issues-helpers.js';

describe('Menu element accessibility issues test', () => {
  setup({enabledFeatures: ['MenuElements']});

  it('should display issue when there is an <a> element inside of a menu', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('issues/menu-element-accessibility-issue-AnchorMenuDescendant.html');
    await navigateToIssuesTab(devToolsPage);
    const issueElement =
        await getAndExpandSpecificIssueByTitle(devToolsPage, '<a> element inside of a <menubar> or <menulist> element');
    assert.isOk(issueElement);

    const section = await getResourcesElement(devToolsPage, '1 descendant', issueElement, undefined);
    await ensureResourceSectionIsExpanded(devToolsPage, section);
    const expectedTableRows = [
      ['Disallowed descendant'],
    ];
    await waitForTableFromResourceSectionContents(devToolsPage, section.content, expectedTableRows);
  });

  it('should display issue when there is an interactive element inside of a menu',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource(
           'issues/menu-element-accessibility-issue-InteractiveContentMenuDescendant.html');
       await navigateToIssuesTab(devToolsPage);
       const issueElement = await getAndExpandSpecificIssueByTitle(
           devToolsPage, 'Interactive element inside of a <menubar> or <menulist> element');
       assert.isOk(issueElement);

       const section = await getResourcesElement(devToolsPage, '1 descendant', issueElement, undefined);
       await ensureResourceSectionIsExpanded(devToolsPage, section);
       const expectedTableRows = [
         ['Disallowed descendant'],
       ];
       await waitForTableFromResourceSectionContents(devToolsPage, section.content, expectedTableRows);
     });

  it('should display issue when there is text outside of a menuitem inside of a menu',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource('issues/menu-element-accessibility-issue-TextMenuDescendant.html');
       await navigateToIssuesTab(devToolsPage);
       const issueElement = await getAndExpandSpecificIssueByTitle(
           devToolsPage, 'Text outside of a menu item or <legend> element inside of a <menubar> or <menulist> element');
       assert.isOk(issueElement);

       const section = await getResourcesElement(devToolsPage, '1 descendant', issueElement, undefined);
       await ensureResourceSectionIsExpanded(devToolsPage, section);
       const expectedTableRows = [
         ['Disallowed descendant'],
       ];
       await waitForTableFromResourceSectionContents(devToolsPage, section.content, expectedTableRows);
     });
});
