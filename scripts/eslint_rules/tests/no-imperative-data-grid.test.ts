// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import rule from '../lib/no-imperative-data-grid.ts';

import {RuleTester} from './utils/RuleTester.ts';

new RuleTester().run('no-imperative-data-grid', rule, {
  valid: [
    {
      name: 'allows the declarative data grid',
      code: 'html`<devtools-data-grid name="Requests"><table></table></devtools-data-grid>`;',
      filename: 'front_end/panels/foo/Foo.ts',
    },
    {
      name: 'allows type references to the legacy data grid',
      code: 'function rows(grid: DataGrid.DataGrid.DataGridImpl<unknown>): void {}',
      filename: 'front_end/panels/foo/Foo.ts',
    },
    {
      name: 'allows constructing data grid nodes',
      code: 'const node = new DataGrid.DataGrid.DataGridNode(data);',
      filename: 'front_end/panels/foo/Foo.ts',
    },
    {
      name: 'allows subclassing data grid nodes',
      code: 'class Node extends DataGrid.SortableDataGrid.SortableDataGridNode<Node> {}',
      filename: 'front_end/panels/foo/Foo.ts',
    },
    {
      name: 'allows unrelated classes with a matching prefix',
      code: 'const grid = new DataGridImplementationDetails();',
      filename: 'front_end/panels/foo/Foo.ts',
    },
  ],

  invalid: [
    {
      name: 'disallows new DataGridImpl',
      code: 'const grid = new DataGrid.DataGrid.DataGridImpl({displayName: "Foo", columns});',
      filename: 'front_end/panels/foo/Foo.ts',
      errors: [{messageId: 'noImperativeDataGrid', data: {className: 'DataGridImpl'}}],
    },
    {
      name: 'disallows new SortableDataGrid with type arguments',
      code: 'const grid = new DataGrid.SortableDataGrid.SortableDataGrid<Node>({displayName: "Foo", columns});',
      filename: 'front_end/panels/foo/Foo.ts',
      errors: [{messageId: 'noImperativeDataGrid', data: {className: 'SortableDataGrid'}}],
    },
    {
      name: 'disallows a directly imported ViewportDataGrid',
      code: 'const grid = new ViewportDataGrid({displayName: "Foo", columns});',
      filename: 'front_end/panels/foo/Foo.ts',
      errors: [{messageId: 'noImperativeDataGrid', data: {className: 'ViewportDataGrid'}}],
    },
    {
      name: 'disallows subclassing DataGridImpl',
      code: 'class Grid extends DataGrid.DataGrid.DataGridImpl<Node> {}',
      filename: 'front_end/panels/foo/Foo.ts',
      errors: [{messageId: 'noImperativeDataGridSubclass', data: {className: 'DataGridImpl'}}],
    },
    {
      name: 'disallows a class expression extending SortableDataGrid',
      code: 'const Grid = class extends SortableDataGrid<Node> {};',
      filename: 'front_end/panels/foo/Foo.ts',
      errors: [{messageId: 'noImperativeDataGridSubclass', data: {className: 'SortableDataGrid'}}],
    },
  ],
});
