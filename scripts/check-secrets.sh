#!/usr/bin/env bash

set -euo pipefail

BASE_SHA="${1:-}"
HEAD_SHA="${2:-HEAD}"

ensure_commit_exists() {
  local sha="$1"
  [[ -z "${sha}" ]] && return 1

  if git cat-file -e "${sha}^{commit}" >/dev/null 2>&1; then
    return 0
  fi

  git fetch --no-tags --depth=200 origin "${sha}" >/dev/null 2>&1 || true
  git cat-file -e "${sha}^{commit}" >/dev/null 2>&1
}

# Push 首次提交可能没有 before sha，回退到上一提交
if [[ -z "${BASE_SHA}" || "${BASE_SHA}" == "0000000000000000000000000000000000000000" ]]; then
  if git rev-parse --verify HEAD^ >/dev/null 2>&1; then
    BASE_SHA="$(git rev-parse HEAD^)"
  else
    echo "未找到可对比基线，跳过 secrets 检查。"
    exit 0
  fi
fi

if ! ensure_commit_exists "${HEAD_SHA}"; then
  HEAD_SHA="$(git rev-parse HEAD)"
fi

if ! ensure_commit_exists "${BASE_SHA}"; then
  if ensure_commit_exists "origin/main"; then
    BASE_SHA="$(git merge-base "${HEAD_SHA}" origin/main)"
  elif git rev-parse --verify "${HEAD_SHA}^" >/dev/null 2>&1; then
    BASE_SHA="$(git rev-parse "${HEAD_SHA}^")"
  else
    echo "基线提交不可用，跳过 secrets 检查。"
    exit 0
  fi
fi

DIFF_FILE="$(mktemp "${TMPDIR:-/tmp}/ec-secret-scan.XXXXXX")"
trap 'rm -f "${DIFF_FILE}"' EXIT

# 仅扫描新增行，避免历史噪音。匹配内容只保存在临时文件中，不回显到 CI 日志。
git diff --unified=0 --no-color "${BASE_SHA}" "${HEAD_SHA}" |
  grep -E '^\+' |
  grep -vE '^\+\+\+' >"${DIFF_FILE}" || true

if [[ ! -s "${DIFF_FILE}" ]]; then
    echo "没有新增内容，secrets 检查通过。"
    exit 0
fi

# 常见泄漏模式（适度保守，减少误报）
PATTERN_LABELS=(
  'AWS access key'
  'AWS temporary access key'
  'GitHub token'
  'GitHub fine-grained token'
  'Slack token'
  'Google API key'
  'private key'
  'generic secret assignment'
)
PATTERNS=(
  'AKIA[0-9A-Z]{16}'
  'ASIA[0-9A-Z]{16}'
  'ghp_[A-Za-z0-9]{36}'
  'github_pat_[A-Za-z0-9_]{20,}'
  'xox[baprs]-[A-Za-z0-9-]{10,}'
  'AIza[0-9A-Za-z_-]{35}'
  '-----BEGIN (RSA|OPENSSH|EC|DSA|PGP) PRIVATE KEY-----'
  '(api[_-]?key|secret|access[_-]?key|private[_-]?key|token|password)[[:space:]]*[:=][[:space:]]*["'\''`][^"'\''`]{12,}["'\''`]'
)

FAILED=0
SYNTHETIC_ASSIGNMENT_RE="[=:][[:space:]]*[\"'](mock|demo|example)-"

for index in "${!PATTERNS[@]}"; do
  if [[ "${PATTERN_LABELS[$index]}" == "generic secret assignment" ]]; then
    # Public demos intentionally use obvious mock/demo/example tokens.
    HAS_MATCH=0
    if grep -ioE -- "${PATTERNS[$index]}" "${DIFF_FILE}" 2>/dev/null |
      grep -qviE -- "${SYNTHETIC_ASSIGNMENT_RE}"; then
      HAS_MATCH=1
    fi
  elif grep -qiE -- "${PATTERNS[$index]}" "${DIFF_FILE}" 2>/dev/null; then
    HAS_MATCH=1
  else
    HAS_MATCH=0
  fi

  if [[ ${HAS_MATCH} -eq 1 ]]; then
    echo "检测到潜在敏感信息：${PATTERN_LABELS[$index]}（具体内容已隐藏）"
    FAILED=1
  fi
done

if [[ ${FAILED} -eq 1 ]]; then
  echo "secrets 检查失败：请移除或改为从环境变量/密钥管理系统注入。"
  exit 1
fi

echo "check:secrets 通过，未检测到新增敏感信息。"
