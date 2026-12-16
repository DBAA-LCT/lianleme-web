#!/bin/sh
# 作者：DBAA-LCT｜限制 Web 发布连接可执行的命令
set -eu
case "${SSH_ORIGINAL_COMMAND:-}" in
  deploy\ *) sha=${SSH_ORIGINAL_COMMAND#deploy } ;;
  *) echo 'Only web deployment is permitted' >&2; exit 1 ;;
esac
test "${#sha}" -eq 40 || exit 1
case "$sha" in *[!0-9a-f]*) exit 1 ;; esac
exec /usr/bin/sudo -n /usr/local/sbin/lianleme-web-deploy "$sha"
