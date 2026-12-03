# DevTools AI Evaluations

This directory contains automated test suites for DevTools AI Assistance.

> [!WARNING]
> **Google Linux (`gLinux`) Environment Required**
> This automated test suite runs only on Google Linux (`gLinux`) workstations and bots. It requires `stubby` and Linux-specific internal Google tools, which means it does not work for external contributors.
>
> **Note for macOS Users:** You can still run AI Assistance evaluations on macOS. Use the manual evaluation workflow in [`../../scripts/ai_assistance/README.md`](../../scripts/ai_assistance/README.md).

---

## Prerequisites

Before you run this automated test suite, the prerequisites are:

1. A Google Linux workstation (`gLinux`).
2. Authentication with `gcloud`:
   ```bash
   gcloud auth login
   ```
3. Add `"checkout_devtools_ai_evals": True` to `custom_vars` in your `.gclient` file and run `gclient sync`.
4. A Google OTA (test) account. By default, the test runner uses the shared team OTA account stored in `test/ai_evals/eval_data/ota_account.txt`. If you create your own account instead, make sure to create a production test account, with a password set (see 'updated password flow' during account creation).
5. A Gemini API key for LLM-based grading. Create a key in [Google AI Studio](https://aistudio.google.com/apikey) (see the [Gemini API key docs](https://ai.google.dev/gemini-api/docs/api-key)) and export it in your shell:
   ```bash
   export GEMINI_API_KEY="your-api-key"
   ```
   Without `GEMINI_API_KEY`, eval prompts still execute, but grading is skipped and graded tasks are marked as failed.

---

## Build the Tests

Compile the test files before you run the test suite:

```bash
autoninja -C out/Default test/ai_evals:ai_evals
```

---

## Run the Tests

AI Evals tests (uses the default team OTA account from `eval_data/ota_account.txt`):

```bash
./dt test test/ai_evals
```

To run each eval multiple times in a single run (useful for checking flakiness):

```bash
./dt test test/ai_evals/performance/cls-unsized-image.test.ts --repeat=3
```

When `--repeat=N` is greater than `1`, each attempt is recorded under `<taskId>__attempt_<N>` (with an `attempt:<N>` tag and `task_name` set to the base `<taskId>`) so attempts do not overwrite each other.

To print per-eval step logs and grading tables to the terminal (always uploaded to GCS regardless):

```bash
./dt test test/ai_evals --verbose
```

To override with a custom OTA account:

```bash
./dt test test/ai_evals --ota-username your_ota_account@gmail.com
```

> [!NOTE]
> Passing `--ota-password` is generally only needed for OTA accounts where the user or environment cannot change the password dynamically (for example, on CI bots that cannot use `stubby` and instead rely on a pre-configured password):
>
> ```bash
> ./dt test test/ai_evals --ota-username your_ota_account@gmail.com --ota-password your_password
> ```

Harness tests:

```bash
vpython3 scripts/test_harness.py DevToolsTestHarness.test_ai_evals_auth_helper
```

Protip: You can add `--debug` to the harness test command line, to see the output.

---

## Test Execution Steps

When you run the test, the test runner performs these steps:

1. Uses `stubby` to get a temporary password for the OTA account (unless `--ota-password` is provided).
2. Starts Chrome and signs in to the Google account automatically.
3. Configures DevTools AI Assistance preferences.
4. Opens the inspected target page and sends prompts to AI Assistance.
5. Verifies that DevTools receives structured AI responses.
