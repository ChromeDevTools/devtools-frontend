// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api, @devtools/no-lit-render-outside-of-view */

/*
 * Copyright (C) 2008 Apple Inc. All Rights Reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 * 1. Redistributions of source code must retain the above copyright
 *    notice, this list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright
 *    notice, this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 *
 * THIS SOFTWARE IS PROVIDED BY APPLE INC. ``AS IS'' AND ANY
 * EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
 * PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL APPLE INC. OR
 * CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL,
 * EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO,
 * PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
 * PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY
 * OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

import '../../ui/legacy/legacy.js';
import '../../ui/kit/kit.js';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import objectValueStyles from '../../ui/legacy/components/object_ui/objectValue.css.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, type LitTemplate, nothing, render} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import {
  DetachedElementsProfileHeader,
  DetachedElementsProfileType,
  DetachedElementsProfileView,
} from './HeapDetachedElementsView.js';
import heapProfilerStyles from './heapProfiler.css.js';
import {HeapProfileView, SamplingHeapProfileHeader, SamplingHeapProfileType} from './HeapProfileView.js';
import {
  HeapProfileHeader,
  HeapSnapshotProfileType,
  HeapSnapshotView,
  TrackingHeapSnapshotProfileType,
} from './HeapSnapshotView.js';
import {
  type DataDisplayDelegate,
  ProfileEvents as ProfileTypeEvents,
  ProfileHeader,
  type ProfileType,
} from './ProfileHeader.js';
import {Events as ProfileLauncherEvents, ProfileLauncherView} from './ProfileLauncherView.js';
import {ProfileSidebarTreeElement} from './ProfileSidebarTreeElement.js';
import profilesPanelStyles from './profilesPanel.css.js';
import profilesSidebarTreeStyles from './profilesSidebarTree.css.js';
import type {ProfileTypeRegistry} from './ProfileTypeRegistry.js';
import {WritableProfileHeader} from './WritableProfileHeader.js';

const UIStrings = {
  /**
   * @description Error message when attempting to load an unsupported profile file format.
   * @example {'.js', '.json'} PH1
   */
  cantLoadFileSupportedFile: 'Can’t load file. Supported file extensions: \'\'{PH1}\'\'.',
  /**
   * @description Error message when trying to load a profile while a recording is currently active.
   */
  cantLoadProfileWhileAnother: 'Can’t load profile while another profile is being recorded',
  /**
   * @description Error header when loading a profile file fails.
   */
  profileLoadingFailed: 'Profile loading failed',
  /**
   * @description Detailed error reason string shown when profile loading fails.
   * @example {cannot open file} PH1
   */
  failReason: 'Reason: {PH1}',
  /**
   * @description Header for a profile run iteration in the Profiles sidebar.
   * @example {2} PH1
   */
  runD: 'Run {PH1}',
  /**
   * @description Sidebar section header for collected profiles.
   */
  profiles: 'Profiles',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/profiler/ProfilesPanel.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

const {classMap, ifDefined, repeat} = Directives;
const {bindToAction} = UI.UIUtils;
const {widget} = UI.Widget;

export interface SidebarProfileGroup {
  title: string;
  elements: readonly ProfileSidebarTreeElement[];
}

export type SidebarSectionEntry = ProfileSidebarTreeElement|SidebarProfileGroup;

export interface SidebarSection {
  typeId: string;
  title: string;
  entries: readonly SidebarSectionEntry[];
}

interface ProfileSidebarItemViewInput {
  title: string;
  subtitle: string;
  wait: boolean;
  isEditing: boolean;
  profileOptionsTitle: string;
  onCommit: (newTitle: string) => void;
  onCancel: () => void;
  populateMenuCall: (contextMenu: UI.ContextMenu.ContextMenu) => void;
}

const PROFILE_SIDEBAR_ITEM_VIEW =
    (input: ProfileSidebarItemViewInput, _output: undefined, target: HTMLElement): void => {
      const hasSubtitle = input.subtitle.length > 0;
      // clang-format off
  render(html`
    <div class=${classMap({icon: true, spinner: input.wait})}></div>
    <div class=${classMap({titles: true, 'no-subtitle': !hasSubtitle})}
         jslog=${VisualLogging.value('title').track({dblclick: true, change: true})}>
      <span class="title-container">
        <devtools-prompt
            class=${classMap({title: true, editing: input.isEditing})}
            value=${input.title}
            ?editing=${input.isEditing}
            @commit=${(event: UI.TextPrompt.TextPromptElement.CommitEvent) => input.onCommit(event.detail)}
            @cancel=${input.onCancel}>${input.title}</devtools-prompt>
      </span>
      <span class="subtitle">${hasSubtitle ? `(${input.subtitle})` : nothing}</span>
    </div>
    <devtools-menu-button
        .iconName=${'dots-vertical'}
        title=${input.profileOptionsTitle}
        tabindex="-1"
        jslog=${VisualLogging.dropDown('profile-options').track({click: true})}
        .populateMenuCall=${input.populateMenuCall}></devtools-menu-button>`, target);
      // clang-format on
    };

class ProfileSidebarItemWidget extends UI.Widget.Widget {
  #title = '';
  #subtitle = '';
  #wait = false;
  #isEditing = false;
  #profileOptionsTitle = '';
  #onCommit: (newTitle: string) => void = () => {};
  #onCancel: () => void = () => {};
  #populateMenuCall: (contextMenu: UI.ContextMenu.ContextMenu) => void = () => {};
  readonly #view: typeof PROFILE_SIDEBAR_ITEM_VIEW;

  constructor(element?: HTMLElement, view = PROFILE_SIDEBAR_ITEM_VIEW) {
    super(element);
    this.#view = view;
  }

  set title(value: string) {
    if (this.#title === value) {
      return;
    }
    this.#title = value;
    this.requestUpdate();
  }

  set subtitle(value: string) {
    if (this.#subtitle === value) {
      return;
    }
    this.#subtitle = value;
    this.requestUpdate();
  }

  set wait(value: boolean) {
    if (this.#wait === value) {
      return;
    }
    this.#wait = value;
    this.requestUpdate();
  }

  set isEditing(value: boolean) {
    if (this.#isEditing === value) {
      return;
    }
    this.#isEditing = value;
    this.requestUpdate();
  }

  set profileOptionsTitle(value: string) {
    if (this.#profileOptionsTitle === value) {
      return;
    }
    this.#profileOptionsTitle = value;
    this.requestUpdate();
  }

  set onCommit(value: (newTitle: string) => void) {
    if (this.#onCommit === value) {
      return;
    }
    this.#onCommit = value;
    this.requestUpdate();
  }

  set onCancel(value: () => void) {
    if (this.#onCancel === value) {
      return;
    }
    this.#onCancel = value;
    this.requestUpdate();
  }

  set populateMenuCall(value: (contextMenu: UI.ContextMenu.ContextMenu) => void) {
    if (this.#populateMenuCall === value) {
      return;
    }
    this.#populateMenuCall = value;
    this.requestUpdate();
  }

  override wasShown(): void {
    super.wasShown();
    this.requestUpdate();
  }

  override performUpdate(): void {
    this.#view(
        {
          title: this.#title,
          subtitle: this.#subtitle,
          wait: this.#wait,
          isEditing: this.#isEditing,
          profileOptionsTitle: this.#profileOptionsTitle,
          onCommit: this.#onCommit,
          onCancel: this.#onCancel,
          populateMenuCall: this.#populateMenuCall,
        },
        undefined,
        this.contentElement,
    );
  }
}

function renderProfileTreeItem(entry: ProfileSidebarTreeElement, selected: boolean): LitTemplate {
  const ariaLabel = entry.hasStatusSubtitle ? `${entry.profile.title}, ${entry.subtitle}` : undefined;
  // clang-format off
  return html`
    <li role="treeitem"
        class=${classMap({
          [entry.className]: Boolean(entry.className),
          small: entry.small,
          wait: entry.wait,
        })}
        jslog-context="profile-item"
        aria-description=${entry.profile.profileType().name}
        aria-label=${ifDefined(ariaLabel)}
        ?selected=${selected}
        @select=${(event: UI.TreeOutline.TreeViewElement.SelectEvent) => {
          if (event.detail.selectedByUser) {
            entry.onselect();
          }
        }}
        @dblclick=${() => entry.ondblclick()}
        @contextmenu=${(event: Event) => entry.handleContextMenuEvent(event)}
        @keydown=${(event: KeyboardEvent) => {
          if ((event.key === 'Backspace' || event.key === 'Delete') && !entry.isEditing && !UI.UIUtils.isEditing()) {
            entry.ondelete();
            event.consume(true);
          }
        }}>
      ${widget(ProfileSidebarItemWidget, {
        title: entry.mainTitle,
        subtitle: entry.subtitle,
        wait: entry.wait,
        isEditing: entry.isEditing,
        profileOptionsTitle: entry.profileOptionsTitle,
        onCommit: newTitle => entry.commitEditing(newTitle),
        onCancel: () => entry.cancelEditing(),
        populateMenuCall: contextMenu => entry.populateContextMenu(contextMenu),
      })}
    </li>`;
  // clang-format on
}

function createSidebarTreeElement(
    profiler: ProfileHeader,
    dataDisplayDelegate: DataDisplayDelegate,
    onStateChange?: () => void,
    ): ProfileSidebarTreeElement {
  if (profiler instanceof HeapProfileHeader) {
    return new ProfileSidebarTreeElement(dataDisplayDelegate, profiler, 'heap-snapshot-sidebar-tree-item',
                                         onStateChange);
  }
  if (profiler instanceof WritableProfileHeader) {
    return new ProfileSidebarTreeElement(dataDisplayDelegate, profiler, 'profile-sidebar-tree-item', onStateChange);
  }

  throw new Error('Not implemented.');
}

function createView(profiler: ProfileHeader, dataDisplayDelegate: DataDisplayDelegate, registry: ProfileTypeRegistry):
    UI.View.SimpleView {
  if (profiler instanceof HeapProfileHeader) {
    return new HeapSnapshotView(dataDisplayDelegate, profiler, registry);
  }
  if (profiler instanceof SamplingHeapProfileHeader) {
    return new HeapProfileView(profiler);
  }
  if (profiler instanceof DetachedElementsProfileHeader) {
    return new DetachedElementsProfileView(dataDisplayDelegate, profiler);
  }

  throw new Error('Not implemented.');
}

/**
 * Some profile views expose a searchable view and some, such as the launcher, do not.
 */
interface MaybeSearchableView {
  searchableView?(): UI.SearchableView.SearchableView|null;
}

export class ProfilesPanel extends UI.Panel.PanelWithSidebar implements DataDisplayDelegate {
  readonly #sidebarTreeContainer = document.createElement('div');
  #sidebarSections: ProfileTypeSidebarSection[] = [];
  #selectedSidebarElement: ProfileSidebarTreeElement|null = null;
  profileViews: HTMLDivElement;
  readonly toolbarElement: HTMLDivElement;
  toggleRecordAction: UI.ActionRegistration.Action;
  readonly #sidebarToolbarContainer = document.createElement('div');
  #recordButtonTitle: string;
  #recordButtonEnabled: boolean;
  #recordButtonToggled: boolean;
  #fileSelectorElement?: HTMLInputElement;
  readonly #saveToFileAction: UI.ActionRegistration.Action;
  readonly profileViewToolbar: UI.Toolbar.Toolbar;
  profileGroups: Record<string, ProfileGroup>;
  launcherView: ProfileLauncherView;
  visibleView!: UI.Widget.Widget|undefined;
  readonly profileToView: Array<{
    profile: ProfileHeader,
    view: UI.Widget.Widget,
  }>;
  typeIdToSidebarSection: Record<string, ProfileTypeSidebarSection>;
  selectedProfileType?: ProfileType;
  static #registry: ProfileTypeRegistry|null = null;
  static get registry(): ProfileTypeRegistry {
    if (!ProfilesPanel.#registry) {
      ProfilesPanel.#registry = {
        heapSnapshotProfileType: new HeapSnapshotProfileType(),
        trackingHeapSnapshotProfileType: new TrackingHeapSnapshotProfileType(),
        samplingHeapProfileType: new SamplingHeapProfileType(),
        detachedElementProfileType: new DetachedElementsProfileType(),
      };
    }
    return ProfilesPanel.#registry;
  }

  static resetRegistryForTest(): void {
    ProfilesPanel.#registry = null;
  }

  constructor(
      name: string,
      recordingActionId: string,
  ) {
    super(name);
    this.registerRequiredCSS(objectValueStyles, profilesPanelStyles, heapProfilerStyles);

    const mainContainer = new UI.Widget.VBox();
    this.splitWidget().setMainWidget(mainContainer);

    this.panelSidebarElement().appendChild(this.#sidebarTreeContainer);

    this.profileViews = document.createElement('div');
    this.profileViews.id = 'profile-views';
    this.profileViews.classList.add('vbox');
    mainContainer.element.appendChild(this.profileViews);

    this.toolbarElement = document.createElement('div');
    this.toolbarElement.classList.add('profiles-toolbar');
    mainContainer.element.insertBefore(this.toolbarElement, mainContainer.element.firstChild);

    this.panelSidebarElement().classList.add('profiles-tree-sidebar');
    this.panelSidebarElement().insertBefore(this.#sidebarToolbarContainer, this.panelSidebarElement().firstChild);
    this.toggleRecordAction = UI.ActionRegistry.ActionRegistry.instance().getAction(recordingActionId);
    this.#recordButtonTitle = this.toggleRecordAction.title();
    this.#recordButtonEnabled = this.toggleRecordAction.enabled();
    this.#recordButtonToggled = this.toggleRecordAction.toggled();
    this.#saveToFileAction = UI.ActionRegistry.ActionRegistry.instance().getAction('profiler.save-to-file');
    this.#saveToFileAction.setEnabled(false);

    this.profileViewToolbar = this.toolbarElement.createChild('devtools-toolbar');
    this.profileViewToolbar.wrappable = true;
    this.profileViewToolbar.setAttribute('jslog', `${VisualLogging.toolbar('profile-view')}`);

    this.profileGroups = {};
    this.launcherView = new ProfileLauncherView(this);
    this.launcherView.addEventListener(ProfileLauncherEvents.PROFILE_TYPE_SELECTED, this.onProfileTypeSelected, this);

    this.profileToView = [];

    this.typeIdToSidebarSection = {};

    const types = this.profileTypes;
    for (let i = 0; i < types.length; i++) {
      this.registerProfileType(types[i]);
    }
    this.launcherView.restoreSelectedProfileType();
    this.showLauncherView();
    this.requestUpdate();

    SDK.TargetManager.TargetManager.instance().addEventListener(
        SDK.TargetManager.Events.SUSPEND_STATE_CHANGED, this.onSuspendStateChanged, this);
    UI.Context.Context.instance().addFlavorChangeListener(
        SDK.CPUProfilerModel.CPUProfilerModel, this.updateProfileTypeSpecificUI, this);
    UI.Context.Context.instance().addFlavorChangeListener(
        SDK.HeapProfilerModel.HeapProfilerModel, this.updateProfileTypeSpecificUI, this);
  }

  override performUpdate(): void {
    const iconName = this.toggleRecordAction.icon() ?? '';
    const recordButtonData: Buttons.Button.ButtonData = {
      variant: Buttons.Button.Variant.ICON_TOGGLE,
      iconName,
      toggledIconName: this.toggleRecordAction.toggledIcon() ?? iconName,
      toggleType: this.toggleRecordAction.toggleWithRedColor() ? Buttons.Button.ToggleType.RED :
                                                                 Buttons.Button.ToggleType.PRIMARY,
      toggled: this.#recordButtonToggled,
      toggleOnClick: false,
      disabled: !this.#recordButtonEnabled,
    };
    // clang-format off
    render(html`
          <devtools-toolbar wrappable>
            <devtools-button .title=${this.#recordButtonTitle}
                             .accessibleLabel=${this.#recordButtonTitle}
                             .data=${recordButtonData}
                             jslog=${
                                 VisualLogging.toggle().track({click: true}).context(this.toggleRecordAction.id())}
                             @click=${this.#onToggleRecord}></devtools-button>
            <devtools-button ${bindToAction('profiler.clear-all')}></devtools-button>
            <div class="toolbar-divider"></div>
            <devtools-button ${bindToAction('profiler.load-from-file')}></devtools-button>
            <devtools-button ${bindToAction('profiler.save-to-file')}></devtools-button>
            <div class="toolbar-divider"></div>
            <devtools-button ${bindToAction('components.collect-garbage')}></devtools-button>
          </devtools-toolbar>`, this.#sidebarToolbarContainer, {
      container: {
        classes: ['profiles-toolbar'],
        attributes: {jslog: `${VisualLogging.toolbar('profiles-sidebar')}`},
      },
    });
    render(html`<devtools-tree class="profiles-sidebar-tree-box" autofocus
                       .template=${html`
                         <style>${profilesSidebarTreeStyles}</style>
                         <ul role="tree">
                           <li role="treeitem"
                               class="profile-launcher-view-tree-item"
                               ?selected=${(this.visibleView === this.launcherView)}
                               @select=${(event: UI.TreeOutline.TreeViewElement.SelectEvent) => {
                                 if (event.detail.selectedByUser) {
                                   this.#onSelectLauncher();
                                 }
                               }}>
                             <div class="leading-icons icons-container">
                               <devtools-icon name="tune"></devtools-icon>
                             </div>
                             <div class="titles no-subtitle">
                               <span class="title-container">
                                 <span class="title">${i18nString(UIStrings.profiles)}</span>
                               </span>
                             </div>
                           </li>
                           ${repeat(
                               this.#sidebarSections.map(s => s.toSidebarSection()).filter(section => section.entries.length > 0),
                               section => section.typeId,
                               section => html`
                             <li role="treeitem"
                                 class="profiles-tree-section"
                                 selectable="false"
                                 collapsible="false"
                                 open>
                               ${section.title}
                               <ul role="group">
                                 ${repeat(section.entries, entry => entry, entry =>
                                     entry instanceof ProfileSidebarTreeElement ?
                                         renderProfileTreeItem(entry, entry === this.#selectedSidebarElement) : html`
                                       <li role="treeitem"
                                           class="profile-group-sidebar-tree-item"
                                           selectable="false"
                                           toggle-on-click
                                           open>
                                         <div class="icon"></div>
                                         <div class="titles no-subtitle">
                                           <span class="title-container">
                                             <span class="title">${entry.title}</span>
                                           </span>
                                         </div>
                                         <ul role="group">
                                           ${repeat(entry.elements, el => el, el =>
                                               renderProfileTreeItem(el, el === this.#selectedSidebarElement))}
                                         </ul>
                                       </li>`)}
                               </ul>
                             </li>`)}
                         </ul>`}>
        </devtools-tree>`, this.#sidebarTreeContainer, {container: {classes: ['vbox', 'flex-auto']}});
    // clang-format on
  }

  readonly #onToggleRecord = (): void => {
    void this.toggleRecordAction.execute();
  };

  readonly #onSelectLauncher = (): void => {
    if (this.visibleView !== this.launcherView) {
      this.showLauncherView();
    }
  };

  get profileTypes(): ProfileType[] {
    return Object.values(ProfilesPanel.registry);
  }

  override searchableView(): UI.SearchableView.SearchableView|null {
    const visibleView = this.visibleView as MaybeSearchableView | undefined;
    return visibleView?.searchableView ? visibleView.searchableView() : null;
  }

  findProfileTypeByExtension(fileName: string): ProfileType|null {
    return this.profileTypes.find(
               type => Boolean(type.fileExtension()) && fileName.endsWith(type.fileExtension() || '')) ||
        null;
  }

  async loadFromFile(file: File): Promise<void> {
    const profileType = this.findProfileTypeByExtension(file.name);
    if (!profileType) {
      const extensions = new Set(this.profileTypes.map(type => type.fileExtension()).filter(ext => ext));
      Common.Console.Console.instance().error(
          i18nString(UIStrings.cantLoadFileSupportedFile, {PH1: Array.from(extensions).join('\', \'')}));
      return;
    }

    if (Boolean(profileType.profileBeingRecorded())) {
      Common.Console.Console.instance().error(i18nString(UIStrings.cantLoadProfileWhileAnother));
      return;
    }

    const error = await profileType.loadFromFile(file);
    if (error && 'message' in error) {
      void UI.UIUtils.MessageDialog.show(
          i18nString(UIStrings.profileLoadingFailed), i18nString(UIStrings.failReason, {PH1: error.message}), undefined,
          'profile-loading-failed');
    }
  }

  toggleRecord(): boolean {
    if (!this.toggleRecordAction.enabled()) {
      return true;
    }
    const toggleButton = UI.DOMUtilities.deepActiveElement(this.element.ownerDocument);
    const type = this.selectedProfileType;
    if (!type) {
      return true;
    }
    const isProfiling = type.buttonClicked();
    this.updateToggleRecordAction(isProfiling);
    if (isProfiling) {
      this.launcherView.profileStarted();
      if (type.hasTemporaryView()) {
        this.showProfile(type.profileBeingRecorded());
      }
    } else {
      this.launcherView.profileFinished();
    }
    if (toggleButton) {
      (toggleButton as HTMLElement).focus();
    }
    return true;
  }

  onSuspendStateChanged(): void {
    this.updateToggleRecordAction(this.toggleRecordAction.toggled());
  }

  updateToggleRecordAction(toggled: boolean): void {
    const hasSelectedTarget = Boolean(
        UI.Context.Context.instance().flavor(SDK.CPUProfilerModel.CPUProfilerModel) ||
        UI.Context.Context.instance().flavor(SDK.HeapProfilerModel.HeapProfilerModel));
    const enable = toggled || (!SDK.TargetManager.TargetManager.instance().allTargetsSuspended() && hasSelectedTarget);
    this.toggleRecordAction.setEnabled(enable);
    this.toggleRecordAction.setToggled(toggled);
    this.#recordButtonEnabled = enable;
    this.#recordButtonToggled = toggled;
    if (enable) {
      this.#recordButtonTitle = this.selectedProfileType ? this.selectedProfileType.buttonTooltip : '';
    } else {
      this.#recordButtonTitle = UI.UIUtils.anotherProfilerActiveLabel();
    }
    if (this.selectedProfileType) {
      this.launcherView.updateProfileType(this.selectedProfileType, enable);
    }
    this.requestUpdate();
  }

  profileBeingRecordedRemoved(): void {
    this.updateToggleRecordAction(false);
    this.launcherView.profileFinished();
  }

  onProfileTypeSelected(event: Common.EventTarget.EventTargetEvent<ProfileType>): void {
    this.selectedProfileType = event.data;
    this.updateProfileTypeSpecificUI();
  }

  updateProfileTypeSpecificUI(): void {
    this.updateToggleRecordAction(this.toggleRecordAction.toggled());
  }

  reset(): void {
    this.profileTypes.forEach(type => type.reset());

    this.closeVisibleView();

    this.profileGroups = {};
    this.updateToggleRecordAction(false);
    this.launcherView.profileFinished();

    this.profileViewToolbar.removeToolbarItems();
    this.showLauncherView();
  }

  showLauncherView(): void {
    this.closeVisibleView();
    this.#selectedSidebarElement = null;
    this.profileViewToolbar.removeToolbarItems();
    this.launcherView.show(this.profileViews);
    this.visibleView = this.launcherView;
    this.toolbarElement.classList.add('hidden');
    this.#saveToFileAction.setEnabled(false);
    this.requestUpdate();
  }

  registerProfileType(profileType: ProfileType): void {
    this.launcherView.addProfileType(profileType);
    const profileTypeSection = new ProfileTypeSidebarSection(this, profileType, () => this.requestUpdate());
    this.typeIdToSidebarSection[profileType.id] = profileTypeSection;
    this.#sidebarSections.push(profileTypeSection);
    this.requestUpdate();

    function onAddProfileHeader(this: ProfilesPanel, event: Common.EventTarget.EventTargetEvent<ProfileHeader>): void {
      this.addProfileHeader(event.data);
    }

    function onRemoveProfileHeader(
        this: ProfilesPanel, event: Common.EventTarget.EventTargetEvent<ProfileHeader>): void {
      this.removeProfileHeader(event.data);
    }

    function profileComplete(this: ProfilesPanel, event: Common.EventTarget.EventTargetEvent<ProfileHeader>): void {
      this.showProfile(event.data);
    }

    profileType.addEventListener(ProfileTypeEvents.VIEW_UPDATED, this.updateProfileTypeSpecificUI, this);
    profileType.addEventListener(ProfileTypeEvents.ADD_PROFILE_HEADER, onAddProfileHeader, this);
    profileType.addEventListener(ProfileTypeEvents.REMOVE_PROFILE_HEADER, onRemoveProfileHeader, this);
    profileType.addEventListener(ProfileTypeEvents.PROFILE_COMPLETE, profileComplete, this);

    const profiles = profileType.getProfiles();
    for (let i = 0; i < profiles.length; i++) {
      this.addProfileHeader(profiles[i]);
    }
  }

  showLoadFromFileDialog(): void {
    this.#fileSelectorElement = UI.UIUtils.createFileSelectorElement(this.loadFromFile.bind(this));
    this.#fileSelectorElement.click();
  }

  addProfileHeader(profile: ProfileHeader): void {
    const profileType = profile.profileType();
    const typeId = profileType.id;
    this.typeIdToSidebarSection[typeId].addProfileHeader(profile);
    this.requestUpdate();
    if (!this.visibleView || this.visibleView === this.launcherView) {
      this.showProfile(profile);
    }
  }

  removeProfileHeader(profile: ProfileHeader): void {
    if (profile.profileType().profileBeingRecorded() === profile) {
      this.profileBeingRecordedRemoved();
    }

    const i = this.indexOfViewForProfile(profile);
    if (i !== -1) {
      this.profileToView.splice(i, 1);
    }

    const wasSelected = this.#selectedSidebarElement?.profile === profile;
    const typeId = profile.profileType().id;
    const {sectionIsEmpty, nextProfile} = this.typeIdToSidebarSection[typeId].removeProfileHeader(profile);
    this.requestUpdate();

    // No other item will be selected if there aren't any other profiles, so
    // make sure that view gets cleared when the last profile is removed.
    if (sectionIsEmpty) {
      this.showLauncherView();
    } else if (wasSelected) {
      if (nextProfile) {
        this.showProfile(nextProfile);
      } else {
        this.showLauncherView();
      }
    }
  }

  showProfile(profile: ProfileHeader|null): UI.Widget.Widget|null {
    if (!profile ||
        (profile.profileType().profileBeingRecorded() === profile) && !profile.profileType().hasTemporaryView()) {
      return null;
    }

    const profileTypeSection = this.typeIdToSidebarSection[profile.profileType().id];
    const sidebarElement = profileTypeSection?.sidebarElementForProfile(profile) ?? null;
    this.#selectSidebarElement(sidebarElement);
    this.#saveToFileAction.setEnabled(profile.canSaveToFile());

    const view = this.viewForProfile(profile);
    if (view === this.visibleView) {
      return view;
    }

    this.closeVisibleView();
    UI.Context.Context.instance().setFlavor(ProfileHeader, profile);
    view.show(this.profileViews);
    this.toolbarElement.classList.remove('hidden');
    this.visibleView = view;
    this.requestUpdate();

    this.profileViewToolbar.removeToolbarItems();

    void (view as unknown as UI.View.View).toolbarItems().then(items => {
      render(items, this.profileViewToolbar);
    });

    return view;
  }

  showObject(_snapshotObjectId: string, _perspectiveName: string): void {
  }

  async linkifyObject(_nodeIndex: number): Promise<Element|null> {
    return null;
  }

  viewForProfile(profile: ProfileHeader): UI.Widget.Widget {
    const index = this.indexOfViewForProfile(profile);
    if (index !== -1) {
      return this.profileToView[index].view;
    }
    const view = createView(profile, this, ProfilesPanel.registry);
    view.element.classList.add('profile-view');
    this.profileToView.push({profile, view});
    return view;
  }

  indexOfViewForProfile(profile: ProfileHeader): number {
    return this.profileToView.findIndex(item => item.profile === profile);
  }

  closeVisibleView(): void {
    UI.Context.Context.instance().setFlavor(ProfileHeader, null);
    this.#saveToFileAction.setEnabled(false);
    if (this.visibleView) {
      this.visibleView.detach();
    }
    delete this.visibleView;
  }

  #selectSidebarElement(sidebarElement: ProfileSidebarTreeElement|null): void {
    this.#selectedSidebarElement = sidebarElement;
    this.requestUpdate();
  }

  override wasShown(): void {
    super.wasShown();
    UI.Context.Context.instance().setFlavor(ProfilesPanel, this);
    this.requestUpdate();
  }

  override willHide(): void {
    UI.Context.Context.instance().setFlavor(ProfilesPanel, null);
    super.willHide();
  }
}

export class ProfileTypeSidebarSection {
  dataDisplayDelegate: DataDisplayDelegate;
  readonly #profileType: ProfileType;
  readonly #onUpdate?: () => void;
  readonly profileTreeElements: ProfileSidebarTreeElement[];
  profileGroups: Map<string, ProfileGroup>;
  readonly #elementToGroup = new WeakMap<ProfileSidebarTreeElement, {key: string, group: ProfileGroup}>();
  #entries: SidebarSectionEntry[] = [];

  constructor(dataDisplayDelegate: DataDisplayDelegate, profileType: ProfileType, onUpdate?: () => void) {
    this.dataDisplayDelegate = dataDisplayDelegate;
    this.#profileType = profileType;
    this.#onUpdate = onUpdate;
    this.profileTreeElements = [];
    this.profileGroups = new Map();
  }

  toSidebarSection(): SidebarSection {
    return {
      typeId: this.#profileType.id,
      title: this.#profileType.treeItemTitle,
      entries: [...this.#entries],
    };
  }

  addProfileHeader(profile: ProfileHeader): void {
    const profileType = profile.profileType();
    const profileTreeElement = createSidebarTreeElement(profile, this.dataDisplayDelegate, this.#onUpdate);
    this.profileTreeElements.push(profileTreeElement);

    if (!profile.fromFile() && profileType.profileBeingRecorded() !== profile) {
      const profileTitle = profile.title;
      let group = this.profileGroups.get(profileTitle);
      if (!group) {
        const elements: ProfileSidebarTreeElement[] = [];
        group = {
          profileSidebarTreeElements: elements,
          sidebarGroup: {
            title: profileTitle,
            elements,
          },
        };
        this.profileGroups.set(profileTitle, group);
      }
      group.profileSidebarTreeElements.push(profileTreeElement);
      this.#elementToGroup.set(profileTreeElement, {key: profileTitle, group});

      const groupSize = group.profileSidebarTreeElements.length;
      if (groupSize === 2) {
        const firstProfileTreeElement = group.profileSidebarTreeElements[0];
        // Replace the first profile at the same index with the group.
        const index = this.#entries.indexOf(firstProfileTreeElement);
        if (index !== -1) {
          this.#entries.splice(index, 1, group.sidebarGroup);
        } else {
          this.#entries.push(group.sidebarGroup);
        }

        firstProfileTreeElement.setSmall(true);
        firstProfileTreeElement.setMainTitle(i18nString(UIStrings.runD, {PH1: 1}));
      }

      if (groupSize >= 2) {
        profileTreeElement.setSmall(true);
        profileTreeElement.setMainTitle(i18nString(UIStrings.runD, {PH1: groupSize}));
        group.sidebarGroup.elements = [...group.profileSidebarTreeElements];
        return;
      }
    }

    this.#entries.push(profileTreeElement);
  }

  removeProfileHeader(profile: ProfileHeader): {sectionIsEmpty: boolean, nextProfile: ProfileHeader|null} {
    const index = this.sidebarElementIndex(profile);
    if (index === -1) {
      return {sectionIsEmpty: false, nextProfile: null};
    }
    const profileTreeElement = this.profileTreeElements[index];
    this.profileTreeElements.splice(index, 1);

    let nextProfile: ProfileHeader|null = null;
    const groupInfo = this.#elementToGroup.get(profileTreeElement);
    this.#elementToGroup.delete(profileTreeElement);
    if (groupInfo) {
      const {key, group} = groupInfo;
      const groupElements = group.profileSidebarTreeElements;
      const groupIndex = groupElements.indexOf(profileTreeElement);
      if (groupIndex !== -1) {
        groupElements.splice(groupIndex, 1);
      }
      group.sidebarGroup.elements = [...groupElements];
      if (groupElements.length === 1) {
        // Move the last profile out of its group and remove the group.
        const pos = this.#entries.indexOf(group.sidebarGroup);
        if (pos !== -1) {
          this.#entries.splice(pos, 1, groupElements[0]);
        }
        groupElements[0].setSmall(false);
        groupElements[0].setMainTitle(groupElements[0].profile.title);
        nextProfile = groupElements[0].profile;
      } else if (groupElements.length === 0) {
        const entryIndex = this.#entries.indexOf(profileTreeElement);
        if (entryIndex !== -1) {
          this.#entries.splice(entryIndex, 1);
        }
        this.profileGroups.delete(key);
      } else if (groupIndex !== -1) {
        nextProfile = groupElements[Math.min(groupIndex, groupElements.length - 1)].profile;
      }
    } else {
      const entryIndex = this.#entries.indexOf(profileTreeElement);
      if (entryIndex !== -1) {
        this.#entries.splice(entryIndex, 1);
      }
    }
    if (!nextProfile && this.profileTreeElements.length > 0) {
      nextProfile = this.profileTreeElements[Math.min(index, this.profileTreeElements.length - 1)].profile;
    }
    profileTreeElement.dispose();

    return {sectionIsEmpty: this.#entries.length === 0, nextProfile};
  }

  sidebarElementForProfile(profile: ProfileHeader): ProfileSidebarTreeElement|null {
    const index = this.sidebarElementIndex(profile);
    return index === -1 ? null : this.profileTreeElements[index];
  }

  sidebarElementIndex(profile: ProfileHeader): number {
    const elements = this.profileTreeElements;
    for (let i = 0; i < elements.length; i++) {
      if (elements[i].profile === profile) {
        return i;
      }
    }
    return -1;
  }
}

export interface ProfileGroup {
  profileSidebarTreeElements: ProfileSidebarTreeElement[];
  sidebarGroup: SidebarProfileGroup;
}

export class ActionDelegate implements UI.ActionRegistration.ActionDelegate {
  handleAction(context: UI.Context.Context, actionId: string): boolean {
    switch (actionId) {
      case 'profiler.clear-all': {
        const profilesPanel = context.flavor(ProfilesPanel);
        if (profilesPanel !== null) {
          profilesPanel.reset();
          return true;
        }
        return false;
      }
      case 'profiler.load-from-file': {
        const profilesPanel = context.flavor(ProfilesPanel);
        if (profilesPanel !== null) {
          profilesPanel.showLoadFromFileDialog();
          return true;
        }
        return false;
      }
      case 'profiler.save-to-file': {
        const profile = context.flavor(ProfileHeader);
        if (profile !== null) {
          profile.saveToFile();
          return true;
        }
        return false;
      }
      case 'profiler.delete-profile': {
        const profile = context.flavor(ProfileHeader);
        if (profile !== null) {
          profile.profileType().removeProfile(profile);
          return true;
        }
        return false;
      }
    }
    return false;
  }
}
