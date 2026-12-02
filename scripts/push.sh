#!/usr/bin/env bash
# 用法：./scripts/push.sh git@github.com:<你的账号>/<仓库名>.git
#       或 ./scripts/push.sh https://github.com/<账号>/<仓库名>.git
set -euo pipefail
cd "$(dirname "$0")/.."
REMOTE="${1:?用法: scripts/push.sh <remote-url>}"
git remote remove origin 2>/dev/null || true
git remote add origin "$REMOTE"
git push -u origin main
echo "已推送到 $REMOTE"
