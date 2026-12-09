// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

self.onmessage = event => {
  fetch(new Request(event.data.url, event.data.init))
      .then(response => response.text().then(text => self.postMessage(text)), () => self.postMessage('FETCH_FAILED'));
};
