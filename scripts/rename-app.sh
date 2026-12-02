#!/usr/bin/env bash
# 定下品牌名后，一条命令改全仓库。
# 用法：./scripts/rename-app.sh <新名字> [旧名字]
# 注意：名字里不要带 / 和 |，sed 的分隔符用的是 |
set -euo pipefail
cd "$(dirname "$0")/.."

NEW="${1:?用法: scripts/rename-app.sh <新名字> [旧名字]}"
OLD="${2:-车位月卡}"

count=$(grep -rl "$OLD" --exclude-dir=.git --exclude-dir=vendor . | wc -l | tr -d ' ')
echo "把「$OLD」换成「$NEW」，涉及 $count 个文件"

grep -rl "$OLD" --exclude-dir=.git --exclude-dir=vendor . | while IFS= read -r f; do
  sed -i '' "s|$OLD|$NEW|g" "$f"
  echo "  $f"
done

# 原型是拼出来的，改完源码要重新生成
if [ -f design-demos/build.py ]; then
  python3 design-demos/build.py >/dev/null
  echo "原型已重新生成"
fi
echo "完成。别忘了 commit。"
