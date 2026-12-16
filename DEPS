# Copyright 2019 The Chromium Authors
# Use of this source code is governed by a BSD-style license that can be
# found in the LICENSE file.

use_relative_paths = True
git_dependencies = 'SYNC'
gclient_gn_args_file = 'build/config/gclient_args.gni'
gclient_gn_args = [
]

vars = {
  'build_with_chromium': False,

  'build_url': 'https://chromium.googlesource.com/chromium/src/build.git',
  'build_revision': '669452594a00f2580fbc979c8f047c5c86a386f9',

  'buildtools_url': 'https://chromium.googlesource.com/chromium/src/buildtools.git',
  'buildtools_revision': '60e93db155d70aacfee288d6d32953fa721bd73f',

  'depot_tools_url': 'https://chromium.googlesource.com/chromium/tools/depot_tools.git',
  'depot_tools_revision': '6c365a2e3ff5e78c24a658d46fd88f355773c0e3',

  'inspector_protocol_url': 'https://chromium.googlesource.com/deps/inspector_protocol',
  'inspector_protocol_revision': '6fc5ab2adb44e3c093aafa77ad4cb42291ffe7ea',

  # Keeping track of the last time we rolled the browser protocol files.
  'chromium_browser_protocol_revision' : '31a9cd53ecb2bf9c61e55562f011d87acd78abf3',

  'clang_format_url': 'https://chromium.googlesource.com/external/github.com/llvm/llvm-project/clang/tools/clang-format.git',
  'clang_format_revision': '65b9a76faeba5f10c1f331ad729b3bae89defbbb',

  # GN CIPD package version.
  'gn_version': 'git_revision:3592282f644d1cad80a621d2789de2b6cf6ce16a',

  'cmake_version': 'version:2@3.21.3',

  'llvm_url': 'https://chromium.googlesource.com/external/github.com/llvm/llvm-project/',
  'llvm_revision': '3c51ea3619e488db19cd26840ed46d58cfc7062f',

  'lldb_eval_url': 'https://chromium.googlesource.com/external/github.com/google/lldb-eval.git',
  'lldb_eval_revision': 'e87123a7e639bf1d86f24c37079570fb7fa00b72',

  # ninja CIPD package version.
  # https://chrome-infra-packages.appspot.com/p/infra/3pp/tools/ninja
  'ninja_version': 'version:3@1.12.1.chromium.4',

  # Chrome version used for tests. It should be regularly updated to
  # match the Canary version listed here:
  # https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions.json
  # Note: This var is no longer referenced in the body of this DEPS file.
  # However it is used by the roll script (scripts/deps/roll_deps.py) to ease
  # version resolution. DO NOT REMOVE!
  'chrome': '161.0.8219.4',

  # 'magic' text to tell depot_tools that git submodules should be accepted but
  # but parity with DEPS file is expected.
  'SUBMODULE_MIGRATION': 'True',

  # condition to allowlist deps for non-git-source processing.
  'non_git_source': 'True',

  # CPython 3 CIPD package version for Siso hermetic toolchain.
  'cpython3_version': 'version:3@3.11.9.chromium.39',

  # siso CIPD package version
  'siso_version': 'git_revision:6d0fd8fbce946f044965a12fee63060cc927afe7',

  # Fetches the AI Evals testing data.
  'checkout_devtools_ai_evals': False,

  # Fetches for_agents/node_modules/ in a Chromium checkout as well. Standalone
  # checkouts always fetch it.
  'checkout_devtools_for_agents': False,
}

# Only these hosts are allowed for dependencies in this DEPS file.
# If you need to add a new host, contact chrome infrastructure team.
allowed_hosts = [
  'chromium.googlesource.com',
  'chrome-infra-packages.appspot.com',

  # TODO(b/337061377): Move into a separate allowed gcs bucket list.
  'chromium-nodejs',
  'webassembly',
]

deps = {
  'test/ai_evals/eval_data': {
    'packages': [
      {
        'package': 'experimental/finnur/chrome-devtools-evals',
        'version': 'latest',
      },
    ],
    'dep_type': 'cipd',
    'condition': 'checkout_devtools_ai_evals == True',
  },
  'third_party/clang-format/script': {
    'url': Var('clang_format_url') + '@' + Var('clang_format_revision'),
    'condition': 'build_with_chromium == False',
  },
  'third_party/cmake': {
    'packages': [{
      'package': 'infra/3pp/tools/cmake/${{platform}}',
      'version': Var('cmake_version')
    }],
    'dep_type':
      'cipd',
    'condition': 'checkout_cxx_debugging_extension_deps == True',
  },
  'extensions/cxx_debugging/third_party/llvm/src': {
    'url': Var('llvm_url') + '@' + Var('llvm_revision'),
    'condition': 'checkout_cxx_debugging_extension_deps == True',
  },
  'extensions/cxx_debugging/third_party/lldb-eval/src': {
    'url': Var('lldb_eval_url') + '@' + Var('lldb_eval_revision'),
    'condition': 'checkout_cxx_debugging_extension_deps == True',
  },

  'buildtools': {
    'url': Var('buildtools_url') + '@' + Var('buildtools_revision'),
    'condition': 'build_with_chromium == False',
  },

  'buildtools/linux64': {
    'packages': [
      {
        'package': 'gn/gn/linux-${{arch}}',
        'version': Var('gn_version'),
      }
    ],
    'dep_type': 'cipd',
    'condition': 'host_os == "linux" and build_with_chromium == False',
  },
  'buildtools/mac': {
    'packages': [
      {
        'package': 'gn/gn/mac-${{arch}}',
        'version': Var('gn_version'),
      }
    ],
    'dep_type': 'cipd',
    'condition': 'host_os == "mac" and build_with_chromium == False',
  },
  'buildtools/win': {
    'packages': [
      {
        'package': 'gn/gn/windows-amd64',
        'version': Var('gn_version'),
      }
    ],
    'dep_type': 'cipd',
    'condition': 'host_os == "win" and build_with_chromium == False',
  },
  'third_party/esbuild': {
    'packages': [
      {
        'package': 'infra/3pp/tools/esbuild/${{platform}}',
        'version': 'version:3@0.28.2.chromium.2',
      }
    ],
    'dep_type': 'cipd',
    'condition': 'non_git_source',
  },

  # Pre-built emscripten-releases toolchain. Provides wasm-as and llvm-readobj
  # for building the wasm test modules, and emscripten for the C/C++ debugging
  # extension. Only `non_git_source`: devtools-frontend is in Chromium's
  # recursedeps, so this one entry serves standalone and Chromium checkouts
  # alike. To roll, update the emscripten-releases revision in all object
  # names, together with their sha256sum, size_bytes and generation.
  # The extension also needs the `setup_emscripten` hook below.
  'third_party/emscripten-releases': {
    'dep_type': 'gcs',
    'bucket': 'webassembly',
    'condition': 'non_git_source',
    'objects': [
      {
        'object_name': 'emscripten-releases-builds/linux/ade9d780ff17c88d81aa13860361743e3c1e1396/wasm-binaries.tbz2',
        'sha256sum': 'e2c43068fb1985592db42183a13f85bbd9518b3747746e0003d70c7d770a0b2f',
        'size_bytes': 348308473,
        'generation': 1655696981812700,
        'output_file': 'wasm-binaries.tbz2',
        'condition': 'host_os == "linux" and host_cpu == "x64"',
      },
      {
        'object_name': 'emscripten-releases-builds/mac/ade9d780ff17c88d81aa13860361743e3c1e1396/wasm-binaries.tbz2',
        'sha256sum': '567e9548f3fa7c1aa717821af4aaa7849a0f7217cb55eb7f66a06c898808fd96',
        'size_bytes': 339345467,
        'generation': 1655699997031998,
        'output_file': 'wasm-binaries.tbz2',
        'condition': 'host_os == "mac" and host_cpu != "arm64"',
      },
      {
        'object_name': 'emscripten-releases-builds/mac/ade9d780ff17c88d81aa13860361743e3c1e1396/wasm-binaries-arm64.tbz2',
        'sha256sum': 'df8319aba8bc0d0c40ebec3c8f45e507c2a51a57df24826d4cab6f6cd75017ac',
        'size_bytes': 305105474,
        'generation': 1655703107254645,
        'output_file': 'wasm-binaries-arm64.tbz2',
        'condition': 'host_os == "mac" and host_cpu == "arm64"',
      },
      {
        'object_name': 'emscripten-releases-builds/win/ade9d780ff17c88d81aa13860361743e3c1e1396/wasm-binaries.zip',
        'sha256sum': '6bfec6bf6a01e483a57e91f7223340a425f6ff711cbd32a08ed78002810d7882',
        'size_bytes': 412761468,
        'generation': 1655697148069102,
        'output_file': 'wasm-binaries.zip',
        'condition': 'host_os == "win"',
      },
    ],
  },
  # Always download Linux x64 package regardless of host OS for RBE workers.
  'third_party/cpython3/linux-amd64': {
      'packages': [
        {
          'package': 'infra/3pp/tools/cpython3/linux-amd64',
          'version': Var('cpython3_version'),
        },
      ],
      'condition': 'build_with_chromium == False and non_git_source',
      'dep_type': 'cipd',
  },

  # Host platform package.
  'third_party/cpython3/host': {
      'packages': [
        {
          'package': 'infra/3pp/tools/cpython3/${{platform}}',
          'version': Var('cpython3_version'),
        },
      ],
      'condition': 'build_with_chromium == False and non_git_source',
      'dep_type': 'cipd',
  },

  'build': {
    'url': Var('build_url') + '@' + Var('build_revision'),
    'condition': 'build_with_chromium == False',
  },
  'third_party/siso/cipd': {
    'packages': [
      {
        'package': 'build/siso/${{platform}}',
        'version': Var('siso_version'),
      }
    ],
    'dep_type': 'cipd',
    'condition': 'not build_with_chromium and host_cpu != "s390" and host_os != "zos" and host_cpu != "ppc"',
  },
  'third_party/depot_tools': {
    'url': Var('depot_tools_url') + '@' + Var('depot_tools_revision'),
    'condition': 'build_with_chromium == False',
  },
  'third_party/inspector_protocol': {
    'url': Var('inspector_protocol_url') + '@' + Var('inspector_protocol_revision'),
    'condition': 'build_with_chromium == False',
  },
  'third_party/ninja': {
    'packages': [
      {
        'package': 'infra/3pp/tools/ninja/${{platform}}',
        'version': Var('ninja_version'),
      }
    ],
    'dep_type': 'cipd',
    'condition': 'build_with_chromium == False',
  },
  # Pull down Node binaries for WebUI toolchain.
  'third_party/node/linux': {
    'dep_type': 'gcs',
    'condition': 'host_os == "linux" and build_with_chromium == False and non_git_source',
    'bucket': 'chromium-nodejs',
    'objects': [
        {
            'object_name': '4ed1feeeaab164c5be794cc58f6ba87a50e8718a',
            'sha256sum': '17abfaa0adf2423b4498a546f9ed290adec36915c15fea362219d82f5438415e',
            'size_bytes': 60281298,
            'generation': 1794958756000552,
            'output_file': 'node-linux-x64.tar.gz',
        },
    ],
  },
  'third_party/node/mac': {
      'dep_type': 'gcs',
      'condition': 'host_os == "mac" and build_with_chromium == False and host_cpu != "arm64" and non_git_source',
      'bucket': 'chromium-nodejs',
      'objects': [
          {
              'object_name': 'cace863b740ceca437e562e6e3fba834ed874c02',
              'sha256sum': 'd19f5b0f3224039927dd89224518f2e378f4711931bdcb2f46da7bcf9bd6e013',
              'size_bytes': 57111242,
              'generation': 1794958730156323,
              'output_file': 'node-darwin-x64.tar.gz',
          },
      ],
  },
  'third_party/node/mac_arm64': {
      'dep_type': 'gcs',
      'condition': 'host_os == "mac" and build_with_chromium == False and host_cpu == "arm64" and non_git_source',
      'bucket': 'chromium-nodejs',
      'objects': [
          {
              'object_name': '8e0a27bc3825f47409c9c9ffc0111d3d0045f666',
              'sha256sum': '17557934c1ff5ebd6cd8d49574937880238a4068c279c0f7e0d1e14278902db1',
              'size_bytes': 55606138,
              'generation': 1794958737145940,
              'output_file': 'node-darwin-arm64.tar.gz',
          },
      ],
  },
  # npm packages for the build and test toolchain, extracted into
  # node_modules/ from a deterministic archive produced by
  # scripts/deps/manage_node_deps.py (see docs/cookbook/dependencies.md).
  # Only `non_git_source`: devtools-frontend is in Chromium's recursedeps, so
  # this one entry serves standalone and Chromium checkouts alike.
  'node_modules': {
    'dep_type': 'gcs',
    'bucket': 'chromium-nodejs',
    'condition': 'non_git_source',
    'objects': [
      {
        'object_name': 'devtools-frontend/c5a8e5ddc6825ba0af9e82183491e53640c9a4b70e590637c3ed3bd7c6e4cd21',
        'sha256sum': 'c5a8e5ddc6825ba0af9e82183491e53640c9a4b70e590637c3ed3bd7c6e4cd21',
        'size_bytes': 24718124,
        'generation': 1796839094252864,
        'output_file': 'node_modules.tar.gz',
      },
    ],
  },
  # npm packages for for_agents/ (DevTools MCP), extracted into
  # for_agents/node_modules/. Standalone checkouts always fetch them. Chromium
  # checkouts only do when the `checkout_devtools_for_agents` variable is set,
  # as only the for_agents/ tests need them there.
  'for_agents/node_modules': {
    'dep_type': 'gcs',
    'bucket': 'chromium-nodejs',
    'condition': '(build_with_chromium == False or checkout_devtools_for_agents) and non_git_source',
    'objects': [
      {
        'object_name': 'devtools-frontend/for_agents/5b42681e6472bde52fb3ce8fba185fa40fa6096f19010d46f91dbece90d36143',
        'sha256sum': '5b42681e6472bde52fb3ce8fba185fa40fa6096f19010d46f91dbece90d36143',
        'size_bytes': 14367240,
        'generation': 1797347282352196,
        'output_file': 'node_modules.tar.gz',
      },
    ],
  },
  "scripts/ai_assistance/suite/outputs": {
    "dep_type": "gcs",
    'condition': 'checkout_ai_evals == True',
    "bucket": "chrome-devtools-ai-evals",
    "objects": [
      {
        "object_name": "2c91e963a2a3cd91e1c693437244faf1a134b0517894c34886e203beb7794400",
        "sha256sum": "a76bb05985291000c8c8e8f4c15339e789a4440e7ecf6f2152f6f5dcfc94b4a5",
        "size_bytes": 33421,
        "generation": 1787920118458869
      }
    ]
  },
  'third_party/chrome/chrome-win': {
    'dep_type': 'gcs',
    'condition': 'host_os == "win" and build_with_chromium == False and non_git_source',
    'bucket': 'chrome-for-testing-public',
    'objects': [
      {
        'object_name': '161.0.8219.4/win64/chrome-win64.zip',
        'sha256sum': '9d85b561e6bcf0e5997a7abc86ace7187acfa6aca82f7808e21434bd16044af9',
        'size_bytes': 332079351,
        'generation': 1797345297737393,
      },
    ],
  },
  'third_party/chrome/chrome-mac-x64': {
    'dep_type': 'gcs',
    'condition': 'host_os == "mac" and build_with_chromium == False and host_cpu != "arm64" and non_git_source',
    'bucket': 'chrome-for-testing-public',
    'objects': [
      {
        'object_name': '161.0.8219.4/mac-x64/chrome-mac-x64.zip',
        'sha256sum': '4409170ff479014c6404d35de9bb9cee90406d3b3454dfadb5a367981fc27c5b',
        'size_bytes': 216682386,
        'generation': 1797349871601434,
      },
    ],
  },
  'third_party/chrome/chrome-mac-arm64': {
    'dep_type': 'gcs',
    'condition': 'host_os == "mac" and build_with_chromium == False and host_cpu == "arm64" and non_git_source',
    'bucket': 'chrome-for-testing-public',
    'objects': [
      {
        'object_name': '161.0.8219.4/mac-arm64/chrome-mac-arm64.zip',
        'sha256sum': '8a19ebf4f00a0c1a45565d5bdba8d256dcdca26c1abc467515b01e0ad95a85bf',
        'size_bytes': 203772932,
        'generation': 1797347292575921,
      },
    ],
  },
  'third_party/chrome/chrome-linux': {
    'dep_type': 'gcs',
    'condition': 'host_os == "linux" and build_with_chromium == False and non_git_source',
    'bucket': 'chrome-for-testing-public',
    'objects': [
      {
        'object_name': '161.0.8219.4/linux64/chrome-linux64.zip',
        'sha256sum': 'bab3d35844e4db61a3393fef2347fb6c8f41d2e8a5eaafb2aa87e4696684d859',
        'size_bytes': 218035902,
        'generation': 1797344723030379,
      },
    ],
  },
  'third_party/node/win': {
      'dep_type': 'gcs',
      'condition': 'host_os == "win" and build_with_chromium == False and non_git_source',
      'bucket': 'chromium-nodejs',
      'objects': [
          {
              'object_name': '19370023d7e412494ed63dd3977e5c600d8b4fb7',
              'sha256sum': 'f5109dc868ec38703ad8f305e0aceece717cb60d4889873f434017af4e96cccb',
              'size_bytes': 100089160,
              'generation': 1794958777034910,
              'output_file': 'node.exe',
          },
      ],
  },

  'third_party/typescript/linux-amd64/src': {
      'dep_type': 'cipd',
      'condition': 'host_os == "linux" and build_with_chromium == False and non_git_source',
      'packages': [
          {
              'package': 'chromium/third_party/typescript/linux-amd64',
              'version': 'version:2@7.0.2',
          },
      ],
  },

  'third_party/typescript/mac-amd64/src': {
      'dep_type': 'cipd',
      'condition': 'host_os == "mac" and build_with_chromium == False and host_cpu != "arm64" and non_git_source',
      'packages': [
          {
              'package': 'chromium/third_party/typescript/mac-amd64',
              'version': 'version:2@7.0.2',
          },
      ],
  },
  'third_party/typescript/mac-arm64/src': {
      'dep_type': 'cipd',
            'condition': 'host_os == "mac" and build_with_chromium == False and host_cpu == "arm64" and non_git_source',
      'packages': [
          {
              'package': 'chromium/third_party/typescript/mac-arm64',
              'version': 'version:2@7.0.2',
          },
      ],
  },
  'third_party/typescript/windows-amd64/src': {
      'dep_type': 'cipd',
      'condition': 'host_os == "win" and build_with_chromium == False and non_git_source',
      'packages': [
          {
              'package': 'chromium/third_party/typescript/windows-amd64',
              'version': 'version:2@7.0.2',
          },
      ],
  },
}

hooks = [
  {
    # gclient re-extracts the `node_modules` archive based on its stamp
    # files, not on the extracted tree. Checking out a revision from before
    # node_modules left git and coming back leaves a valid stamp next to an
    # empty directory; this re-extracts the archive gclient keeps there.
    # Unconditional so that it also runs in Chromium checkouts (recursedeps);
    # it is a no-op wherever gclient did not extract the archive (Cog).
    'name': 'ensure_node_modules',
    'pattern': '.',
    'action': ['python3', 'scripts/deps/ensure_node_modules.py'],
  },
  {
    # Ensure that the DEPS'd "depot_tools" has its self-update capability
    # disabled.
    'name': 'disable_depot_tools_selfupdate',
    'pattern': '.',
    'condition': 'build_with_chromium == False',
    'action': [
        'vpython3',
        'third_party/depot_tools/update_depot_tools_toggle.py',
        '--disable',
    ],
  },
  {
    # Update LASTCHANGE for build script timestamps
    'name': 'lastchange',
    'condition': 'build_with_chromium == False',
    'pattern': '.',
    'action': ['vpython3', 'build/util/lastchange.py',
               '-o', 'build/util/LASTCHANGE'],
  },
  {
    # Adds the emscripten config file and the ld.lld linker name to the
    # emscripten-releases toolchain from GCS, which the C/C++ debugging
    # extension build needs. Both live in the GCS dependency directory,
    # which gclient replaces as a whole on every emscripten roll.
    'name': 'setup_emscripten',
    'pattern': '.',
    'condition': 'checkout_cxx_debugging_extension_deps == True',
    'action': ['python3', 'scripts/deps/setup_emscripten.py', 'third_party/emscripten-releases'],
  },
  {
    'name': 'VS Code settings',
    'pattern': '.',
    'condition': 'build_with_chromium == False',
    'action': [
      'vpython3',
      'third_party/node/node.py',
      '--output',
      'scripts/deps/sync-vscode-settings.mjs'
    ]
  },
  {
    'name': 'configure_siso',
    'pattern': '.',
    'condition': 'build_with_chromium == False',
    'action': ['python3',
               'build/config/siso/configure_siso.py',
               '--rbe_instance',
               'projects/rbe-chrome-untrusted/instances/default_instance',
               ],
  },
  {
    'name': 'fix_cft_permissions',
    'pattern': '.',
    'condition': 'build_with_chromium == False',
    'action': [ 'vpython3', 'scripts/deps/fix_cft_permissions.py'],
  },
  {
    'name': 'setup_devtools_ai_evals',
    'pattern': '.',
    'condition': 'checkout_devtools_ai_evals == True',
    'action': ['vpython3', 'scripts/deps/setup_devtools_ai_evals.py'],
  },
]

recursedeps = [
  'build',
  'buildtools',
]
