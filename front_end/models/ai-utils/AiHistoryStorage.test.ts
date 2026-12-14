// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';

import * as Common from '../../core/common/common.js';

import * as AiUtils from './ai-utils.js';

describe('AiHistoryStorage', () => {
  const agent1: AiUtils.AiHistoryStorage.SerializedConversation = {
    id: 'id1',
    type: AiUtils.AiHistoryStorage.ConversationType.STYLING,
    history: [],
  };
  const agent2: AiUtils.AiHistoryStorage.SerializedConversation = {
    id: 'id2',
    type: AiUtils.AiHistoryStorage.ConversationType.FILE,
    history: [],
  };
  const agent3: AiUtils.AiHistoryStorage.SerializedConversation = {
    id: 'id3',
    type: AiUtils.AiHistoryStorage.ConversationType.NETWORK,
    history: [],
  };
  const agent4: AiUtils.AiHistoryStorage.SerializedConversation = {
    id: 'id4',
    type: AiUtils.AiHistoryStorage.ConversationType.STYLING,
    history: [
      {
        type: 'user-query',
        query: 'text',
        imageId: 'image-id1',
        imageInput: undefined,
      },
      {
        type: 'answer',
        text: 'answer',
        complete: true,
      },
      {
        type: 'user-query',
        query: 'text',
        imageId: 'image-id2',
        imageInput: undefined,
      },
    ],
  };
  const serializedImage1: AiUtils.AiHistoryStorage.SerializedImage = {
    id: 'image-id1',
    data: 'imageInput',
    mimeType: 'image/jpeg',
  };
  const serializedImage2: AiUtils.AiHistoryStorage.SerializedImage = {
    id: 'image-id2',
    data: 'imageInput',
    mimeType: 'image/jpeg',
  };

  let settings: Common.Settings.Settings;

  beforeEach(() => {
    let data: Record<string, string> = {};
    const dummyStorage = new Common.Settings.SettingsStorage({}, {
      get(setting) {
        return Promise.resolve(data[setting]);
      },
      set(setting, value) {
        data[setting] = value;
      },
      clear() {
        data = {};
      },
      remove(setting) {
        delete data[setting];
      },
      register(_setting) {},
    });
    settings = new Common.Settings.Settings({
      syncedStorage: dummyStorage,
      globalStorage: dummyStorage,
      localStorage: dummyStorage,
      console: new Common.Console.Console(),
    });
  });

  function getStorage(maxStorageSize?: number) {
    return new AiUtils.AiHistoryStorage.AiHistoryStorage(settings, maxStorageSize);
  }

  it('should create and retrieve history entry', async () => {
    const storage = getStorage();
    await storage.upsertHistoryEntry(agent1);
    assert.deepEqual(
        storage.getHistory(),
        [{
          id: 'id1',
          type: 'freestyler' as AiUtils.AiHistoryStorage.ConversationType,
          history: [],
        }],
    );
    await storage.upsertHistoryEntry(agent2);
    assert.deepEqual(
        storage.getHistory(),
        [
          {
            id: 'id1',
            type: 'freestyler' as AiUtils.AiHistoryStorage.ConversationType,
            history: [],
          },
          {
            id: 'id2',
            type: 'drjones-file' as AiUtils.AiHistoryStorage.ConversationType,
            history: [],
          },
        ],
    );
  });

  it('should cap history entries to MAX_CONVERSATIONS_COUNT and evict oldest and clean up their images', async () => {
    const storage = getStorage();

    await storage.upsertImage(serializedImage1);
    const oldestConv: AiUtils.AiHistoryStorage.SerializedConversation = {
      id: 'oldest-id',
      type: AiUtils.AiHistoryStorage.ConversationType.STYLING,
      history: [
        {
          type: 'user-query',
          query: 'oldest text',
          imageId: 'image-id1',
          imageInput: undefined,
        },
      ],
    };
    await storage.upsertHistoryEntry(oldestConv);

    await storage.upsertImage(serializedImage2);
    const newerConvWithImage: AiUtils.AiHistoryStorage.SerializedConversation = {
      id: 'newer-id-with-image',
      type: AiUtils.AiHistoryStorage.ConversationType.STYLING,
      history: [
        {
          type: 'user-query',
          query: 'newer text',
          imageId: 'image-id2',
          imageInput: undefined,
        },
      ],
    };
    await storage.upsertHistoryEntry(newerConvWithImage);

    assert.deepEqual(
        storage.getImageHistory(),
        [serializedImage1, serializedImage2],
    );

    // Insert dummy entries to trigger eviction
    for (let i = 0; i < AiUtils.AiHistoryStorage.MAX_CONVERSATIONS_COUNT - 1; i++) {
      await storage.upsertHistoryEntry({
        id: `dummy-id-${i}`,
        type: AiUtils.AiHistoryStorage.ConversationType.STYLING,
        history: [],
      });
    }

    const history = storage.getHistory();
    assert.lengthOf(history, 50);

    assert.isUndefined(history.find(c => c.id === 'oldest-id'));
    assert.isDefined(history.find(c => c.id === 'newer-id-with-image'));

    assert.deepEqual(
        storage.getImageHistory(),
        [serializedImage2],
    );
  });

  it('should update history entries correctly', async () => {
    const storage = getStorage();
    await storage.upsertHistoryEntry(agent1);
    await storage.upsertHistoryEntry(agent2);
    await storage.upsertHistoryEntry({
      ...agent1,
      history: [
        {
          type: 'user-query',
          query: 'text',
        },
      ],
    });
    assert.deepEqual(
        storage.getHistory(),
        [
          {
            id: 'id1',
            type: 'freestyler' as AiUtils.AiHistoryStorage.ConversationType,
            history: [
              {
                type: 'user-query',
                query: 'text',
              },
            ],
          },
          {
            id: 'id2',
            type: 'drjones-file' as AiUtils.AiHistoryStorage.ConversationType,
            history: [],
          },
        ],
    );

    await storage.upsertHistoryEntry(agent3);
    assert.deepEqual(
        storage.getHistory(),
        [
          {
            id: 'id1',
            type: 'freestyler' as AiUtils.AiHistoryStorage.ConversationType,
            history: [
              {
                type: 'user-query',
                query: 'text',
              },
            ],
          },
          {
            id: 'id2',
            type: 'drjones-file' as AiUtils.AiHistoryStorage.ConversationType,
            history: [],
          },
          {
            id: 'id3',
            type: 'drjones-network-request' as AiUtils.AiHistoryStorage.ConversationType,
            history: [],
          },
        ],
    );
    assert.deepEqual(
        storage.getImageHistory(),
        [],
    );

    await storage.upsertImage(serializedImage1);
    await storage.upsertImage(serializedImage2);
    await storage.upsertHistoryEntry(agent4);
    assert.deepEqual(
        storage.getHistory(),
        [
          {
            id: 'id1',
            type: 'freestyler' as AiUtils.AiHistoryStorage.ConversationType,
            history: [
              {
                type: 'user-query',
                query: 'text',
              },
            ],
          },
          {
            id: 'id2',
            type: 'drjones-file' as AiUtils.AiHistoryStorage.ConversationType,
            history: [],
          },
          {
            id: 'id3',
            type: 'drjones-network-request' as AiUtils.AiHistoryStorage.ConversationType,
            history: [],
          },
          {
            id: 'id4',
            type: 'freestyler' as AiUtils.AiHistoryStorage.ConversationType,
            history: [
              {
                type: 'user-query',
                query: 'text',
                imageId: 'image-id1',
                imageInput: undefined,
              },
              {
                type: 'answer',
                text: 'answer',
                complete: true,
              },
              {
                type: 'user-query',
                query: 'text',
                imageId: 'image-id2',
                imageInput: undefined,
              },
            ],
          },
        ],
    );
    assert.deepEqual(
        storage.getImageHistory(),
        [
          {
            id: 'image-id1',
            data: 'imageInput',
            mimeType: 'image/jpeg',
          },
          {
            id: 'image-id2',
            data: 'imageInput',
            mimeType: 'image/jpeg',
          },
        ],
    );
  });

  it('should delete a single entry', async () => {
    const storage = getStorage();
    await storage.upsertHistoryEntry(agent1);
    await storage.upsertHistoryEntry(agent2);
    await storage.upsertHistoryEntry(agent3);
    await storage.deleteHistoryEntry('id2');
    assert.deepEqual(
        storage.getHistory(),
        [
          {
            id: 'id1',
            type: 'freestyler' as AiUtils.AiHistoryStorage.ConversationType,
            history: [],
          },
          {
            id: 'id3',
            type: 'drjones-network-request' as AiUtils.AiHistoryStorage.ConversationType,
            history: [],
          },
        ],
    );
  });

  it('should delete image history entry', async () => {
    const storage = getStorage();
    await storage.upsertHistoryEntry(agent1);
    await storage.upsertHistoryEntry(agent2);
    await storage.upsertHistoryEntry(agent3);
    await storage.upsertImage(serializedImage1);
    await storage.upsertImage(serializedImage2);
    await storage.upsertHistoryEntry(agent4);
    await storage.deleteHistoryEntry('id4');
    assert.deepEqual(
        storage.getHistory(),
        [
          {
            id: 'id1',
            type: 'freestyler' as AiUtils.AiHistoryStorage.ConversationType,
            history: [],
          },
          {
            id: 'id2',
            type: 'drjones-file' as AiUtils.AiHistoryStorage.ConversationType,
            history: [],
          },
          {
            id: 'id3',
            type: 'drjones-network-request' as AiUtils.AiHistoryStorage.ConversationType,
            history: [],
          },
        ],
    );
    assert.deepEqual(
        storage.getImageHistory(),
        [],
    );
  });

  it('should delete all entries', async () => {
    const storage = getStorage();
    await storage.upsertHistoryEntry(agent1);
    await storage.upsertHistoryEntry(agent2);
    await storage.upsertHistoryEntry(agent3);
    await storage.upsertImage(serializedImage1);
    await storage.upsertImage(serializedImage2);
    await storage.upsertHistoryEntry(agent4);
    await storage.addRecentPrompt('prompt');
    const historyDeletedPromise = storage.once('AiHistoryDeleted' as AiUtils.AiHistoryStorage.Events.HISTORY_DELETED);
    await storage.deleteAll();
    assert.deepEqual(
        storage.getHistory(),
        [],
    );
    assert.deepEqual(
        storage.getImageHistory(),
        [],
    );
    assert.deepEqual(
        storage.getRecentPrompts(),
        [],
    );
    await historyDeletedPromise;
  });

  it('should store and retrieve recent prompts', async () => {
    const storage = getStorage();
    await storage.addRecentPrompt('prompt 1');
    await storage.addRecentPrompt('prompt 2');
    assert.deepEqual(storage.getRecentPrompts(), ['prompt 2', 'prompt 1']);
  });

  it('should move existing prompts to the top and deduplicate', async () => {
    const storage = getStorage();
    await storage.addRecentPrompt('prompt 1');
    await storage.addRecentPrompt('prompt 2');
    await storage.addRecentPrompt('prompt 1');
    assert.deepEqual(storage.getRecentPrompts(), ['prompt 1', 'prompt 2']);
  });

  it('should prune recent prompts by count', async () => {
    const storage = getStorage();
    for (let i = 0; i < AiUtils.AiHistoryStorage.MAX_RECENT_PROMPTS_COUNT + 5; i++) {
      await storage.addRecentPrompt(`prompt ${i}`);
    }
    const recentPrompts = storage.getRecentPrompts();
    assert.lengthOf(recentPrompts, AiUtils.AiHistoryStorage.MAX_RECENT_PROMPTS_COUNT);
    assert.strictEqual(recentPrompts[0], `prompt ${AiUtils.AiHistoryStorage.MAX_RECENT_PROMPTS_COUNT + 4}`);
  });

  it('should prune recent prompts by total character length', async () => {
    const storage = getStorage();
    const largePrompt = 'a'.repeat(AiUtils.AiHistoryStorage.RECENT_PROMPTS_SIZE_LIMIT);
    await storage.addRecentPrompt('small prompt');
    await storage.addRecentPrompt(largePrompt);

    const recentPrompts = storage.getRecentPrompts();
    assert.lengthOf(recentPrompts, 1);
    assert.strictEqual(recentPrompts[0], largePrompt);

    await storage.addRecentPrompt('another small');
    const recentPrompts2 = storage.getRecentPrompts();
    assert.lengthOf(recentPrompts2, 1);
    assert.strictEqual(recentPrompts2[0], 'another small');
  });

  it('should not store empty or whitespace-only prompts', async () => {
    const storage = getStorage();
    await storage.addRecentPrompt('');
    await storage.addRecentPrompt('   ');
    assert.lengthOf(storage.getRecentPrompts(), 0);
  });

  it('should limit the amount of stored images', async () => {
    const MAX_STORAGE_SIZE = 2;
    const storage = getStorage(MAX_STORAGE_SIZE);

    await storage.upsertImage({
      id: 'image-id1',
      data: '1',
      mimeType: 'image/jpeg',
    });
    await storage.upsertHistoryEntry(agent1);
    await storage.upsertImage({
      id: 'image-id2',
      data: '2',
      mimeType: 'image/jpeg',
    });
    await storage.upsertImage({
      id: 'image-id3',
      data: '3',
      mimeType: 'image/jpeg',
    });
    await storage.upsertHistoryEntry(agent2);
    await storage.upsertImage({
      id: 'image-id4',
      data: '4',
      mimeType: 'image/jpeg',
    });
    await storage.upsertHistoryEntry(agent3);
    const imageHistory = storage.getImageHistory();
    const imageData1 = imageHistory.find(item => item.id === 'image-id1');
    const imageData2 = imageHistory.find(item => item.id === 'image-id2');
    const imageData3 = imageHistory.find(item => item.id === 'image-id3');
    const imageData4 = imageHistory.find(item => item.id === 'image-id4');

    assert.notExists(imageData1);
    assert.notExists(imageData2);
    assert.deepEqual(imageData3, {
      id: 'image-id3',
      data: '3',
      mimeType: 'image/jpeg',
    });
    assert.deepEqual(imageData4, {
      id: 'image-id4',
      data: '4',
      mimeType: 'image/jpeg',
    });
  });
});
