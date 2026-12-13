#!/bin/sh
# Copy the committed tree (no node_modules, no .git) to the shared project folder, plus a git bundle with full history.
set -e
DEST="/mnt/project-files/frontier-outpost"
[ -d "$DEST" ] || { echo "no shared folder at $DEST" >&2; exit 1; }
git archive --format=tar HEAD | tar -x -C "$DEST"
git bundle create "$DEST/frontier-outpost.bundle" --all >/dev/null 2>&1
echo "synced $(git rev-parse --short HEAD) to $DEST"
