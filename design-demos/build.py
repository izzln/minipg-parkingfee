#!/usr/bin/env python3
"""把 vendor 外壳 + 某个方向的内容拼成可双击打开的单页 HTML。"""
import sys, pathlib

D = pathlib.Path(__file__).parent

HEAD = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<style>
  html,body{{margin:0;padding:0;background:#111214;}}
  #root{{display:inline-block;}}
  *{{-webkit-font-smoothing:antialiased;}}
</style>
<script src="vendor/react.production.min.js"></script>
<script src="vendor/react-dom.production.min.js"></script>
<script src="vendor/babel.min.js"></script>
</head>
<body>
<div id="root"></div>
<script type="text/babel" data-presets="react">
{body}
</script>
</body>
</html>
"""


def build(name, jsx_name, title):
    body = "\n".join(
        (D / p).read_text(encoding="utf-8")
        for p in ("vendor/wechat_frame.jsx", "vendor/showboard.jsx", jsx_name)
    )
    out = D / name
    out.write_text(HEAD.format(title=title, body=body), encoding="utf-8")
    print("wrote", out, len(body), "chars")


if __name__ == "__main__":
    build("Direction A - 月票.html", "dir-a.jsx", "方向一 · 月票")
    build("Direction B - 时间刻度.html", "dir-b.jsx", "方向二 · 时间刻度")
    build("Direction C - 收据.html", "dir-c.jsx", "方向三 · 收据")
    build("泊安停车-月卡.html", "dir-b2.jsx", "泊安停车 · 月卡")
