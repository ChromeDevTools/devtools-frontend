#!/usr/bin/env vpython3
# Copyright 2026 The Chromium Authors
# Use of this source code is governed by a BSD-style license that can be
# found in the LICENSE file.
"""Unit tests for generate_protocol_typescript.py and protocol_dts_generator.ts."""

import json
import os
import subprocess
import sys
import tempfile
import unittest

GENERATOR = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                         'generate_protocol_typescript.py')

PROTOCOL = {
    'version': {
        'major': '1',
        'minor': '3'
    },
    'domains': [{
        'domain':
        'DOM',
        'types': [{
            'id': 'NodeId',
            'type': 'integer'
        }, {
            'id': 'Node',
            'type': 'object',
            'properties': [{
                'name': 'nodeId',
                '$ref': 'NodeId'
            }],
        }],
        'commands': [{
            'name':
            'getDocument',
            'description':
            'Returns the root DOM node.',
            'parameters': [{
                'name': 'depth',
                'type': 'integer',
                'optional': True,
                'description': 'The maximum depth.',
            }],
            'returns': [{
                'name': 'root',
                '$ref': 'Node'
            }],
        }],
        'events': [{
            'name': 'documentUpdated',
            'parameters': []
        }],
    }],
}


class GenerateProtocolTypescriptTest(unittest.TestCase):

    def setUp(self):
        tmpdir = tempfile.TemporaryDirectory()
        self.addCleanup(tmpdir.cleanup)
        self.protocol_json = os.path.join(tmpdir.name, 'protocol.json')
        self.output_dir = os.path.join(tmpdir.name, 'out')
        with open(self.protocol_json, 'w', encoding='utf-8') as f:
            json.dump(PROTOCOL, f)

    def run_generator(self, *args):
        return subprocess.run([sys.executable, GENERATOR] + list(args),
                              capture_output=True,
                              text=True,
                              check=False)

    def generate(self):
        result = self.run_generator('--output-dir', self.output_dir,
                                    self.protocol_json)
        self.assertEqual(result.returncode, 0, result.stderr)
        outputs = {}
        for filename in (
                'protocol.ts',
                'protocol-mapping.d.ts',
                'protocol-proxy-api.d.ts',
                'InspectorBackendCommands.ts',
                'InspectorBackendMetadata.ts',
        ):
            with open(os.path.join(self.output_dir, filename), 'rb') as f:
                outputs[filename] = f.read().decode('utf-8')
        return outputs

    def test_generates_protocol_and_backend_commands(self):
        outputs = self.generate()

        self.assertIn('export namespace DOM {', outputs['protocol.ts'])
        self.assertIn("'DOM.getDocument':", outputs['protocol-mapping.d.ts'])
        self.assertIn('export interface DOMApi {',
                      outputs['protocol-proxy-api.d.ts'])

        backend = outputs['InspectorBackendCommands.ts']
        self.assertIn(
            'export function registerCommands(inspectorBackend: '
            'InspectorBackendAPI): void {', backend)
        self.assertIn('inspectorBackend.registerCommand("DOM.getDocument");',
                      backend)
        self.assertIn(
            'inspectorBackend.registerEvent("DOM.documentUpdated", [])',
            backend)
        self.assertNotIn('registerType', backend)
        self.assertNotIn('Returns the root DOM node.', backend)

        metadata = outputs['InspectorBackendMetadata.ts']
        self.assertIn(
            'export function getProtocolMetadata(): ProtocolMetadata {',
            metadata)
        self.assertIn(
            'commands.set("DOM.getDocument", {parameters: '
            '[{"name":"depth","type":"number","optional":true,'
            '"description":"The maximum depth.","typeRef":null}], '
            'replyArgs: ["root"], description: "Returns the root DOM node."});',
            metadata)
        self.assertIn(
            'types.set("DOM.Node", [{"name":"nodeId",'
            '"type":"number","optional":false,"description":"",'
            '"typeRef":"DOM.NodeId"}]);', metadata)
        self.assertNotIn('registerEnum', metadata)
        self.assertNotIn('registerEvent', metadata)

    def test_enums_arrays_cross_domain_refs_and_escaping(self):
        protocol = {
            'version':
            PROTOCOL['version'],
            'domains': [
                {
                    'domain': 'Console',
                    'types': [{
                        'id': 'MessageId',
                        'type': 'integer',
                    }],
                },
                {
                    'domain': 'Page',
                    'types': [{
                        'id': 'FrameId',
                        'type': 'string',
                    }],
                },
                {
                    'domain':
                    'DOM',
                    'types': [
                        {
                            'id': 'NodeKind',
                            'type': 'string',
                            'enum': ['element-node', 'html-node'],
                        },
                        {
                            'id': 'NodeList',
                            'type': 'array',
                            'items': {
                                '$ref': 'Page.FrameId',
                            },
                        },
                        {
                            'id': 'TagList',
                            'type': 'array',
                            'items': {
                                'type': 'string',
                            },
                        },
                        {
                            'id':
                            'Node',
                            'type':
                            'object',
                            'properties': [
                                {
                                    'name': 'status',
                                    'type': 'string',
                                    'enum': ['active', 'detached'],
                                },
                                {
                                    'name': 'frameId',
                                    '$ref': 'Page.FrameId',
                                },
                                {
                                    'name': 'consoleMessageId',
                                    '$ref': 'Console.MessageId',
                                },
                            ],
                        },
                    ],
                    'commands': [{
                        'name':
                        'query',
                        'description':
                        'Uses "quotes" and backslash \\ at end\\',
                        'parameters': [{
                            'name':
                            'mode',
                            'type':
                            'string',
                            'enum': ['fast', 'full'],
                            'description':
                            'Line 1\nLine 2 with "quotes" \\',
                        }],
                        'returns': [{
                            'name': 'ids',
                            '$ref': 'NodeList',
                        }],
                    }],
                    'events': [{
                        'name':
                        'updated',
                        'parameters': [{
                            'name': 'reason',
                            'type': 'string',
                            'enum': ['inserted', 'removed'],
                        }],
                    }],
                },
            ],
        }
        with open(self.protocol_json, 'w', encoding='utf-8') as f:
            json.dump(protocol, f)

        outputs = self.generate()
        backend = outputs['InspectorBackendCommands.ts']
        metadata = outputs['InspectorBackendMetadata.ts']

        self.assertIn(
            'inspectorBackend.registerEnum("DOM.NodeKind", '
            '{ElementNode: "element-node", HTMLNode: "html-node"});', backend)
        self.assertIn(
            'inspectorBackend.registerEnum("DOM.NodeStatus", '
            '{Active: "active", Detached: "detached"});', backend)
        self.assertIn(
            'inspectorBackend.registerEnum("DOM.UpdatedEventReason", '
            '{Inserted: "inserted", Removed: "removed"});', backend)
        self.assertIn(
            'inspectorBackend.registerEnum("DOM.QueryRequestMode", '
            '{Fast: "fast", Full: "full"});', backend)
        self.assertIn(
            'inspectorBackend.registerEvent("DOM.updated", ["reason"]);',
            backend)
        self.assertIn('inspectorBackend.registerCommand("DOM.query");',
                      backend)
        self.assertIn(
            'commands.set("DOM.query", {parameters: '
            '[{"name":"mode","type":"string","optional":false,'
            '"description":"Line 1 Line 2 with \\"quotes\\" \\\\",'
            '"typeRef":"DOM.QueryRequestMode"}], replyArgs: ["ids"], '
            'description: "Uses \\"quotes\\" and backslash \\\\ at end\\\\"});',
            metadata)
        self.assertIn(
            'types.set("DOM.NodeList", '
            '[{"name":"NodeList","type":"array","optional":false,'
            '"description":"","typeRef":"Page.FrameId"}]);', metadata)
        self.assertIn(
            'types.set("DOM.TagList", '
            '[{"name":"TagList","type":"array","optional":false,'
            '"description":"","typeRef":"string"}]);', metadata)
        self.assertIn(
            '{"name":"frameId","type":"string","optional":false,'
            '"description":"","typeRef":"Page.FrameId"}', metadata)
        self.assertIn(
            '{"name":"consoleMessageId","type":"number","optional":false,'
            '"description":"","typeRef":"Console.MessageId"}', metadata)

    def test_skips_non_allowlisted_domains(self):
        protocol = {
            'version':
            PROTOCOL['version'],
            'domains':
            PROTOCOL['domains'] + [
                {
                    'domain': 'Console',
                    'commands': [{
                        'name': 'enable'
                    }],
                },
                {
                    'domain': 'Tethering',
                    'commands': [{
                        'name': 'bind'
                    }],
                },
            ],
        }
        with open(self.protocol_json, 'w', encoding='utf-8') as f:
            json.dump(protocol, f)

        outputs = self.generate()

        self.assertIn('export namespace DOM {', outputs['protocol.ts'])
        for filename, contents in outputs.items():
            self.assertNotIn('Console', contents, filename)
            self.assertNotIn('Tethering', contents, filename)

    def test_header_does_not_depend_on_the_checkout(self):
        outputs = self.generate()

        backend = outputs['InspectorBackendCommands.ts']
        self.assertTrue(
            backend.startswith(
                '// Copyright 2020 The Chromium Authors\n'
                '// Use of this source code is governed by a BSD-style license that can be\n'
                '// found in the LICENSE file.\n'
                '// File is generated by scripts/protocol_typescript/protocol_dts_generator.ts\n'
            ), backend[:300])
        metadata = outputs['InspectorBackendMetadata.ts']
        self.assertTrue(
            metadata.startswith(
                '// Copyright 2026 The Chromium Authors\n'
                '// Use of this source code is governed by a BSD-style license that can be\n'
                '// found in the LICENSE file.\n'
                '// File is generated by scripts/protocol_typescript/protocol_dts_generator.ts\n'
            ), metadata[:300])
        for filename, contents in outputs.items():
            self.assertNotIn('\r', contents, filename)

    def test_always_rewrites_outputs(self):
        # scripts/build/run_with_restat.py restores the mtime of outputs whose
        # bytes did not change; the generator itself must always write.
        first = self.generate()
        paths = [
            os.path.join(self.output_dir, 'InspectorBackendCommands.ts'),
            os.path.join(self.output_dir, 'InspectorBackendMetadata.ts'),
        ]
        old_mtimes = {}
        for output_path in paths:
            mtime = os.stat(output_path).st_mtime_ns
            old_mtimes[output_path] = mtime - 1_000_000_000
            os.utime(output_path,
                     ns=(old_mtimes[output_path], old_mtimes[output_path]))

        second = self.generate()

        self.assertEqual(first, second)
        for output_path in paths:
            self.assertNotEqual(
                os.stat(output_path).st_mtime_ns, old_mtimes[output_path])

    def test_requires_output_dir_and_input(self):
        self.assertNotEqual(
            self.run_generator(self.protocol_json).returncode, 0)
        self.assertNotEqual(
            self.run_generator('--output-dir', self.output_dir).returncode, 0)
        self.assertFalse(os.path.exists(self.output_dir))


if __name__ == '__main__':
    unittest.main()
