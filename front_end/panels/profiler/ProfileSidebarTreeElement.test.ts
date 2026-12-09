// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Profiler from './profiler.js';

describe('ProfileSidebarTreeElement', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  function createDataDisplayDelegate() {
    return {
      showProfile: sinon.stub().returns(null),
      showObject: sinon.stub(),
      linkifyObject: sinon.stub().resolves(null),
    };
  }

  function setUp(title = 'Profile 1') {
    const profileType = new Profiler.ProfileHeader.ProfileType('test-profile-type', 'Test profile type');
    const profile = new Profiler.ProfileHeader.ProfileHeader(profileType, title);
    const dataDisplayDelegate = createDataDisplayDelegate();
    const onStateChange = sinon.stub();
    const treeElement = new Profiler.ProfileSidebarTreeElement.ProfileSidebarTreeElement(
        dataDisplayDelegate, profile, 'heap-snapshot-sidebar-tree-item', onStateChange);
    return {profileType, profile, dataDisplayDelegate, treeElement, onStateChange};
  }

  it('exposes the initial state', () => {
    const {profile, treeElement} = setUp();

    assert.strictEqual(treeElement.className, 'heap-snapshot-sidebar-tree-item');
    assert.strictEqual(treeElement.profile, profile);
    assert.strictEqual(treeElement.mainTitle, 'Profile 1');
    assert.strictEqual(treeElement.subtitle, '');
    assert.isFalse(treeElement.hasStatusSubtitle);
    assert.isFalse(treeElement.small);
    assert.isFalse(treeElement.wait);
    assert.isFalse(treeElement.isEditing);
    assert.strictEqual(treeElement.profileOptionsTitle, 'Profile options');
  });

  it('updates subtitle and wait state on status updates', () => {
    const {profile, treeElement, onStateChange} = setUp();

    profile.updateStatus('Loading\u2026', true);
    assert.strictEqual(treeElement.subtitle, 'Loading\u2026');
    assert.isTrue(treeElement.hasStatusSubtitle);
    assert.isTrue(treeElement.wait);
    sinon.assert.calledOnce(onStateChange);

    profile.updateStatus(null, false);
    assert.strictEqual(treeElement.subtitle, 'Loading\u2026', 'null subtitle keeps the old subtitle');
    assert.isFalse(treeElement.wait);

    profile.updateStatus('');
    assert.strictEqual(treeElement.subtitle, '');
  });

  it('supports small items with a different main title', () => {
    const {profile, treeElement, onStateChange} = setUp();

    treeElement.setSmall(true);
    treeElement.setMainTitle('Run 2');
    assert.isTrue(treeElement.small);
    assert.strictEqual(treeElement.mainTitle, 'Run 2');
    sinon.assert.calledTwice(onStateChange);

    profile.setTitle('Renamed');
    assert.strictEqual(treeElement.mainTitle, 'Run 2', 'small items keep their main title');

    treeElement.setSmall(false);
    treeElement.setMainTitle(profile.title);
    assert.isFalse(treeElement.small);
    assert.strictEqual(treeElement.mainTitle, 'Renamed');
  });

  it('renames the profile when editing is committed', () => {
    const {profile, treeElement, onStateChange} = setUp();

    treeElement.ondblclick();
    assert.isTrue(treeElement.isEditing);
    sinon.assert.calledOnce(onStateChange);

    treeElement.commitEditing('Renamed');
    assert.isFalse(treeElement.isEditing);
    assert.strictEqual(profile.title, 'Renamed');
    assert.strictEqual(treeElement.mainTitle, 'Renamed');
  });

  it('updates mainTitle when editing is committed on a grouped small item', () => {
    const {profile, treeElement} = setUp();
    treeElement.setSmall(true);
    treeElement.setMainTitle('Run 1');

    treeElement.ondblclick();
    treeElement.commitEditing('Custom run');
    assert.isFalse(treeElement.isEditing);
    assert.strictEqual(profile.title, 'Custom run');
    assert.strictEqual(treeElement.mainTitle, 'Custom run');
  });

  it('keeps the old title when the new title is empty', () => {
    const {profile, treeElement} = setUp();

    treeElement.ondblclick();
    treeElement.commitEditing('  ');
    assert.isFalse(treeElement.isEditing);
    assert.strictEqual(profile.title, 'Profile 1');
    assert.strictEqual(treeElement.mainTitle, 'Profile 1');
  });

  it('cancels editing', () => {
    const {profile, treeElement} = setUp();

    treeElement.ondblclick();
    treeElement.cancelEditing();
    assert.isFalse(treeElement.isEditing);
    assert.strictEqual(profile.title, 'Profile 1');
  });

  it('shows the profile on select', () => {
    const {profile, dataDisplayDelegate, treeElement} = setUp();

    assert.isTrue(treeElement.onselect());
    sinon.assert.calledOnceWithExactly(dataDisplayDelegate.showProfile, profile);
  });

  it('removes the profile on delete', () => {
    const {profile, profileType, treeElement} = setUp();
    const removeProfile = sinon.stub(profileType, 'removeProfile');

    assert.isTrue(treeElement.ondelete());
    sinon.assert.calledOnceWithExactly(removeProfile, profile);
  });

  it('shows the context menu on right click', () => {
    const {treeElement} = setUp();
    const show = sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();

    treeElement.handleContextMenuEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true}));
    sinon.assert.calledOnce(show);
  });

  it('populates the profile options menu', () => {
    const {treeElement} = setUp();
    const contextMenu = sinon.createStubInstance(UI.ContextMenu.ContextMenu);

    treeElement.populateContextMenu(contextMenu);
    sinon.assert.calledOnceWithExactly(contextMenu.appendItemsAtLocation, 'profilerMenu');
  });

  it('stops listening to profile updates after dispose', () => {
    const {profile, treeElement, onStateChange} = setUp();

    treeElement.dispose();
    profile.updateStatus('Loading\u2026', true);
    profile.setTitle('Renamed');
    assert.strictEqual(treeElement.subtitle, '');
    assert.isFalse(treeElement.wait);
    assert.strictEqual(treeElement.mainTitle, 'Profile 1');
    sinon.assert.notCalled(onStateChange);
  });
});
