# Automated Review Skills

This directory contains Gerrit-only skills loaded programmatically by
`ChromiumCodeReviewAgent`.

They live here instead of `.agents/skills/` so they are not automatically
loaded into local developer agent sessions, which do not have Gerrit-only
review tools such as `report_findings`.
