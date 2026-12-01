// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as UI from '../../ui/legacy/legacy.js';

import {
  type DataDisplayDelegate,
  Events as ProfileHeaderEvents,
  type ProfileHeader,
  type StatusUpdate,
} from './ProfileHeader.js';

const UIStrings = {
  /**
   * @description Tooltip for the 3-dots menu in the Memory panel profiles list.
   */
  profileOptions: 'Profile options',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/profiler/ProfileSidebarTreeElement.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export class ProfileSidebarTreeElement {
  readonly className: string;
  readonly dataDisplayDelegate: DataDisplayDelegate;
  profile: ProfileHeader;
  isEditing = false;
  small = false;
  wait = false;
  mainTitle: string;
  subtitle = '';
  hasStatusSubtitle = false;
  readonly #onStateChange?: () => void;

  constructor(
      dataDisplayDelegate: DataDisplayDelegate,
      profile: ProfileHeader,
      className: string,
      onStateChange?: () => void,
  ) {
    this.dataDisplayDelegate = dataDisplayDelegate;
    this.profile = profile;
    this.className = className;
    this.mainTitle = profile.title;
    this.#onStateChange = onStateChange;
    profile.addEventListener(ProfileHeaderEvents.UPDATE_STATUS, this.updateStatus, this);
    profile.addEventListener(ProfileHeaderEvents.PROFILE_TITLE_CHANGED, this.#onProfileTitleChanged, this);
  }

  get profileOptionsTitle(): Common.UIString.LocalizedString {
    return i18nString(UIStrings.profileOptions);
  }

  #onProfileTitleChanged(): void {
    if (!this.small) {
      this.mainTitle = this.profile.title;
    }
    this.#onStateChange?.();
  }

  updateStatus(event: Common.EventTarget.EventTargetEvent<StatusUpdate>): void {
    const statusUpdate = event.data;
    if (statusUpdate.subtitle !== null) {
      this.subtitle = statusUpdate.subtitle;
      this.hasStatusSubtitle = true;
    }
    if (typeof statusUpdate.wait === 'boolean') {
      this.wait = statusUpdate.wait;
    }
    this.#onStateChange?.();
  }

  ondblclick(): boolean {
    if (!this.isEditing) {
      this.isEditing = true;
      this.#onStateChange?.();
    }
    return false;
  }

  commitEditing(newTitle: string): void {
    this.isEditing = false;
    if (newTitle.trim().length > 0) {
      this.mainTitle = newTitle;
      this.profile.setTitle(newTitle);
    }
    this.#onStateChange?.();
  }

  cancelEditing(): void {
    if (!this.isEditing) {
      return;
    }
    this.isEditing = false;
    this.#onStateChange?.();
  }

  dispose(): void {
    this.profile.removeEventListener(ProfileHeaderEvents.UPDATE_STATUS, this.updateStatus, this);
    this.profile.removeEventListener(ProfileHeaderEvents.PROFILE_TITLE_CHANGED, this.#onProfileTitleChanged, this);
  }

  onselect(): boolean {
    this.dataDisplayDelegate.showProfile(this.profile);
    return true;
  }

  ondelete(): boolean {
    this.profile.profileType().removeProfile(this.profile);
    return true;
  }

  handleContextMenuEvent(event: Event): void {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    this.populateContextMenu(contextMenu);
    void contextMenu.show();
  }

  populateContextMenu(contextMenu: UI.ContextMenu.ContextMenu): void {
    contextMenu.appendItemsAtLocation('profilerMenu');
  }

  setSmall(small: boolean): void {
    if (this.small === small) {
      return;
    }
    this.small = small;
    this.#onStateChange?.();
  }

  setMainTitle(title: string): void {
    if (this.mainTitle === title) {
      return;
    }
    this.mainTitle = title;
    this.#onStateChange?.();
  }
}
