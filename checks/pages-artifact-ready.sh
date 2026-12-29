#!/usr/bin/env bash
set -euo pipefail
test -n "$EXPECTED_ARTIFACT_ID"
for n in $(seq 1 12); do
  visible=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID/artifacts?name=$ARTIFACT_NAME" --jq '.artifacts[]|.id|tostring' || true)
  if [ "$visible" = "$EXPECTED_ARTIFACT_ID" ]; then
    echo "Exact artifact $EXPECTED_ARTIFACT_ID is visible"; exit 0
  fi
  sleep 5
done
printf '### Pages artifact readiness failed\nExpected: one current-attempt artifact ID %s; actual: %s\n' "$EXPECTED_ARTIFACT_ID" "$visible" >> "$GITHUB_STEP_SUMMARY"
exit 1
