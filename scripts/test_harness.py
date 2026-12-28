#!/usr/bin/env python3

# Copyright 2026 The Chromium Authors
# Use of this source code is governed by a BSD-style license that can be
# found in the LICENSE file.

import argparse
from collections import Counter
import contextlib
import json
import os
import re
import subprocess
import sys
import unittest

# The goal of this test is to verify e2e behavior of our test harness w.r.t how
# it reports test results.


class DevToolsTestHarness(unittest.TestCase):
    target_name = 'Default'
    build_dir = 'out/Default'
    gen_dir = 'out/Default/gen'
    debug_mode = False

    @contextlib.contextmanager
    def _expectations_file(self, content):
        import tempfile
        with tempfile.NamedTemporaryFile(mode='w', delete=False) as f:
            f.write(content)
            expectations_file = f.name
        try:
            yield expectations_file
        finally:
            os.remove(expectations_file)

    def run_test_with_rdb(self, cmd_args, tr_fields=None):
        cmd = [
            "vpython3", "scripts/tools/dt.py", "rdb", "vpython3",
            "third_party/node/node.py", "--output"
        ] + cmd_args
        process = subprocess.Popen(cmd,
                                   stderr=subprocess.PIPE,
                                   stdout=subprocess.PIPE,
                                   text=True)
        stdout, stderr = process.communicate()
        if getattr(self, 'debug_mode', False):
            sys.stdout.write(stdout)
            sys.stdout.write(stderr)

        match = re.search(
            r'rdb-stream: created invocation - .*?/ui/inv/([^\s"\']+)', stderr)
        if not match:
            match = re.search(r'invocations/([^\s"\']+)', stderr)

        self.assertIsNotNone(
            match,
            f"Failed to find rdb invocation ID in the output.\nStdout: {stdout}\nStderr: {stderr}"
        )

        invocation_id = match.group(1)
        if invocation_id.startswith('invocations/'):
            invocation_id = invocation_id[len('invocations/'):]

        query_cmd = ["rdb", "query", invocation_id, "-json"]
        if tr_fields:
            query_cmd += ["-tr-fields", tr_fields]
        query_process = subprocess.run(query_cmd,
                                       capture_output=True,
                                       text=True)
        self.assertEqual(query_process.returncode, 0,
                         f"rdb query failed: {query_process.stderr}")

        results = []
        for line in query_process.stdout.strip().split('\n'):
            line = line.strip()
            if not line or not line.startswith('{'):
                continue
            try:
                data = json.loads(line)
                if 'testResult' in data:
                    results.append(data['testResult'])
            except json.JSONDecodeError:
                pass

        return results, process.returncode

    def run_test_with_output(self, cmd_args, env=None):
        cmd = ["vpython3", "third_party/node/node.py", "--output"] + cmd_args
        process = subprocess.run(cmd,
                                 stdout=subprocess.PIPE,
                                 stderr=subprocess.PIPE,
                                 text=True,
                                 env=env)
        if getattr(self, 'debug_mode', False):
            sys.stdout.write(process.stdout)
            sys.stdout.write(process.stderr)
        return process.stdout, process.stderr, process.returncode


    def _resolve_test_file(self, test_file):
        if test_file.startswith("@"):
            rsp_path = test_file[1:]
            if os.path.isabs(rsp_path):
                return "@" + rsp_path
            return "@" + os.path.abspath(rsp_path)

        match = re.match(r'^(.*\.([tj]s))(.*)$', test_file)
        if match:
            path_part = match.group(1)
            suffix = match.group(3)
        else:
            path_part = test_file
            suffix = ""

        if path_part.endswith(".ts"):
            path_part = path_part[:-3] + ".js"

        if path_part.startswith(f"{self.build_dir}/"):
            pass
        elif path_part.startswith("gen/"):
            path_part = os.path.join(self.build_dir, path_part)
        else:
            path_part = os.path.join(self.gen_dir, path_part)
        return os.path.abspath(path_part) + suffix

    def run_unit_test(self, test_file, tr_fields=None):
        if isinstance(test_file, str):
            test_files = [test_file]
        else:
            test_files = test_file

        abs_test_files = [self._resolve_test_file(f) for f in test_files]
        cmd = [
            "node_modules/karma/bin/karma", "start",
            os.path.join(self.gen_dir, "test/unit/karma.conf.js"), "--"
        ] + abs_test_files
        return self.run_test_with_rdb(cmd, tr_fields=tr_fields)

    def run_node_unit_test(self, test_file, tr_fields=None):
        abs_test_file = self._resolve_test_file(test_file)
        return self.run_test_with_rdb([
            os.path.join(self.gen_dir, "test/unit/run-mocha.js"), abs_test_file
        ],
                                      tr_fields=tr_fields)

    def run_e2e_test(self, test_file):
        abs_test_file = self._resolve_test_file(test_file)
        return self.run_test_with_rdb([
            os.path.join(self.gen_dir, "test/harness/run-mocha.js"),
            abs_test_file
        ])

    def test_unit(self):
        results, exit_code = self.run_unit_test(
            "test/harness/unit/unit.test.ts")
        self.assertEqual(exit_code, 0)
        self.assertEqual(
            len(results), 1,
            f"Expected exactly one test result, got {len(results)}")
        self.assertEqual(
            results[0].get('testId'),
            'test/harness/unit/unit.test.ts:unit:should_run_a_basic_unit_test_successfully'
        )
        self.assertEqual(results[0].get('status'), 'PASS')
        self.assertIs(results[0].get('expected'), True)

    def test_unit_artifacts(self):
        results, exit_code = self.run_unit_test(
            "test/harness/unit/multi_logs.test.ts")
        self.assertEqual(exit_code, 0)
        self.assertEqual(
            len(results), 2,
            f"Expected exactly 2 test results, got {len(results)}")
        results.sort(key=lambda r: r.get('testId'))

        test_id_1 = results[0].get('testId')
        safe_id_1 = re.sub(r'[^a-zA-Z0-9_.-]', '_', test_id_1)
        log_path_1 = os.path.join(self.build_dir, 'artifacts', 'test-logs',
                                  f"{safe_id_1}.log")
        self.assertTrue(os.path.exists(log_path_1),
                        f"Artifact file {log_path_1} does not exist")
        with open(log_path_1, 'r') as f:
            content_1 = f.read()
        self.assertIn('HARNESS_UNIT_TEST_LOG_1', content_1)
        self.assertNotIn('HARNESS_UNIT_TEST_LOG_2', content_1)

        test_id_2 = results[1].get('testId')
        safe_id_2 = re.sub(r'[^a-zA-Z0-9_.-]', '_', test_id_2)
        log_path_2 = os.path.join(self.build_dir, 'artifacts', 'test-logs',
                                  f"{safe_id_2}.log")
        self.assertTrue(os.path.exists(log_path_2),
                        f"Artifact file {log_path_2} does not exist")
        with open(log_path_2, 'r') as f:
            content_2 = f.read()
        self.assertIn('HARNESS_UNIT_TEST_LOG_2', content_2)
        self.assertNotIn('HARNESS_UNIT_TEST_LOG_1', content_2)

    def test_unit_response_file(self):
        import tempfile
        abs_test_file_1 = self._resolve_test_file(
            "test/harness/unit/unit.test.ts")
        abs_test_file_2 = self._resolve_test_file(
            "test/harness/unit/unit_2.test.ts")
        with tempfile.NamedTemporaryFile(mode='w', suffix='.rsp',
                                         delete=False) as f:
            f.write(f"{abs_test_file_1}\n{abs_test_file_2}\n")
            rsp_file = f.name
        try:
            results, exit_code = self.run_unit_test(f"@{rsp_file}")
            self.assertEqual(exit_code, 0)
            self.assertEqual(
                len(results), 2,
                f"Expected exactly 2 test results, got {len(results)}")
            test_ids = [r.get('testId') for r in results]
            self.assertIn(
                'test/harness/unit/unit.test.ts:unit:should_run_a_basic_unit_test_successfully',
                test_ids)
            self.assertIn(
                'test/harness/unit/unit_2.test.ts:unit_2:should_run_a_second_basic_unit_test_successfully',
                test_ids)
            for r in results:
                self.assertEqual(r.get('status'), 'PASS')
                self.assertIs(r.get('expected'), True)
        finally:
            os.unlink(rsp_file)

    def test_e2e(self):
        results, exit_code = self.run_e2e_test("test/harness/e2e/e2e.test.ts")
        self.assertEqual(exit_code, 0)
        self.assertEqual(
            len(results), 1,
            f"Expected exactly one test result, got {len(results)}")
        self.assertEqual(
            results[0].get('testId'),
            'test/harness/e2e/e2e.test.ts:test_harness_e2e_fixture:should_run_a_basic_e2e_test_successfully'
        )
        self.assertEqual(results[0].get('status'), 'PASS')
        self.assertIs(results[0].get('expected'), True)

    def test_e2e_duplicate(self):
        results, exit_code = self.run_e2e_test(
            "test/harness/e2e/duplicate.test.ts")
        self.assertEqual(exit_code, 1)
        self.assertEqual(
            len(results), 0,
            f"Expected exactly 0 test result, got {len(results)}")

    def test_unit_duplicate(self):
        results, exit_code = self.run_unit_test(
            "test/harness/unit/duplicate.test.ts")
        self.assertEqual(exit_code, 1)

    def test_unit_hooks(self):
        results, exit_code = self.run_unit_test(
            "test/harness/unit/hooks.test.ts")
        self.assertEqual(exit_code, 1)
        self.assertEqual(
            len(results), 3,
            f"Expected exactly 3 test results, got {len(results)}")
        self.assertEqual(results[0].get('testId'),
                         'test/harness/unit/hooks.test.ts:block_1:run_1')
        for r in results:
            if r.get('status') == 'FAIL':
                self.assertIs(r.get('expected', False), False)
            else:
                self.assertIs(r.get('expected'), True)
        self.assertEqual(results[0].get('status'), 'FAIL')
        self.assertEqual(results[1].get('testId'),
                         'test/harness/unit/hooks.test.ts:block_2:run_3')
        self.assertEqual(results[1].get('status'), 'PASS')
        self.assertEqual(results[2].get('testId'),
                         'test/harness/unit/hooks.test.ts:block_2:run_4')
        self.assertEqual(results[2].get('status'), 'PASS')

    def test_unit_global_before_hook(self):
        results, exit_code = self.run_unit_test(
            "test/harness/unit/global_before_hook_fail.test.ts")
        self.assertEqual(exit_code, 1)
        self.assertEqual(
            len(results), 0,
            f"Expected exactly 0 test result, got {len(results)}")

    def test_unit_multiple_files_hook_failure(self):
        results, exit_code = self.run_unit_test([
            "test/harness/unit/global_before_hook_fail.test.ts",
            "test/harness/unit/unit.test.ts"
        ])
        self.assertEqual(exit_code, 1)
        self.assertEqual(
            len(results), 0,
            f"Expected exactly 0 test results, got {len(results)}")

    def test_unit_global_after_hook(self):
        results, exit_code = self.run_unit_test(
            "test/harness/unit/global_after_hook_fail.test.ts")
        self.assertEqual(exit_code, 1)
        self.assertEqual(
            len(results), 1,
            f"Expected exactly 1 test result, got {len(results)}")
        self.assertEqual(
            results[0].get('testId'),
            'test/harness/unit/global_after_hook_fail.test.ts:block:run')
        self.assertEqual(results[0].get('status'), 'PASS')
        self.assertIs(results[0].get('expected'), True)

    def test_unit_after_each_hook(self):
        results, exit_code = self.run_unit_test(
            "test/harness/unit/after_each_hook_fail.test.ts")
        self.assertEqual(exit_code, 1)
        self.assertEqual(
            len(results), 2,
            f"Expected exactly 2 test results, got {len(results)}")
        results.sort(key=lambda r: r.get('status'))
        self.assertEqual(
            results[0].get('testId'),
            'test/harness/unit/after_each_hook_fail.test.ts:block:run')
        self.assertEqual(results[0].get('status'), 'FAIL')
        self.assertIs(results[0].get('expected', False), False)
        self.assertEqual(
            results[1].get('testId'),
            'test/harness/unit/after_each_hook_fail.test.ts:block:run')
        self.assertEqual(results[1].get('status'), 'PASS')
        self.assertIs(results[1].get('expected'), True)

    def test_unit_pending_async_and_timeout(self):
        abs_test_file = self._resolve_test_file(
            "test/harness/unit/pending_async.test.ts")
        stdout, stderr, exit_code = self.run_test_with_output([
            "node_modules/karma/bin/karma", "start",
            os.path.join(self.gen_dir, "test/unit/karma.conf.js"), "--",
            abs_test_file
        ])
        self.assertEqual(exit_code, 1)
        self.assertNotIn("Karma exited early", stdout)
        self.assertNotIn("Karma exited early", stderr)
        self.assertIn("Failed tests (2):", stdout)
        self.assertIn(
            "test/harness/unit/pending_async.test.ts:suite_1:times_out_with_pending_promise_and_timer",
            stdout)
        self.assertIn(
            "test/harness/unit/pending_async.test.ts:suite_1:fails_pending_activity_check_without_aborting_remaining_tests",
            stdout)

        results, rdb_exit_code = self.run_unit_test(
            "test/harness/unit/pending_async.test.ts")
        self.assertEqual(rdb_exit_code, 1)
        self.assertEqual(
            len(results), 4,
            f"Expected 4 test results (1 timeout FAIL, 1 PASS + 1 afterEach FAIL, 1 PASS), got {len(results)}"
        )
        by_id = {}
        for r in results:
            by_id.setdefault(r.get('testId'), []).append(r.get('status'))
        self.assertEqual(
            by_id.get(
                'test/harness/unit/pending_async.test.ts:suite_1:times_out_with_pending_promise_and_timer'
            ), ['FAIL'])
        self.assertEqual(
            sorted(
                by_id.get(
                    'test/harness/unit/pending_async.test.ts:suite_1:fails_pending_activity_check_without_aborting_remaining_tests',
                    [])), ['FAIL', 'PASS'])
        self.assertEqual(
            by_id.get(
                'test/harness/unit/pending_async.test.ts:suite_2:runs_after_timeout_and_pending_activity_failures'
            ), ['PASS'])

    def test_unit_widget_update_after_failure(self):
        results, exit_code = self.run_unit_test(
            "test/harness/unit/widget_update_after_failure.test.ts")
        self.assertEqual(exit_code, 1)
        statuses = {r.get('testId'): r.get('status') for r in results}
        self.assertEqual(
            statuses, {
                'test/harness/unit/widget_update_after_failure.test.ts:widget_updates_after_a_failed_test:fails_synchronously_after_requesting_a_widget_update':
                'FAIL',
                'test/harness/unit/widget_update_after_failure.test.ts:widget_updates_after_a_failed_test:still_runs_widget_updates_in_the_next_test':
                'PASS',
            })

    def test_unit_unexpected_console_error(self):
        test_file = "test/harness/unit/unexpected_console_error.test.ts"
        suite_prefix = f"{test_file}:unexpected_console_error_harness"
        abs_test_file = self._resolve_test_file(test_file)
        stdout, stderr, exit_code = self.run_test_with_output([
            "node_modules/karma/bin/karma", "start",
            os.path.join(self.gen_dir, "test/unit/karma.conf.js"), "--",
            abs_test_file
        ])
        self.assertEqual(exit_code, 1)
        self.assertNotIn("Karma exited early", stdout)
        self.assertNotIn("Karma exited early", stderr)
        self.assertIn("Failed tests (4):", stdout)
        self.assertIn("original failure", stdout)
        self.assertIn(f"{suite_prefix}:fails_when_console.error_is_called",
                      stdout)
        self.assertIn(f"{suite_prefix}:fails_when_console.warn_is_called",
                      stdout)
        self.assertIn(
            f"{suite_prefix}:fails_when_teardown_calls_console.error", stdout)
        self.assertIn(
            f"{suite_prefix}:"
            "preserves_original_failure_when_console.error_is_also_called",
            stdout)

        results, rdb_exit_code = self.run_unit_test(test_file)
        self.assertEqual(rdb_exit_code, 1)
        self.assertEqual(
            len(results), 8,
            f"Expected 8 test results (3 PASS + afterEach FAIL, 1 FAIL, 1 PASS), got {len(results)}"
        )
        by_id = {}
        for r in results:
            by_id.setdefault(r.get('testId'), []).append(r.get('status'))
        self.assertEqual(
            sorted(
                by_id.get(f'{suite_prefix}:fails_when_console.error_is_called',
                          [])), ['FAIL', 'PASS'])
        self.assertEqual(
            sorted(
                by_id.get(f'{suite_prefix}:fails_when_console.warn_is_called',
                          [])), ['FAIL', 'PASS'])
        self.assertEqual(
            sorted(
                by_id.get(
                    f'{suite_prefix}:fails_when_teardown_calls_console.error',
                    [])), ['FAIL', 'PASS'])
        self.assertEqual(
            by_id.get(
                f'{suite_prefix}:'
                'preserves_original_failure_when_console.error_is_also_called'
            ), ['FAIL'])
        self.assertEqual(
            by_id.get(f'{suite_prefix}:passes_subsequent_clean_test'),
            ['PASS'])

    def test_unit_before_each_hook(self):
        results, exit_code = self.run_unit_test(
            "test/harness/unit/before_each_hook_fail.test.ts")
        self.assertEqual(exit_code, 1)
        self.assertEqual(
            len(results), 1,
            f"Expected exactly 1 test result, got {len(results)}")
        self.assertEqual(
            results[0].get('testId'),
            'test/harness/unit/before_each_hook_fail.test.ts:block:run')
        self.assertEqual(results[0].get('status'), 'FAIL')
        self.assertIs(results[0].get('expected', False), False)

    def test_node_unit_errors(self):
        results, exit_code = self.run_node_unit_test(
            "test/harness/unit/errors.test.ts")
        self.assertEqual(exit_code, 1)
        self.assertEqual(
            len(results), 4,
            f"Expected exactly 4 test results, got {len(results)}")
        self.assertEqual(results[0].get('testId'),
                         'test/harness/unit/errors.test.ts:block_1:run_1')
        self.assertEqual(results[0].get('status'), 'PASS')
        self.assertIs(results[0].get('expected'), True)
        self.assertEqual(results[1].get('testId'),
                         'test/harness/unit/errors.test.ts:block_1:run_2')
        self.assertEqual(results[1].get('status'), 'PASS')
        self.assertIs(results[1].get('expected'), True)
        self.assertEqual(results[2].get('testId'),
                         'test/harness/unit/errors.test.ts:block_2:run_3')
        self.assertEqual(results[2].get('status'), 'FAIL')
        self.assertIs(results[2].get('expected', False), False)
        self.assertEqual(results[3].get('testId'),
                         'test/harness/unit/errors.test.ts:block_2:run_4')
        self.assertEqual(results[3].get('status'), 'PASS')
        self.assertIs(results[3].get('expected'), True)

    def test_unit_bail(self):
        abs_test_file = self._resolve_test_file(
            "test/harness/unit/errors.test.ts")
        results, exit_code = self.run_test_with_rdb([
            "node_modules/karma/bin/karma", "start",
            os.path.join(self.gen_dir, "test/unit/karma.conf.js"), "--",
            abs_test_file, "--bail"
        ])
        self.assertEqual(exit_code, 1)
        self.assertEqual(
            len(results), 3,
            f"Expected exactly 3 test results with --bail, got {len(results)}")
        self.assertEqual(results[0].get('testId'),
                         'test/harness/unit/errors.test.ts:block_1:run_1')
        self.assertEqual(results[0].get('status'), 'PASS')
        self.assertIs(results[0].get('expected'), True)
        self.assertEqual(results[1].get('testId'),
                         'test/harness/unit/errors.test.ts:block_1:run_2')
        self.assertEqual(results[1].get('status'), 'PASS')
        self.assertIs(results[1].get('expected'), True)
        self.assertEqual(results[2].get('testId'),
                         'test/harness/unit/errors.test.ts:block_2:run_3')
        self.assertEqual(results[2].get('status'), 'FAIL')
        self.assertIs(results[2].get('expected', False), False)

    def test_unit_ids(self):
        results, exit_code = self.run_unit_test(
            "test/harness/unit/hooks.test.ts:block_2:run_3")
        self.assertEqual(exit_code, 0)
        self.assertEqual(
            len(results), 1,
            f"Expected exactly one test result, got {len(results)}")
        self.assertEqual(results[0].get('testId'),
                         'test/harness/unit/hooks.test.ts:block_2:run_3')
        self.assertEqual(results[0].get('status'), 'PASS')
        self.assertIs(results[0].get('expected'), True)

    def test_unit_expectations(self):
        with self._expectations_file(
                "crbug.com/123 [ mac linux win32 ] test/harness/unit/hooks.test.ts [ Failure Pass ]\n"
        ) as expectations_file:
            abs_test_file = self._resolve_test_file(
                "test/harness/unit/hooks.test.ts")
            results, exit_code = self.run_test_with_rdb([
                "node_modules/karma/bin/karma", "start",
                os.path.join(self.gen_dir, "test/unit/karma.conf.js"), "--",
                abs_test_file, f"--expectations-file={expectations_file}"
            ])
            self.assertEqual(exit_code, 1)
            self.assertEqual(len(results), 3)
            for r in results:
                self.assertIs(r.get('expected'), True)

    def test_unit_expectations_unexpected_pass(self):
        with self._expectations_file(
                "crbug.com/123 [ mac linux win32 ] test/harness/unit/unit.test.ts [ Failure ]\n"
        ) as expectations_file:
            abs_test_file = self._resolve_test_file(
                "test/harness/unit/unit.test.ts")
            results, exit_code = self.run_test_with_rdb([
                "node_modules/karma/bin/karma", "start",
                os.path.join(self.gen_dir, "test/unit/karma.conf.js"), "--",
                abs_test_file, f"--expectations-file={expectations_file}"
            ])
            self.assertEqual(exit_code, 1)  # Unexpected pass means exit code 1
            self.assertEqual(len(results), 1)
            for r in results:
                self.assertEqual(r['status'], 'PASS')
                self.assertIs(r.get('expected', False), False)

    def test_unit_expectations_exact_id(self):
        with self._expectations_file(
                "crbug.com/123 [ mac linux win32 ] test/harness/unit/hooks.test.ts:block_1:run_1 [ Failure ]\n"
        ) as expectations_file:
            abs_test_file = self._resolve_test_file(
                "test/harness/unit/hooks.test.ts")
            results, exit_code = self.run_test_with_rdb([
                "node_modules/karma/bin/karma", "start",
                os.path.join(self.gen_dir, "test/unit/karma.conf.js"), "--",
                abs_test_file, f"--expectations-file={expectations_file}"
            ])
            self.assertEqual(exit_code, 1)  # run_2 fails and is unexpected
            self.assertEqual(len(results), 3)
            for r in results:
                if r.get('testId'
                         ) == 'test/harness/unit/hooks.test.ts:block_1:run_1':
                    self.assertIs(r.get('expected'), True)
                    self.assertEqual(r.get('status'), 'FAIL')
                else:
                    self.assertIs(r.get('expected'), True)
                    self.assertEqual(r.get('status'), 'PASS')

    def test_unit_expectations_skip_file(self):
        with self._expectations_file(
                "crbug.com/123 [ mac linux win32 ] test/harness/unit/unit.test.ts [ Skip ]\n"
        ) as expectations_file:
            abs_test_file = self._resolve_test_file(
                "test/harness/unit/unit.test.ts")
            abs_test_file_2 = self._resolve_test_file(
                "test/harness/unit/unit_2.test.ts")
            results, exit_code = self.run_test_with_rdb([
                "node_modules/karma/bin/karma", "start",
                os.path.join(self.gen_dir,
                             "test/unit/karma.conf.js"), "--", abs_test_file,
                abs_test_file_2, f"--expectations-file={expectations_file}"
            ])
            self.assertEqual(exit_code, 0)
            self.assertEqual(len(results), 2)
            results.sort(key=lambda r: r.get('testId'))
            self.assertEqual(results[0].get('status'), 'SKIP')
            self.assertIs(results[0].get('expected'), True)
            self.assertEqual(results[1].get('status'), 'PASS')
            self.assertIs(results[1].get('expected'), True)

    def test_unit_expectations_skip_exact_id(self):
        with self._expectations_file(
                "crbug.com/123 [ mac linux win32 ] test/harness/unit/unit.test.ts:unit:should_run_a_basic_unit_test_successfully [ Skip ]\n"
        ) as expectations_file:
            abs_test_file = self._resolve_test_file(
                "test/harness/unit/unit.test.ts")
            abs_test_file_2 = self._resolve_test_file(
                "test/harness/unit/unit_2.test.ts")
            results, exit_code = self.run_test_with_rdb([
                "node_modules/karma/bin/karma", "start",
                os.path.join(self.gen_dir,
                             "test/unit/karma.conf.js"), "--", abs_test_file,
                abs_test_file_2, f"--expectations-file={expectations_file}"
            ])
            self.assertEqual(exit_code, 0)
            self.assertEqual(len(results), 2)
            results.sort(key=lambda r: r.get('testId'))
            self.assertEqual(results[0].get('status'), 'SKIP')
            self.assertIs(results[0].get('expected'), True)
            self.assertEqual(results[1].get('status'), 'PASS')
            self.assertIs(results[1].get('expected'), True)

    def test_e2e_ids(self):
        results, exit_code = self.run_e2e_test(
            "test/harness/e2e/multiple.test.ts:multiple:run2")
        self.assertEqual(exit_code, 0)
        self.assertEqual(
            len(results), 1,
            f"Expected exactly one test result, got {len(results)}")
        self.assertEqual(results[0].get('testId'),
                         'test/harness/e2e/multiple.test.ts:multiple:run2')
        self.assertEqual(results[0].get('status'), 'PASS')
        self.assertIs(results[0].get('expected'), True)

    def test_e2e_errors(self):
        results, exit_code = self.run_e2e_test(
            "test/harness/e2e/errors.test.ts")
        self.assertEqual(exit_code, 1)
        self.assertEqual(
            len(results), 4,
            f"Expected exactly 4 test results, got {len(results)}")
        self.assertEqual(results[0].get('testId'),
                         'test/harness/e2e/errors.test.ts:block_1:run_1')
        self.assertEqual(results[0].get('status'), 'PASS')
        self.assertIs(results[0].get('expected'), True)
        self.assertEqual(results[1].get('testId'),
                         'test/harness/e2e/errors.test.ts:block_1:run_2')
        self.assertEqual(results[1].get('status'), 'PASS')
        self.assertIs(results[1].get('expected'), True)
        self.assertEqual(results[2].get('testId'),
                         'test/harness/e2e/errors.test.ts:block_2:run_3')
        self.assertEqual(results[2].get('status'), 'FAIL')
        self.assertIs(results[2].get('expected', False), False)
        self.assertEqual(results[3].get('testId'),
                         'test/harness/e2e/errors.test.ts:block_2:run_4')
        self.assertEqual(results[3].get('status'), 'PASS')
        self.assertIs(results[3].get('expected'), True)

    def test_e2e_bail(self):
        abs_test_file = self._resolve_test_file(
            "test/harness/e2e/errors.test.ts")
        results, exit_code = self.run_test_with_rdb([
            os.path.join(self.gen_dir, "test/harness/run-mocha.js"), "--",
            abs_test_file, "--bail"
        ])
        self.assertEqual(exit_code, 1)
        self.assertEqual(
            len(results), 3,
            f"Expected exactly 3 test results with --bail, got {len(results)}")
        self.assertEqual(results[0].get('testId'),
                         'test/harness/e2e/errors.test.ts:block_1:run_1')
        self.assertEqual(results[0].get('status'), 'PASS')
        self.assertIs(results[0].get('expected'), True)
        self.assertEqual(results[1].get('testId'),
                         'test/harness/e2e/errors.test.ts:block_1:run_2')
        self.assertEqual(results[1].get('status'), 'PASS')
        self.assertIs(results[1].get('expected'), True)
        self.assertEqual(results[2].get('testId'),
                         'test/harness/e2e/errors.test.ts:block_2:run_3')
        self.assertEqual(results[2].get('status'), 'FAIL')
        self.assertIs(results[2].get('expected', False), False)

    def test_e2e_repeat(self):
        abs_test_file = self._resolve_test_file("test/harness/e2e/e2e.test.ts")
        results, exit_code = self.run_test_with_rdb([
            os.path.join(self.gen_dir, "test/harness/run-mocha.js"), "--",
            abs_test_file, "--repeat=2"
        ])
        self.assertEqual(exit_code, 0)
        self.assertEqual(
            len(results), 2,
            f"Expected exactly 2 test results, got {len(results)}")

        # Initial test
        self.assertEqual(
            results[0].get('testId'),
            'test/harness/e2e/e2e.test.ts:test_harness_e2e_fixture:should_run_a_basic_e2e_test_successfully'
        )
        self.assertEqual(results[0].get('status'), 'PASS')
        self.assertIs(results[0].get('expected'), True)
        # Repeated run
        self.assertEqual(
            results[1].get('testId'),
            'test/harness/e2e/e2e.test.ts:test_harness_e2e_fixture:should_run_a_basic_e2e_test_successfully'
        )
        self.assertEqual(results[1].get('status'), 'PASS')
        self.assertIs(results[1].get('expected'), True)

    def test_e2e_expectations(self):
        with self._expectations_file(
                "crbug.com/123 [ mac linux win32 ] test/harness/e2e/errors.test.ts [ Failure Pass ]\n"
        ) as expectations_file:
            abs_test_file = self._resolve_test_file(
                "test/harness/e2e/errors.test.ts")
            results, exit_code = self.run_test_with_rdb([
                os.path.join(self.gen_dir, "test/harness/run-mocha.js"), "--",
                abs_test_file, f"--expectations-file={expectations_file}"
            ])
            self.assertEqual(exit_code, 0)
            self.assertEqual(len(results), 4)
            for r in results:
                if r.get('testId'
                         ) == 'test/harness/e2e/errors.test.ts:block_2:run_3':
                    self.assertEqual(r.get('status'), 'FAIL')
                    self.assertIs(r.get('expected'), True)
                else:
                    self.assertEqual(r.get('status'), 'PASS')
                    self.assertIs(r.get('expected'), True)

    def test_e2e_expectations_unexpected_pass(self):
        with self._expectations_file(
                "crbug.com/123 [ mac linux win32 ] test/harness/e2e/errors.test.ts [ Failure ]\n"
        ) as expectations_file:
            abs_test_file = self._resolve_test_file(
                "test/harness/e2e/errors.test.ts")
            results, exit_code = self.run_test_with_rdb([
                os.path.join(self.gen_dir, "test/harness/run-mocha.js"), "--",
                abs_test_file, f"--expectations-file={expectations_file}"
            ])
            self.assertEqual(exit_code, 1)
            self.assertEqual(len(results), 4)
            for r in results:
                if r.get('testId'
                         ) == 'test/harness/e2e/errors.test.ts:block_2:run_3':
                    self.assertEqual(r.get('status'), 'FAIL')
                    self.assertIs(r.get('expected'), True)
                else:
                    self.assertEqual(r.get('status'), 'PASS')
                    self.assertIs(r.get('expected', False), False)

    def test_e2e_expectations_exact_id(self):
        with self._expectations_file(
                "crbug.com/123 [ mac linux win32 ] test/harness/e2e/errors.test.ts:block_1:run_1 [ Failure ]\n"
        ) as expectations_file:
            abs_test_file = self._resolve_test_file(
                "test/harness/e2e/errors.test.ts")
            results, exit_code = self.run_test_with_rdb([
                os.path.join(self.gen_dir, "test/harness/run-mocha.js"), "--",
                abs_test_file, f"--expectations-file={expectations_file}"
            ])
            self.assertEqual(exit_code, 1)
            self.assertEqual(len(results), 4)
            for r in results:
                if r.get('testId'
                         ) == 'test/harness/e2e/errors.test.ts:block_1:run_1':
                    self.assertEqual(r.get('status'), 'PASS')
                    self.assertIs(r.get('expected', False), False)
                elif r.get(
                        'testId'
                ) == 'test/harness/e2e/errors.test.ts:block_2:run_3':
                    self.assertEqual(r.get('status'), 'FAIL')
                    self.assertIs(r.get('expected', False), False)
                else:
                    self.assertEqual(r.get('status'), 'PASS')
                    self.assertIs(r.get('expected'), True)

    def test_e2e_expectations_skip_file(self):
        with self._expectations_file(
                "crbug.com/123 [ mac linux win32 ] test/harness/e2e/errors.test.ts [ Skip ]\n"
        ) as expectations_file:
            abs_test_file = self._resolve_test_file(
                "test/harness/e2e/errors.test.ts")
            results, exit_code = self.run_test_with_rdb([
                os.path.join(self.gen_dir, "test/harness/run-mocha.js"), "--",
                abs_test_file, f"--expectations-file={expectations_file}"
            ])
            self.assertEqual(exit_code, 0)
            self.assertEqual(len(results), 4)
            for r in results:
                self.assertEqual(r.get('status'), 'SKIP')
                self.assertIs(r.get('expected'), True)

    def test_e2e_expectations_skip_exact_id(self):
        with self._expectations_file(
                "crbug.com/123 [ mac linux win32 ] test/harness/e2e/errors.test.ts:block_1:run_1 [ Skip ]\n"
        ) as expectations_file:
            abs_test_file = self._resolve_test_file(
                "test/harness/e2e/errors.test.ts")
            results, exit_code = self.run_test_with_rdb([
                os.path.join(self.gen_dir, "test/harness/run-mocha.js"), "--",
                abs_test_file, f"--expectations-file={expectations_file}"
            ])
            self.assertEqual(exit_code, 1)
            self.assertEqual(len(results), 4)
            for r in results:
                if r.get('testId'
                         ) == 'test/harness/e2e/errors.test.ts:block_1:run_1':
                    self.assertEqual(r.get('status'), 'SKIP')
                    self.assertIs(r.get('expected'), True)
                elif r.get(
                        'testId'
                ) == 'test/harness/e2e/errors.test.ts:block_2:run_3':
                    self.assertEqual(r.get('status'), 'FAIL')
                    self.assertIs(r.get('expected', False), False)
                else:
                    self.assertEqual(r.get('status'), 'PASS')
                    self.assertIs(r.get('expected'), True)

    def test_unit_screenshot_retry(self):
        import sys
        if sys.platform != 'linux':
            return
        abs_test_file = self._resolve_test_file(
            "test/harness/unit/screenshot_retry.test.ts")
        results, exit_code = self.run_test_with_rdb([
            "node_modules/karma/bin/karma", "start",
            os.path.join(self.gen_dir, "test/unit/karma.conf.js"), "--",
            abs_test_file, "--retries=2"
        ])
        self.assertEqual(exit_code, 1)
        self.assertEqual(
            len(results), 2,
            f"Expected exactly 2 test results, got {len(results)}")

        results.sort(key=lambda r: r.get('testId'))

        self.assertEqual(
            results[0].get('testId'),
            'test/harness/unit/screenshot_retry.test.ts:screenshot_test_with_retries:should_fail_with_another_screenshot_error'
        )
        self.assertEqual(results[0].get('status'), 'FAIL')
        self.assertIs(results[0].get('expected', False), False)
        self.assertEqual(
            results[1].get('testId'),
            'test/harness/unit/screenshot_retry.test.ts:screenshot_test_with_retries:should_fail_with_screenshot_error'
        )
        self.assertEqual(results[1].get('status'), 'FAIL')
        self.assertIs(results[1].get('expected', False), False)

    def test_unit_screenshot_diff(self):
        import sys
        if sys.platform != 'linux':
            return
        abs_test_file = self._resolve_test_file(
            "test/harness/unit/screenshot_diff.test.ts")
        results, exit_code = self.run_test_with_rdb([
            "node_modules/karma/bin/karma", "start",
            os.path.join(self.gen_dir, "test/unit/karma.conf.js"), "--",
            abs_test_file
        ])
        self.assertEqual(exit_code, 1)
        self.assertEqual(
            len(results), 1,
            f"Expected exactly 1 test results, got {len(results)}")

        self.assertEqual(
            results[0].get('testId'),
            'test/harness/unit/screenshot_diff.test.ts:screenshot_test_with_diff:should_fail_with_screenshot_diff'
        )
        self.assertEqual(results[0].get('status'), 'FAIL')
        self.assertIs(results[0].get('expected', False), False)

        # Verify artifacts
        list_artifacts_cmd = [
            "rdb", "rpc", "luci.resultdb.v1.ResultDB", "ListArtifacts"
        ]
        query_process = subprocess.run(list_artifacts_cmd,
                                       input=json.dumps(
                                           {"parent": results[0].get('name')}),
                                       capture_output=True,
                                       text=True)
        self.assertEqual(query_process.returncode, 0,
                         f"rdb rpc failed: {query_process.stderr}")

        # We need to extract JSON past the Terms of Service warning if present
        stdout = query_process.stdout.strip()
        if stdout.startswith('Use of LUCI'):
            stdout = stdout.split('\n', 2)[-1]

        artifacts_resp = json.loads(stdout)
        artifacts = [
            a['artifactId'] for a in artifacts_resp.get('artifacts', [])
        ]
        self.assertIn('actual_image', artifacts)
        self.assertIn('expected_image', artifacts)
        self.assertIn('image_diff', artifacts)

    def test_unit_screenshot_diff_local(self):
        import sys
        if sys.platform != 'linux':
            return
        abs_test_file = self._resolve_test_file(
            "test/harness/unit/screenshot_diff.test.ts")
        cmd = [
            "node_modules/karma/bin/karma", "start",
            os.path.join(self.gen_dir, "test/unit/karma.conf.js"), "--",
            abs_test_file
        ]
        process = subprocess.run(cmd, capture_output=True, text=True)
        self.assertEqual(process.returncode, 1)

        errors_js_path = os.path.join(self.gen_dir,
                                      "test/.generated/errors.js")
        self.assertTrue(os.path.exists(errors_js_path),
                        "errors.js should exist")
        with open(errors_js_path, "r", encoding="utf-8") as f:
            content = f.read()
        self.assertIn("window.SCREENSHOT_ERRORS =", content)
        self.assertNotIn('"filePath":""', content,
                         "Screenshot error file paths should not be empty")

    def test_unit_repeat(self):
        abs_test_file = self._resolve_test_file(
            "test/harness/unit/unit.test.ts")
        results, exit_code = self.run_test_with_rdb([
            "node_modules/karma/bin/karma", "start",
            os.path.join(self.gen_dir, "test/unit/karma.conf.js"), "--",
            abs_test_file, "--repeat=2"
        ])
        self.assertEqual(exit_code, 0)
        self.assertEqual(
            len(results), 2,
            f"Expected exactly 2 test results, got {len(results)}")

        self.assertEqual(
            results[0].get('testId'),
            'test/harness/unit/unit.test.ts:unit:should_run_a_basic_unit_test_successfully'
        )
        self.assertEqual(results[0].get('status'), 'PASS')
        self.assertIs(results[0].get('expected'), True)
        self.assertEqual(
            results[1].get('testId'),
            'test/harness/unit/unit.test.ts:unit:should_run_a_basic_unit_test_successfully'
        )
        self.assertEqual(results[1].get('status'), 'PASS')
        self.assertIs(results[1].get('expected'), True)

    def test_unit_snapshot_repeat(self):
        abs_test_file = self._resolve_test_file(
            "test/harness/unit/snapshot.test.ts")
        results, exit_code = self.run_test_with_rdb([
            "node_modules/karma/bin/karma", "start",
            os.path.join(self.gen_dir, "test/unit/karma.conf.js"), "--",
            abs_test_file, "--repeat=2"
        ])
        self.assertEqual(exit_code, 0)
        self.assertEqual(
            len(results), 2,
            f"Expected exactly 2 test results, got {len(results)}")

        self.assertEqual(
            results[0].get('testId'),
            'test/harness/unit/snapshot.test.ts:snapshot_test_harness:supports_snapshot_assertion_in_test_harness'
        )
        self.assertEqual(results[0].get('status'), 'PASS')
        self.assertIs(results[0].get('expected'), True)
        self.assertEqual(
            results[1].get('testId'),
            'test/harness/unit/snapshot.test.ts:snapshot_test_harness:supports_snapshot_assertion_in_test_harness'
        )
        self.assertEqual(results[1].get('status'), 'PASS')
        self.assertIs(results[1].get('expected'), True)

    def test_get_test_id(self):
        cmd = [
            "vpython3", "third_party/node/node.py", "--output",
            "scripts/get_test_id.ts", "test/harness/unit/get_test_id.test.ts",
            "11", "10"
        ]
        process = subprocess.run(cmd, capture_output=True, text=True)
        self.assertEqual(process.returncode, 0,
                         f"get_test_id failed: {process.stderr}")
        expected_id = "test/harness/unit/get_test_id.test.ts:gettestid_fixture:nested_suite:target_test_case"
        self.assertEqual(process.stdout.strip(), expected_id)

    def test_unit_failure_summary(self):
        abs_test_file = self._resolve_test_file(
            "test/harness/unit/errors.test.ts")
        stdout, stderr, exit_code = self.run_test_with_output([
            "node_modules/karma/bin/karma", "start",
            os.path.join(self.gen_dir, "test/unit/karma.conf.js"), "--",
            abs_test_file
        ])
        self.assertEqual(exit_code, 1)
        self.assertIn("Failed tests (1):", stdout)
        self.assertIn("test/harness/unit/errors.test.ts:block_2:run_3", stdout)
        self.assertIn("To rerun:", stdout)
        self.assertIn(
            "scripts/tools/dt.py test "
            "test/harness/unit/errors.test.ts:block_2:run_3", stdout)

    def test_unit_flaky_repeat_failure_summary(self):
        abs_test_file = self._resolve_test_file(
            "test/harness/unit/flaky_repeat.test.ts")
        expected_test_id = (
            "test/harness/unit/flaky_repeat.test.ts:"
            "flaky_repeat_harness:fails_on_first_run_and_passes_on_second")
        karma_conf = os.path.join(self.gen_dir, "test/unit/karma.conf.js")
        node_runner = os.path.join(self.gen_dir, "test/unit/run-mocha.js")

        with self.subTest(runner="karma", flag="--repeat=2"):
            stdout, _, exit_code = self.run_test_with_output([
                "node_modules/karma/bin/karma", "start", karma_conf, "--",
                abs_test_file, "--repeat=2"
            ])
            self.assertEqual(exit_code, 1)
            self.assertIn("Failed tests (1):", stdout)
            self.assertIn(expected_test_id, stdout)

        with self.subTest(runner="karma", flag="--retries=1"):
            stdout, _, exit_code = self.run_test_with_output([
                "node_modules/karma/bin/karma", "start", karma_conf, "--",
                abs_test_file, "--retries=1"
            ])
            self.assertEqual(exit_code, 0)
            self.assertNotIn("Failed tests", stdout)

        with self.subTest(runner="node", flag="--repeat=2"):
            stdout, _, exit_code = self.run_test_with_output(
                [node_runner, abs_test_file, "--repeat=2"])
            self.assertEqual(exit_code, 1)
            self.assertIn("Failed tests (1):", stdout)
            self.assertIn(expected_test_id, stdout)

        with self.subTest(runner="node", flag="--retries=1"):
            stdout, _, exit_code = self.run_test_with_output(
                [node_runner, abs_test_file, "--retries=1"])
            self.assertEqual(exit_code, 0)
            self.assertNotIn("Failed tests", stdout)

    def test_suppressed_error_formatting(self):
        rel_test_file = "test/harness/unit/suppressed_error.test.ts"
        abs_test_file = self._resolve_test_file(rel_test_file)
        karma_conf = os.path.join(self.gen_dir, "test/unit/karma.conf.js")
        node_runner = os.path.join(self.gen_dir, "test/unit/run-mocha.js")

        with self.subTest(runner="karma", mode="rdb"):
            results, exit_code = self.run_unit_test(
                rel_test_file, tr_fields="testId,status,expected,summaryHtml")
            self.assertEqual(exit_code, 1)
            self.assertEqual(len(results), 1)
            summary = results[0].get('summaryHtml', '')
            self.assertIn('[Suppressed error]:', summary)
            self.assertIn('original assertion failure', summary)
            self.assertIn('[Disposal error]:', summary)
            self.assertIn('disposal cleanup failure', summary)

        with self.subTest(runner="karma", mode="stdout"):
            stdout, _, exit_code = self.run_test_with_output([
                "node_modules/karma/bin/karma", "start", karma_conf, "--",
                abs_test_file
            ])
            self.assertEqual(exit_code, 1)
            self.assertIn('[Suppressed error]:', stdout)
            self.assertIn('original assertion failure', stdout)
            self.assertIn('[Disposal error]:', stdout)
            self.assertIn('disposal cleanup failure', stdout)

        with self.subTest(runner="node", mode="rdb"):
            results, exit_code = self.run_node_unit_test(
                rel_test_file, tr_fields="testId,status,expected,summaryHtml")
            self.assertEqual(exit_code, 1)
            self.assertEqual(len(results), 1)
            summary = results[0].get('summaryHtml', '')
            self.assertIn('[Suppressed error]:', summary)
            self.assertIn('original assertion failure', summary)
            self.assertIn('[Disposal error]:', summary)
            self.assertIn('disposal cleanup failure', summary)
            self.assertIn('- expected', summary)
            self.assertIn('+ actual', summary)

        with self.subTest(runner="node", mode="stdout"):
            stdout, _, exit_code = self.run_test_with_output(
                [node_runner, abs_test_file])
            self.assertEqual(exit_code, 1)
            self.assertIn('[Suppressed error]:', stdout)
            self.assertIn('original assertion failure', stdout)
            self.assertIn('[Disposal error]:', stdout)
            self.assertIn('disposal cleanup failure', stdout)

    def test_e2e_failure_summary(self):
        abs_test_file = self._resolve_test_file(
            "test/harness/e2e/errors.test.ts")
        stdout, stderr, exit_code = self.run_test_with_output([
            os.path.join(self.gen_dir, "test/harness/run-mocha.js"),
            abs_test_file
        ])
        self.assertEqual(exit_code, 1)
        self.assertIn("Failed tests (1):", stdout)
        self.assertIn("test/harness/e2e/errors.test.ts:block_2:run_3", stdout)
        self.assertIn("To rerun:", stdout)
        self.assertIn(
            "scripts/tools/dt.py test "
            "test/harness/e2e/errors.test.ts:block_2:run_3", stdout)

    def test_ai_evals_auth_helper(self):
        abs_test_file = self._resolve_test_file(
            "test/harness/e2e/auth-helper.test.ts")
        stdout, stderr, exit_code = self.run_test_with_output([
            os.path.join(self.gen_dir, "test/harness/run-mocha.js"),
            abs_test_file
        ])
        self.assertEqual(exit_code, 0)
        self.assertIn("passing", stdout)

    def test_unit_shuffle_and_repeat(self):
        abs_test_file = self._resolve_test_file(
            "test/harness/unit/shuffle_order.test.ts")
        agent_env_vars = (
            'GEMINI_CLI',
            'CLAUDECODE',
            'CODEX_SANDBOX',
            'CURSOR_AGENT',
            'AI_AGENT',
            'ANTIGRAVITY_AGENT',
        )
        clean_env = {
            k: v
            for k, v in os.environ.items() if k not in agent_env_vars
        }
        runners = [
            ("karma", [
                "node_modules/karma/bin/karma", "start",
                os.path.join(self.gen_dir,
                             "test/unit/karma.conf.js"), "--", abs_test_file,
                "--verbose", "--repeat=3", "--shuffle", "--shuffle-seed=42"
            ]),
            ("node", [
                os.path.join(self.gen_dir, "test/unit/run-mocha.js"),
                abs_test_file, "--repeat=3", "--shuffle", "--shuffle-seed=42"
            ]),
        ]
        base_ids = [
            "test/harness/unit/shuffle_order.test.ts:shuffle_order:test_alpha",
            "test/harness/unit/shuffle_order.test.ts:shuffle_order:test_beta",
            "test/harness/unit/shuffle_order.test.ts:shuffle_order:test_gamma",
            "test/harness/unit/shuffle_order.test.ts:shuffle_order:test_delta",
        ]
        back_to_back = [tid for tid in base_ids for _ in range(3)]
        round_robin = base_ids * 3
        pattern = re.compile(
            r'^\[PASS\] (test/harness/unit/shuffle_order\.test\.ts:\S+)',
            re.MULTILINE)
        expected_seed_msg = (
            "Shuffling tests with seed 42 (re-run with --shuffle-seed=42)")

        for runner_name, cmd in runners:
            with self.subTest(runner=runner_name):
                stdout1, stderr1, code1 = self.run_test_with_output(
                    cmd, env=clean_env)
                stdout2, stderr2, code2 = self.run_test_with_output(
                    cmd, env=clean_env)
                self.assertEqual(
                    code1, 0,
                    f"{runner_name} run 1 failed:\n{stdout1}\n{stderr1}")
                self.assertEqual(
                    code2, 0,
                    f"{runner_name} run 2 failed:\n{stdout2}\n{stderr2}")
                self.assertIn(expected_seed_msg, stderr1)
                self.assertIn(expected_seed_msg, stderr2)
                order1 = pattern.findall(stdout1)
                order2 = pattern.findall(stdout2)
                self.assertEqual(
                    len(order1), 12,
                    f"{runner_name} expected 12 results, got {order1}")
                self.assertEqual(order1, order2)
                self.assertEqual(Counter(order1), {tid: 3 for tid in base_ids})
                self.assertNotEqual(order1, back_to_back)
                self.assertNotEqual(order1, round_robin)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='DevTools Test Harness')
    parser.add_argument('-t',
                        '--target',
                        default='Default',
                        help='Target build directory (default: Default)')
    parser.add_argument('--debug',
                        action='store_true',
                        help='Enable debug mode')
    args, unittest_args = parser.parse_known_args()

    DevToolsTestHarness.target_name = args.target
    DevToolsTestHarness.build_dir = os.path.join('out', args.target)
    standalone_karma = os.path.join(DevToolsTestHarness.build_dir, 'gen',
                                    'test', 'unit', 'karma.conf.js')
    if os.path.isfile(standalone_karma):
        DevToolsTestHarness.gen_dir = os.path.join(
            DevToolsTestHarness.build_dir, 'gen')
    else:
        chromium_build_dir = os.path.normpath(
            os.path.join('..', '..', '..', 'out', args.target))
        if os.path.isdir(chromium_build_dir):
            DevToolsTestHarness.build_dir = chromium_build_dir
            DevToolsTestHarness.gen_dir = os.path.join(chromium_build_dir,
                                                       'gen', 'third_party',
                                                       'devtools-frontend',
                                                       'src')
        else:
            DevToolsTestHarness.gen_dir = os.path.join(
                DevToolsTestHarness.build_dir, 'gen')
    DevToolsTestHarness.debug_mode = args.debug

    unittest.main(argv=[sys.argv[0]] + unittest_args)
