# Copyright 2026 The Chromium Authors
# Use of this source code is governed by a BSD-style license that can be
# found in the LICENSE file.

import os
import sys
import tempfile
import unittest
from unittest import mock

import PRESUBMIT


class MockAffectedFile:

    def __init__(self, path, action='M', old_contents=None, new_contents=None):
        self._path = path
        self._action = action
        self._old_contents = old_contents or []
        self._new_contents = new_contents or []

    def AbsoluteLocalPath(self):
        return self._path

    def LocalPath(self):
        return self._path

    def Action(self):
        return self._action

    def OldContents(self):
        return self._old_contents

    def NewContents(self):
        return self._new_contents


class MockChange:

    def __init__(self, description='', footers=None):
        self._description = description
        self._footers = footers or {}

    def FullDescriptionText(self):
        return self._description

    def GitFootersFromDescription(self):
        return self._footers


class MockInputApi:

    def __init__(self,
                 description='',
                 affected_files=None,
                 root='/repo',
                 is_committing=True,
                 footers=None):
        self.change = MockChange(description, footers=footers)
        self._affected_files = affected_files or []
        self._root = root
        self.is_committing = is_committing
        self.os_path = os.path

    def AffectedFiles(self):
        return self._affected_files

    def PresubmitLocalPath(self):
        return self._root


class MockOutputApi:

    class PresubmitResult:

        def __init__(self, message, items=None, long_text=''):
            self.message = message
            self.items = items or []
            self.long_text = long_text

        def __repr__(self):
            return f'{self.__class__.__name__}({self.message!r})'

    class PresubmitError(PresubmitResult):
        pass

    class PresubmitPromptWarning(PresubmitResult):
        pass


class PiperTagsPresubmitTest(unittest.TestCase):

    def testValidCleanDescription(self):
        description = (
            '[devtools] Add cool feature\n\n'
            'This is a clean commit description.\n\n'
            'Bug: 123456\n'
            'Change-Id: I1234567890abcdef1234567890abcdef12345678\n')
        input_api = MockInputApi(description)
        output_api = MockOutputApi()

        errors = PRESUBMIT.CheckNoPiperTagsInDescription(input_api, output_api)
        self.assertEqual(errors, [])

    def testValidWithFixedAndNone(self):
        description = ('[devtools] Fix issue\n\n'
                       'Fixed: 123456, 7890\n')
        input_api = MockInputApi(description)
        output_api = MockOutputApi()

        errors = PRESUBMIT.CheckNoPiperTagsInDescription(input_api, output_api)
        self.assertEqual(errors, [])

        description_none = ('[devtools] Minor cleanup\n\n'
                            'Bug: None\n')
        input_api_none = MockInputApi(description_none)
        errors_none = PRESUBMIT.CheckNoPiperTagsInDescription(
            input_api_none, output_api)
        self.assertEqual(errors_none, [])

    def testValidMidLineTags(self):
        description = (
            '[devtools] Update docs\n\n'
            'We previously fixed a bug where TAG=agy was incorrectly emitted.\n'
            'Also noted that BUG=123 is discussed in comments.\n\n'
            'Bug: 123456\n')
        input_api = MockInputApi(description)
        output_api = MockOutputApi()

        errors = PRESUBMIT.CheckNoPiperTagsInDescription(input_api, output_api)
        self.assertEqual(errors, [])

    def testValidExcludedKeys(self):
        description = (
            '[devtools] Roll deps\n\n'
            'Roll third_party/something\n\n'
            'R=chrome-devtools-waterfall-gardener-emea-oncall@google.com\n'
            'TBR=someone@chromium.org\n'
            'CC=someone@chromium.org\n'
            'Bug: None\n')
        input_api = MockInputApi(description)
        output_api = MockOutputApi()

        errors = PRESUBMIT.CheckNoPiperTagsInDescription(input_api, output_api)
        self.assertEqual(errors, [])

    def testRejectsPiperTags(self):
        rejected_keys = [
            'TAG=agy',
            'CONV=c29008c7-cac9-4486-adb8-a74b42bd015e',
            'BUG=123456',
            'FIXED=123456',
            'MARKDOWN=true',
            'ORIGINAL_AUTHOR=author@example.com',
            'WANT_LGTM=1',
            'AUTOSUBMIT_BEHAVIOR=1',
            'R_FUTURE=someone@example.com',
        ]
        output_api = MockOutputApi()

        for tag in rejected_keys:
            with self.subTest(tag=tag):
                description = f'[devtools] Change\n\nExplanation.\n\n{tag}\nBug: 123\n'
                input_api = MockInputApi(description)
                errors = PRESUBMIT.CheckNoPiperTagsInDescription(
                    input_api, output_api)
                self.assertEqual(len(errors), 1,
                                 f'Expected {tag} to be rejected')
                self.assertIsInstance(errors[0], output_api.PresubmitError)
                self.assertIn(tag, errors[0].message)
                self.assertIn('Bug:', errors[0].message)
                self.assertIn('Fixed:', errors[0].message)
                self.assertIn('cl.upload-conversation-id', errors[0].message)

    def testRejectsMultipleOffendingLines(self):
        description = ('[devtools] Change\n\n'
                       'Explanation.\n\n'
                       'TAG=agy\n'
                       'CONV=c29008c7-cac9-4486-adb8-a74b42bd015e\n'
                       'BUG=12345\n'
                       'Bug: 12345\n')
        input_api = MockInputApi(description)
        output_api = MockOutputApi()

        errors = PRESUBMIT.CheckNoPiperTagsInDescription(input_api, output_api)
        self.assertEqual(len(errors), 1)
        self.assertIn('TAG=agy', errors[0].message)
        self.assertIn('CONV=c29008c7-cac9-4486-adb8-a74b42bd015e',
                      errors[0].message)
        self.assertIn('BUG=12345', errors[0].message)


class OrphanTestManifestPresubmitTest(unittest.TestCase):

    def testSkipsWhenNoRelevantFilesChanged(self):
        input_api = MockInputApi(affected_files=[
            MockAffectedFile(
                os.path.join('/repo', 'front_end', 'panels', 'a', 'A.ts')),
        ])
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript') as check_mock:
            errors = PRESUBMIT.CheckOrphanTestManifest(input_api, output_api)

        self.assertEqual(errors, [])
        check_mock.assert_not_called()

    def testSkipsDeletedFiles(self):
        input_api = MockInputApi(affected_files=[
            MockAffectedFile(
                os.path.join('/repo', 'front_end', 'panels', 'a', 'A.test.ts'),
                'D'),
            MockAffectedFile(
                os.path.join('/repo', 'front_end', 'panels', 'a',
                             'A.test.api.ts'), 'D'),
            MockAffectedFile(
                os.path.join('/repo', 'front_end', 'panels', 'a', 'BUILD.gn'),
                'D'),
            MockAffectedFile(
                os.path.join('/repo', 'scripts', 'verify_cl', 'cli.ts'), 'D'),
        ])
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript') as check_mock:
            errors = PRESUBMIT.CheckOrphanTestManifest(input_api, output_api)

        self.assertEqual(errors, [])
        check_mock.assert_not_called()

    def testSkipsWhenSkipFooterIsPresent(self):
        input_api = MockInputApi(
            affected_files=[
                MockAffectedFile(
                    os.path.join('/repo', 'front_end', 'panels', 'a',
                                 'A.test.ts'), 'A'),
            ],
            footers={'Skip-Orphan-Test-Manifest-Check': ['temporary bypass']},
        )
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript') as check_mock:
            errors = PRESUBMIT.CheckOrphanTestManifest(input_api, output_api)

        self.assertEqual(errors, [])
        check_mock.assert_not_called()

    def testRunsVerifyClOnTestOrBuildGnEdits(self):
        input_api = MockInputApi(affected_files=[
            MockAffectedFile(
                os.path.join('/repo', 'front_end', 'panels', 'a', 'A.test.ts'),
                'A'),
        ])
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript',
                               return_value=[]) as check_mock:
            errors = PRESUBMIT.CheckOrphanTestManifest(input_api, output_api)

        self.assertEqual(errors, [])
        expected_script_path = os.path.join('/repo', 'scripts', 'verify_cl',
                                            'cli.ts')
        check_mock.assert_called_once_with(
            input_api,
            output_api,
            expected_script_path,
            script_arguments=['--root', '/repo'],
            message='Orphan test manifest check',
        )

    def testRunsVerifyClOnApiTestEdits(self):
        input_api = MockInputApi(affected_files=[
            MockAffectedFile(
                os.path.join('/repo', 'front_end', 'models', 'a',
                             'A.test.api.ts'), 'A'),
        ])
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript',
                               return_value=[]) as check_mock:
            errors = PRESUBMIT.CheckOrphanTestManifest(input_api, output_api)

        self.assertEqual(errors, [])
        check_mock.assert_called_once()

    def testRunsVerifyClOnVerifyClEdits(self):
        input_api = MockInputApi(affected_files=[
            MockAffectedFile(
                os.path.join('/repo', 'scripts', 'verify_cl', 'gn_reader.ts'),
                'M'),
        ])
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript',
                               return_value=[]) as check_mock:
            errors = PRESUBMIT.CheckOrphanTestManifest(input_api, output_api)

        self.assertEqual(errors, [])
        check_mock.assert_called_once()

    def testRunsVerifyClOnGnDepsVerifierEdits(self):
        input_api = MockInputApi(affected_files=[
            MockAffectedFile(
                os.path.join('/repo', 'scripts', 'gn_deps_verifier', 'utils',
                             'gn_label.ts'), 'M'),
        ])
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript',
                               return_value=[]) as check_mock:
            errors = PRESUBMIT.CheckOrphanTestManifest(input_api, output_api)

        self.assertEqual(errors, [])
        check_mock.assert_called_once()

    def testRunsVerifyClOnBuildGniEdits(self):
        input_api = MockInputApi(affected_files=[
            MockAffectedFile(
                os.path.join('/repo', 'scripts', 'build', 'ninja',
                             'script_test.gni'), 'M'),
        ])
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript',
                               return_value=[]) as check_mock:
            errors = PRESUBMIT.CheckOrphanTestManifest(input_api, output_api)

        self.assertEqual(errors, [])
        check_mock.assert_called_once()

    def testReturnsPresubmitErrorOnFailure(self):
        input_api = MockInputApi(affected_files=[
            MockAffectedFile(
                os.path.join('/repo', 'front_end', 'panels', 'a', 'BUILD.gn'),
                'M'),
        ])
        output_api = MockOutputApi()
        expected = [output_api.PresubmitError('Orphan test manifest check')]

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript',
                               return_value=expected) as check_mock:
            errors = PRESUBMIT.CheckOrphanTestManifest(input_api, output_api)

        check_mock.assert_called_once()
        self.assertEqual(errors, expected)


class BuildGNPresubmitTest(unittest.TestCase):

    def _file(self, *parts, action='A', root='/repo'):
        return MockAffectedFile(os.path.join(root, *parts), action=action)

    def _assert_runs_check(self,
                           affected_files,
                           expected_args,
                           root='/repo',
                           footers=None):
        input_api = MockInputApi(root=root,
                                 affected_files=affected_files,
                                 footers=footers)
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript',
                               return_value=[]) as check_mock:
            errors = PRESUBMIT.CheckBuildGN(input_api, output_api)

        self.assertEqual(errors, [])
        if expected_args is None:
            check_mock.assert_not_called()
        else:
            expected_script = os.path.join(root, 'scripts', 'gn_deps_verifier',
                                           'cli.ts')
            check_mock.assert_called_once_with(
                input_api,
                output_api,
                expected_script,
                script_arguments=expected_args,
                message='BUILD.gn dependency check',
            )

    def testRunsTargetedDryRunOnAffectedDomainsAndThirdPartyBuildGn(self):
        affected = [
            self._file('front_end', 'panels', 'a', 'A.ts'),
            self._file('inspector_overlay', 'A.test.ts'),
            self._file('test', 'e2e', 'a', 'A.test.ts'),
            self._file('front_end', 'third_party', 'i18n', 'BUILD.gn'),
            self._file('front_end', 'third_party', 'i18n', 'i18n.test.ts'),
        ]
        self._assert_runs_check(
            affected,
            [
                '--dry-run',
                os.path.join('/repo', 'front_end', 'panels', 'a', 'A.ts'),
                os.path.join('/repo', 'inspector_overlay', 'A.test.ts'),
                os.path.join('/repo', 'test', 'e2e', 'a', 'A.test.ts'),
                os.path.join('/repo', 'front_end', 'third_party', 'i18n',
                             'BUILD.gn'),
                os.path.join('/repo', 'front_end', 'third_party', 'i18n',
                             'i18n.test.ts'),
            ],
        )

    def testRunsFullDryRunOnBuildGniEdits(self):
        self._assert_runs_check(
            [
                self._file(
                    'scripts', 'build', 'ninja', 'script_test.gni',
                    action='M'),
            ],
            ['--dry-run', '--all'],
        )

    def testRunsFullDryRunOnVerifierEdits(self):
        self._assert_runs_check(
            [
                self._file(
                    'scripts', 'gn_deps_verifier', 'validator.ts', action='M'),
            ],
            ['--dry-run', '--all'],
        )

    def testSkipsExcludedVendoredAndDeletedFiles(self):
        self._assert_runs_check(
            [
                self._file('test', 'e2e', 'resources', 'a.test.ts'),
                self._file('front_end', 'models', 'a', 'fixtures',
                           'a.test.ts'),
                self._file('front_end', 'third_party', 'lit', 'package',
                           'Internal.test.ts'),
                self._file('front_end', 'third_party', 'lit', 'package',
                           'BUILD.gn'),
                self._file('front_end', 'third_party', 'lit', 'lit.ts'),
                self._file('front_end', 'legacy_test_runner', 'a.test.ts'),
                self._file('test_other', 'a.test.ts'),
                self._file('front_end', 'a', 'A.test.ts', action='D'),
            ],
            expected_args=None,
        )

    def testDoesNotSkipCheckoutUnderFixturesParentDirectory(self):
        fixtures_root = '/tmp/fixtures/repo'
        affected_path = os.path.join(fixtures_root, 'front_end', 'panels', 'a',
                                     'A.ts')
        self._assert_runs_check(
            [MockAffectedFile(affected_path, action='A')],
            ['--dry-run', affected_path],
            root=fixtures_root,
        )

    def testPassesSkipOrphanCheckWhenFooterPresent(self):
        affected_path = os.path.join('/repo', 'front_end', 'panels', 'a',
                                     'A.test.ts')
        self._assert_runs_check(
            [MockAffectedFile(affected_path, action='A')],
            ['--dry-run', affected_path, '--skip-orphan-check'],
            footers={'Skip-Orphan-Test-Manifest-Check': ['temporary bypass']},
        )


class NodeModulesPresubmitTest(unittest.TestCase):

    ROOT_ONLY_DEPS_TEMPLATE = """deps = {{
  'node_modules': {{
    'dep_type': 'gcs',
    'bucket': 'chromium-nodejs',
    'condition': 'non_git_source',
    'objects': [{{
      'object_name': 'devtools-frontend/{root_hash}',
      'sha256sum': '{root_hash}',
      'size_bytes': 100,
      'generation': 1,
      'output_file': 'node_modules.tar.gz',
    }}],
  }},
}}"""

    DEPS_TEMPLATE = """deps = {{
  'node_modules': {{
    'dep_type': 'gcs',
    'bucket': 'chromium-nodejs',
    'condition': 'non_git_source',
    'objects': [{{
      'object_name': 'devtools-frontend/{root_hash}',
      'sha256sum': '{root_hash}',
      'size_bytes': 100,
      'generation': 1,
      'output_file': 'node_modules.tar.gz',
    }}],
  }},
  'for_agents/node_modules': {{
    'dep_type': 'gcs',
    'bucket': 'chromium-nodejs',
    'condition': 'build_with_chromium == False and non_git_source',
    'objects': [{{
      'object_name': 'devtools-frontend/for_agents/{agents_hash}',
      'sha256sum': '{agents_hash}',
      'size_bytes': 200,
      'generation': 2,
      'output_file': 'node_modules.tar.gz',
    }}],
  }},
}}"""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        repo_root = os.path.dirname(os.path.abspath(__file__))
        for rel in (('scripts', ), ('scripts', 'deps')):
            extra_dir = os.path.join(repo_root, *rel)
            if extra_dir not in sys.path:
                sys.path.append(extra_dir)

    def setUp(self):
        tmpdir = tempfile.TemporaryDirectory()
        self.addCleanup(tmpdir.cleanup)
        self.root = tmpdir.name
        os.makedirs(os.path.join(self.root, 'node_modules'))
        os.makedirs(os.path.join(self.root, 'for_agents', 'node_modules'))
        with open(os.path.join(self.root, 'for_agents', 'package.json'),
                  'w',
                  encoding='utf-8') as f:
            f.write('{}')
        self.write_deps(self.deps_lines())

    def write_deps(self, lines, root=None):
        with open(os.path.join(root or self.root, 'DEPS'),
                  'w',
                  encoding='utf-8') as f:
            f.write('\n'.join(lines) + '\n')

    def root_only_deps_lines(self, root_char='a'):
        return self.ROOT_ONLY_DEPS_TEMPLATE.format(root_hash=root_char *
                                                   64).splitlines()

    def deps_lines(self, root_char='a', agents_char='b'):
        return self.DEPS_TEMPLATE.format(root_hash=root_char * 64,
                                         agents_hash=agents_char *
                                         64).splitlines()

    def run_check(self, affected_files, root=None):
        input_api = MockInputApi(root=root or self.root,
                                 affected_files=affected_files)
        return PRESUBMIT.CheckNodeModules(input_api, MockOutputApi())

    def testSkipsForAgentsWhenNotInDeps(self):
        self.write_deps(self.root_only_deps_lines())
        os.rmdir(os.path.join(self.root, 'for_agents', 'node_modules'))
        self.assertEqual(self.run_check([]), [])
        # Modifying DEPS without adding for_agents/node_modules also passes.
        self.assertEqual(
            self.run_check([
                MockAffectedFile('DEPS',
                                 old_contents=self.root_only_deps_lines('a'),
                                 new_contents=self.root_only_deps_lines('a')),
            ]), [])

    def testReportsMissingForAgentsNodeModules(self):
        os.rmdir(os.path.join(self.root, 'for_agents', 'node_modules'))
        errors = self.run_check([])
        self.assertEqual(len(errors), 1)
        self.assertIn('for_agents/node_modules/ is missing', errors[0].message)

    def testSkipsMissingForAgentsNodeModulesInChromiumCheckout(self):
        chromium_root = tempfile.TemporaryDirectory()
        self.addCleanup(chromium_root.cleanup)
        os.makedirs(os.path.join(chromium_root.name, 'chrome'))
        with open(os.path.join(chromium_root.name, 'chrome', 'VERSION'),
                  'w',
                  encoding='utf-8') as f:
            f.write('MAJOR=1\n')
        devtools_root = os.path.join(chromium_root.name, 'third_party',
                                     'devtools-frontend', 'src')
        os.makedirs(os.path.join(devtools_root, 'node_modules'))
        os.makedirs(os.path.join(devtools_root, 'for_agents'))
        self.write_deps(self.deps_lines(), root=devtools_root)

        self.assertEqual(self.run_check([], root=devtools_root), [])

        old_pkg = ['{"devDependencies": {"zod": "4.0.0"}}']
        new_pkg = ['{"devDependencies": {"zod": "4.6.7"}}']
        errors = self.run_check([
            MockAffectedFile('for_agents/package.json',
                             old_contents=old_pkg,
                             new_contents=new_pkg),
        ],
                                root=devtools_root)
        self.assertEqual(len(errors), 1)
        self.assertIn('for_agents/node_modules archive in DEPS',
                      errors[0].message)

    def testAllowsMissingForAgentsNodeModulesWhenDepsEntryAdded(self):
        self.write_deps(self.root_only_deps_lines())
        os.rmdir(os.path.join(self.root, 'for_agents', 'node_modules'))
        errors = self.run_check([
            MockAffectedFile(
                'for_agents/package.json',
                old_contents=[],
                new_contents=['{"devDependencies": {"zod": "4.6.7"}}']),
            MockAffectedFile('for_agents/package-lock.json',
                             old_contents=[],
                             new_contents=['{}']),
            MockAffectedFile('DEPS',
                             old_contents=self.root_only_deps_lines('a'),
                             new_contents=self.deps_lines('a', 'b')),
        ])
        self.assertEqual(errors, [])

    def testForAgentsChangeRequiresForAgentsDepsUpdate(self):
        old_pkg = ['{"devDependencies": {"zod": "4.0.0"}}']
        new_pkg = ['{"devDependencies": {"zod": "4.6.7"}}']
        errors = self.run_check([
            MockAffectedFile('for_agents/package.json',
                             old_contents=old_pkg,
                             new_contents=new_pkg),
        ])
        self.assertEqual(len(errors), 1)
        self.assertIn('for_agents/package.json', errors[0].message)
        self.assertIn('for_agents/node_modules archive in DEPS',
                      errors[0].message)

    def testForAgentsChangePassesWithMatchingDepsUpdate(self):
        new_pkg = ['{"devDependencies": {"zod": "4.6.7"}}']
        errors = self.run_check([
            MockAffectedFile('for_agents/package.json',
                             old_contents=[],
                             new_contents=new_pkg),
            MockAffectedFile('for_agents/package-lock.json',
                             old_contents=[],
                             new_contents=['{}']),
            MockAffectedFile('scripts/deps/npm_exclude.txt',
                             old_contents=['a'],
                             new_contents=['b']),
            MockAffectedFile('DEPS',
                             old_contents=self.deps_lines('a', 'b'),
                             new_contents=self.deps_lines('a', 'c')),
        ])
        self.assertEqual(errors, [])

    def testMalformedForAgentsDepsEntryReportsError(self):
        malformed_deps = [
            *self.root_only_deps_lines('a')[:-1],
            "  'for_agents/node_modules': {",
            "    'dep_type': 'gcs',",
            "    'bucket': 'chromium-nodejs',",
            "    'objects': [{",
            "      'object_name': 'devtools-frontend/for_agents/not-a-sha',",
            "      'sha256sum': 'not-a-sha',",
            "    }],",
            "  },",
            "}",
        ]
        errors = self.run_check([
            MockAffectedFile('DEPS',
                             old_contents=self.deps_lines('a', 'b'),
                             new_contents=malformed_deps),
        ])
        self.assertTrue(
            any('for_agents/node_modules' in e.message for e in errors),
            errors)

    def testSharedExcludeChangeWithoutAnyDepsUpdateFails(self):
        errors = self.run_check([
            MockAffectedFile('scripts/deps/npm_exclude.txt',
                             old_contents=['a'],
                             new_contents=['b']),
        ])
        self.assertEqual(len(errors), 1)
        self.assertIn('scripts/deps/npm_exclude.txt', errors[0].message)


class ForAgentsFormatPresubmitTest(unittest.TestCase):

    def setUp(self):
        self.root = '/repo'
        self.for_agents_dir = os.path.join(self.root, 'for_agents')
        self.for_agents_node_modules = os.path.join(self.for_agents_dir,
                                                    'node_modules')
        patcher = mock.patch.object(PRESUBMIT,
                                    '_IsChromiumCheckout',
                                    return_value=False)
        self.is_chromium_mock = patcher.start()
        self.addCleanup(patcher.stop)

    def _file(self, *parts, action='M'):
        return MockAffectedFile(os.path.join(self.root, *parts), action=action)

    def testSkipsWhenNoForAgentsFilesChanged(self):
        input_api = MockInputApi(
            root=self.root,
            affected_files=[self._file('front_end', 'panels', 'a', 'A.ts')],
        )
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript') as check_mock:
            errors = PRESUBMIT.CheckForAgentsFormat(input_api, output_api)

        self.assertEqual(errors, [])
        check_mock.assert_not_called()

    def testSkipsWhenOnlyDeletedNonConfigFilesChanged(self):
        input_api = MockInputApi(
            root=self.root,
            affected_files=[
                self._file('for_agents', 'src', 'Old.ts', action='D'),
                self._file('for_agents', 'docs', 'old.md', action='D'),
            ],
        )
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript') as check_mock:
            errors = PRESUBMIT.CheckForAgentsFormat(input_api, output_api)

        self.assertEqual(errors, [])
        check_mock.assert_not_called()

    def testRunsPrettierOnAffectedFiles(self):
        ts_file = os.path.join(self.for_agents_dir, 'src', 'index.ts')
        md_file = os.path.join(self.for_agents_dir, 'docs', 'cli.md')
        input_api = MockInputApi(
            root=self.root,
            affected_files=[
                MockAffectedFile(ts_file, action='M'),
                MockAffectedFile(md_file, action='M'),
            ],
        )
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript',
                               return_value=[]) as check_mock:
            errors = PRESUBMIT.CheckForAgentsFormat(input_api, output_api)

        self.assertEqual(errors, [])
        check_mock.assert_called_once()
        self.assertEqual(
            check_mock.call_args.args[2],
            os.path.join(self.for_agents_node_modules, 'prettier', 'bin',
                         'prettier.cjs'),
        )
        self.assertEqual(
            check_mock.call_args.kwargs['script_arguments'],
            [
                '--check',
                '--log-level',
                'warn',
                '--ignore-unknown',
                ts_file,
                md_file,
            ],
        )
        self.assertEqual(check_mock.call_args.kwargs['cwd'],
                         self.for_agents_dir)

    def testRunsFullPrettierOnPrettierConfigChange(self):
        prettier_cfg = os.path.join(self.for_agents_dir, 'prettier.config.js')
        input_api = MockInputApi(
            root=self.root,
            affected_files=[MockAffectedFile(prettier_cfg, action='M')],
        )
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript',
                               return_value=[]) as check_mock:
            errors = PRESUBMIT.CheckForAgentsFormat(input_api, output_api)

        self.assertEqual(errors, [])
        check_mock.assert_called_once()
        self.assertEqual(
            check_mock.call_args.kwargs['script_arguments'],
            ['--check', '--log-level', 'warn', '--ignore-unknown', '.'],
        )

    def testFallsBackToFullCheckOver50Files(self):
        affected = [
            self._file('for_agents', 'src', f'file_{i}.ts') for i in range(51)
        ]
        input_api = MockInputApi(root=self.root, affected_files=affected)
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript',
                               return_value=[]) as check_mock:
            errors = PRESUBMIT.CheckForAgentsFormat(input_api, output_api)

        self.assertEqual(errors, [])
        check_mock.assert_called_once()
        self.assertEqual(
            check_mock.call_args.kwargs['script_arguments'],
            ['--check', '--log-level', 'warn', '--ignore-unknown', '.'],
        )

    def testReturnsPrettierErrorOnFailure(self):
        input_api = MockInputApi(
            root=self.root,
            affected_files=[self._file('for_agents', 'src', 'index.ts')],
        )
        output_api = MockOutputApi()
        prettier_err = output_api.PresubmitError('prettier failed')

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript',
                               return_value=[prettier_err]):
            errors = PRESUBMIT.CheckForAgentsFormat(input_api, output_api)

        self.assertEqual(errors, [prettier_err])

    def testSkipsWhenPrettierMissingInChromiumCheckout(self):
        self.is_chromium_mock.return_value = True
        input_api = MockInputApi(
            root=self.root,
            affected_files=[self._file('for_agents', 'src', 'index.ts')],
        )
        output_api = MockOutputApi()

        with mock.patch.object(PRESUBMIT,
                               '_CheckWithNodeScript') as check_mock:
            errors = PRESUBMIT.CheckForAgentsFormat(input_api, output_api)

        self.assertEqual(errors, [])
        check_mock.assert_not_called()


if __name__ == '__main__':
    unittest.main()
