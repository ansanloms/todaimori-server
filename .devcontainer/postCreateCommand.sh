#!/bin/sh
# container の作成時に 1 回だけ流れる (devcontainer.json の postCreateCommand)。
# cwd は workspace (/workspace)。
set -eu

# npm の防御 (min-release-age・ignore-scripts) は repo の .npmrc に既にある。
npm ci
npm --prefix docs/api ci

# src/generated は gitignore 済みで、start・check・test が要るので generate まで流す。
npm run generate
