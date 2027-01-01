#!/bin/bash
# Chromium's own sandbox cannot start inside the stage's OS sandbox (macOS does not nest them); the outer one confines it.
exec "$(ls -d "$PLAYWRIGHT_BROWSERS_PATH"/chromium_headless_shell-*/*/chrome-headless-shell | sort -V | tail -1)" --no-sandbox "$@"
