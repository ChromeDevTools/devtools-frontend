// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

function loadDynamicScript() {
  var scriptElement = document.createElement('script');
  scriptElement.textContent = 'function bar() { } \nconsole.log("DYNAMIC <script>");';
  document.head.appendChild(scriptElement);
}

document.write('<scrip' + 't>function foo() { } \nconsole.log("DYNAMIC document.write()");</sc' + 'ript>');
loadDynamicScript();
