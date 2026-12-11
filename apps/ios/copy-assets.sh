#!/bin/sh
# Copies the tested screen and engine into the app at build time. Run `npm run build:ios` in the repo first.
set -e
SRC="$SRCROOT/build-assets"
DEST="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH"
if [ ! -f "$SRC/engine/core.js" ] || [ ! -f "$SRC/www/index.html" ]; then
  echo "error: The screen is not built. Run npm run build:ios in the light-tuner folder, then build again."
  exit 1
fi
mkdir -p "$DEST/engine"
cp "$SRC/engine/core.js" "$DEST/engine/core.js"
if [ "$1" = "app" ]; then
  rm -rf "$DEST/www"
  cp -R "$SRC/www" "$DEST/www"
fi
