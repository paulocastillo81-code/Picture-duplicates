#!/usr/bin/env bash
#
# Double-click this file in Finder to run a one-click system check + safe cleanup.
# It runs mac-cleanup.sh with --yes (no prompts) but WITHOUT --deep, so it only
# touches Trash, user caches, old logs, Homebrew, and stale installers — nothing
# tied to developer tools. Run mac-cleanup.sh directly from Terminal for more
# control (--dry-run, --deep, interactive prompts).

cd "$(dirname "$0")" || exit 1
./mac-cleanup.sh --yes
echo
read -r -p "Press Return to close this window..." _
