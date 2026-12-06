#!/usr/bin/env bash
# Go 测试门禁：一次跑完 -race + PostgreSQL 集成测试，然后校验两件事
#   1. 没有测试被静默 skip —— 集成测试必须真的连库执行过，而不是靠跳过刷绿
#   2. 整体与关键包的语句覆盖率不低于下限 —— 拦住"删测试、删分支"式回归
#
# 下限取本地实测基线向下留余量：定太高会因为无关重构频繁误报，定太低则形同虚设。
# 覆盖率只衡量"代码被执行到"，不衡量断言质量，所以它是门禁不是目标。
#
# 用法：
#   scripts/check-go-coverage.sh
#   GO_SHUFFLE=off scripts/check-go-coverage.sh          # 排查顺序依赖时关掉随机
#   GO_COVER_STORE_FLOOR=75 scripts/check-go-coverage.sh # 临时调整下限
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root/server"

profile="${GO_COVER_PROFILE:-coverage.out}"
log="$(mktemp -t go-test-json.XXXXXX)"
trap 'rm -f "$log"' EXIT

shuffle="${GO_SHUFFLE:-on}"

echo "==> go test -race -shuffle=$shuffle -covermode=atomic -coverprofile=$profile ./..."
# -shuffle 会打印本次种子，失败时按种子复现即可
set +e
go test -race -shuffle="$shuffle" -covermode=atomic -coverprofile="$profile" -json ./... >"$log"
status=$?
set -e

if [ "$status" -ne 0 ]; then
  echo "" >&2
  echo "测试失败。以下是被打断的用例与产出：" >&2
  python3 - "$log" <<'PY' >&2
import json
import sys

log_path = sys.argv[1]
failures = []
panics = []

with open(log_path, encoding="utf-8", errors="replace") as handle:
    for line in handle:
        line = line.strip()
        if not line:
            continue
        try:
            event = json.loads(line)
        except json.JSONDecodeError:
            # 构建期错误不是 JSON，原样留下才看得懂
            failures.append(line)
            continue
        action = event.get("Action")
        output = event.get("Output", "")
        if action == "fail" and event.get("Test"):
            failures.append(f"FAIL {event['Package']}::{event['Test']}")
        elif action == "output" and ("panic:" in output or "DATA RACE" in output):
            panics.append(output.rstrip())

for line in failures:
    print(line)
for line in panics[:80]:
    print(line)
PY
  exit "$status"
fi

python3 - "$log" "$repo_root/server/$profile" <<'PY'
import json
import os
import sys
from collections import defaultdict

log_path, profile_path = sys.argv[1], sys.argv[2]

# 下限：语句覆盖率百分比。整体下限防止整体退步，包级下限盯住最容易失守的地方。
# 数值取本地实测值向下留 2~5 个点（2026-12 基线：合计 73.1，auth 94.7，config 94.4，
# contentvalidate 71.9，httpapi 73.8，media 88.4，store 79.1，cmd/api 15.7）。
TOTAL_FLOOR = float(os.environ.get("GO_COVER_TOTAL_FLOOR", "70"))
PACKAGE_FLOORS = {
    "internal/store": float(os.environ.get("GO_COVER_STORE_FLOOR", "75")),
    "internal/media": float(os.environ.get("GO_COVER_MEDIA_FLOOR", "85")),
    "internal/httpapi": float(os.environ.get("GO_COVER_HTTPAPI_FLOOR", "70")),
    "internal/auth": float(os.environ.get("GO_COVER_AUTH_FLOOR", "90")),
    "internal/contentvalidate": float(os.environ.get("GO_COVER_CONTENTVALIDATE_FLOOR", "70")),
    "internal/config": float(os.environ.get("GO_COVER_CONFIG_FLOOR", "90")),
    "cmd/api": float(os.environ.get("GO_COVER_CMDAPI_FLOOR", "12")),
}

# 覆盖率按语句块加权汇总，和 go tool cover 的口径一致；
# 直接从 profile 算比解析 -json 里的行更稳，也不用再起一个子进程。
statements = defaultdict(int)
covered = defaultdict(int)

with open(profile_path, encoding="utf-8") as handle:
    for line in handle:
        line = line.strip()
        if not line or line.startswith("mode:"):
            continue
        # 形如 path/to/file.go:12.34,15.2 3 1 —— 末尾两个字段是语句数与命中次数
        fields = line.rsplit(" ", 2)
        if len(fields) != 3:
            continue
        location, num_stmt, count = fields
        file_path = location.split(":", 1)[0]
        package = file_path.rsplit("/", 1)[0]
        statements[package] += int(num_stmt)
        if int(count) > 0:
            covered[package] += int(num_stmt)

skipped = []
packages_run = set()
with open(log_path, encoding="utf-8", errors="replace") as handle:
    for line in handle:
        line = line.strip()
        if not line.startswith("{"):
            continue
        try:
            event = json.loads(line)
        except json.JSONDecodeError:
            continue
        if event.get("Package"):
            packages_run.add(event["Package"])
        if event.get("Action") == "skip" and event.get("Test"):
            skipped.append(f"{event['Package']}::{event['Test']}")

problems = []

# 只有显式配置了数据库时才要求"零跳过"：没配库时跳过是设计好的降级，
# 但那时 store/httpapi 的覆盖率会掉到下限以下，门禁照样拦得住。
if os.environ.get("TEST_DATABASE_URL", "").strip():
    if skipped:
        problems.append(
            "TEST_DATABASE_URL 已配置，但下面这些用例被跳过了（集成测试没真正跑）：\n  "
            + "\n  ".join(skipped)
        )
else:
    print("注意：TEST_DATABASE_URL 未设置，本次不包含 PostgreSQL 集成测试。")
    print("")

rows = []
for package in sorted(statements):
    total = statements[package]
    if total == 0:
        continue
    percent = covered[package] * 100.0 / total
    rows.append((package, percent, covered[package], total))

print(f"{'包':<62} {'语句覆盖':>9}  {'命中/总数':>12}")
print("-" * 90)
total_statements = 0
total_covered = 0
for package, percent, hit, total in rows:
    total_statements += total
    total_covered += hit
    print(f"{package:<62} {percent:>8.1f}%  {hit:>5}/{total:<6}")

overall = total_covered * 100.0 / total_statements if total_statements else 0.0
print("-" * 90)
print(f"{'合计':<62} {overall:>8.1f}%  {total_covered:>5}/{total_statements:<6}")
print("")

if overall < TOTAL_FLOOR:
    problems.append(f"整体语句覆盖率 {overall:.1f}% 低于下限 {TOTAL_FLOOR:.0f}%")

for suffix, floor in PACKAGE_FLOORS.items():
    if floor <= 0:
        continue
    matched = [row for row in rows if row[0].endswith(suffix)]
    if not matched:
        problems.append(f"{suffix} 没有任何覆盖率数据，可能整包被跳过")
        continue
    for package, percent, _, _ in matched:
        if percent < floor:
            problems.append(f"{package} 语句覆盖率 {percent:.1f}% 低于下限 {floor:.0f}%")

if problems:
    print("覆盖率门禁未通过：")
    for problem in problems:
        print(f"  - {problem}")
    sys.exit(1)

print("覆盖率门禁通过。")
PY
