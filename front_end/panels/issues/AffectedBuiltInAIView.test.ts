// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Protocol from '../../generated/protocol.js';
import * as IssuesManager from '../../models/issues_manager/issues_manager.js';
import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';

import * as Issues from './issues.js';

const {AffectedBuiltInAIView, DEFAULT_VIEW} = Issues.AffectedBuiltInAIView;

function createIssueDetails(overrides: Partial<Protocol.Audits.BuiltInAIIssueDetails> = {}):
    Protocol.Audits.BuiltInAIIssueDetails {
  return {
    api: Protocol.Audits.BuiltInAIApi.LanguageModel,
    reason: Protocol.Audits.BuiltInAIIssueReason.DisallowedByPolicy,
    ...overrides,
  };
}

describe('AffectedBuiltInAIView', () => {
  describe('DEFAULT_VIEW', () => {
    setupLocaleHooks();

    function renderView(input: Issues.AffectedBuiltInAIView.ViewInput): HTMLTableElement {
      const target = document.createElement('table');
      renderElementIntoDOM(target);
      DEFAULT_VIEW(input, undefined, target);
      return target;
    }

    it('renders only the API column when no language tags are present', () => {
      const target = renderView({
        rows: [
          {api: Protocol.Audits.BuiltInAIApi.LanguageModel},
          {api: Protocol.Audits.BuiltInAIApi.Summarizer},
        ],
        showSourceLanguage: false,
        showTargetLanguage: false,
      });

      const rows = target.querySelectorAll('tr');
      assert.lengthOf(rows, 3);
      assert.lengthOf(rows[0].cells, 1);
      assert.strictEqual(rows[0].cells[0].textContent, 'API');
      assert.strictEqual(rows[1].cells[0].textContent, 'LanguageModel');
      assert.strictEqual(rows[2].cells[0].textContent, 'Summarizer');
    });

    it('renders source and target language columns for Translator issues', () => {
      const target = renderView({
        rows: [
          {
            api: Protocol.Audits.BuiltInAIApi.Translator,
            sourceLanguage: 'en',
            targetLanguage: 'fr',
          },
          {
            api: Protocol.Audits.BuiltInAIApi.Translator,
            sourceLanguage: 'en',
            targetLanguage: 'de',
          },
        ],
        showSourceLanguage: true,
        showTargetLanguage: true,
      });

      const rows = target.querySelectorAll('tr');
      assert.lengthOf(rows, 3);
      assert.deepEqual(Array.from(rows[0].cells, cell => cell.textContent),
                       ['API', 'Source language', 'Target language']);
      assert.deepEqual(Array.from(rows[1].cells, cell => cell.textContent), ['Translator', 'en', 'fr']);
      assert.deepEqual(Array.from(rows[2].cells, cell => cell.textContent), ['Translator', 'en', 'de']);
    });

    it('renders empty cells for rows without languages when mixed with rows that have them', () => {
      const target = renderView({
        rows: [
          {api: Protocol.Audits.BuiltInAIApi.LanguageModel},
          {
            api: Protocol.Audits.BuiltInAIApi.Translator,
            sourceLanguage: 'en',
            targetLanguage: 'ja',
          },
        ],
        showSourceLanguage: true,
        showTargetLanguage: true,
      });

      const rows = target.querySelectorAll('tr');
      assert.lengthOf(rows, 3);
      assert.deepEqual(Array.from(rows[1].cells, cell => cell.textContent), ['LanguageModel', '', '']);
      assert.deepEqual(Array.from(rows[2].cells, cell => cell.textContent), ['Translator', 'en', 'ja']);
    });
  });

  describe('presenter', () => {
    setupLocaleHooks();
    setupGlobalTestUniverseHooks();

    function createPresenter(issueDetailsList: Protocol.Audits.BuiltInAIIssueDetails[]) {
      const aggregationKey = 'key' as unknown as IssuesManager.IssueAggregator.AggregationKey;
      const aggregatedIssue = new IssuesManager.IssueAggregator.AggregatedIssue(
          Protocol.Audits.InspectorIssueCode.BuiltInAIIssue, aggregationKey);
      for (const issueDetails of issueDetailsList) {
        aggregatedIssue.addInstance(new IssuesManager.BuiltInAIIssue.BuiltInAIIssue(issueDetails, null));
      }

      const mockIssueView = sinon.createStubInstance(Issues.IssueView.IssueView);
      const view = sinon.stub<Parameters<Issues.AffectedBuiltInAIView.View>, void>();
      const presenter = new AffectedBuiltInAIView(mockIssueView, aggregatedIssue, 'built-in-ai-details', view);
      return {presenter, view};
    }

    function getCounterText(presenter: Issues.AffectedBuiltInAIView.AffectedBuiltInAIView): string {
      return presenter.listItemElement.querySelector('.affected-resource-label')?.textContent ?? '';
    }

    it('passes aggregated API and language details to the view', () => {
      const {presenter, view} = createPresenter([
        createIssueDetails({
          api: Protocol.Audits.BuiltInAIApi.Translator,
          reason: Protocol.Audits.BuiltInAIIssueReason.UnsupportedLanguage,
          sourceLanguage: 'en',
          targetLanguage: 'xx',
        }),
        createIssueDetails({
          api: Protocol.Audits.BuiltInAIApi.LanguageModel,
          reason: Protocol.Audits.BuiltInAIIssueReason.UnsupportedLanguage,
        }),
      ]);

      presenter.update();

      sinon.assert.calledOnce(view);
      assert.deepEqual(view.lastCall.args[0], {
        rows: [
          {
            api: Protocol.Audits.BuiltInAIApi.Translator,
            sourceLanguage: 'en',
            targetLanguage: 'xx',
          },
          {
            api: Protocol.Audits.BuiltInAIApi.LanguageModel,
            sourceLanguage: undefined,
            targetLanguage: undefined,
          },
        ],
        showSourceLanguage: true,
        showTargetLanguage: true,
      });
      assert.strictEqual(getCounterText(presenter), '2 API calls');
      assert.isFalse(presenter.isEmpty());
      assert.isFalse(presenter.hidden);
    });

    it('uses the singular label and hides language columns when no languages are present', () => {
      const {presenter, view} = createPresenter([createIssueDetails()]);

      presenter.update();

      assert.deepEqual(view.lastCall.args[0], {
        rows: [{
          api: Protocol.Audits.BuiltInAIApi.LanguageModel,
          sourceLanguage: undefined,
          targetLanguage: undefined,
        }],
        showSourceLanguage: false,
        showTargetLanguage: false,
      });
      assert.strictEqual(getCounterText(presenter), '1 API call');
    });

    it('is hidden when there are no Built-in AI issues', () => {
      const {presenter, view} = createPresenter([]);

      presenter.update();

      assert.deepEqual(view.lastCall.args[0], {
        rows: [],
        showSourceLanguage: false,
        showTargetLanguage: false,
      });
      assert.isTrue(presenter.isEmpty());
      assert.isTrue(presenter.hidden);
    });
  });
});
