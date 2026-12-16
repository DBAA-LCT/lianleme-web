#!/bin/sh
# 作者：DBAA-LCT｜安装 Web 自动发布所需的服务端脚本
# Run as the administrator, not through the CI deployment key.
set -eu
test "$(id -u)" -eq 0
test "$#" -eq 1
ssh-keygen -lf "$1" >/dev/null
case "$(cat "$1")" in ssh-ed25519\ *) ;; *) exit 1 ;; esac
cd "$(dirname "$0")"
id lianleme-web-deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/sh lianleme-web-deploy
usermod --password '*' lianleme-web-deploy
chown root:root /home/lianleme-web-deploy
chmod 755 /home/lianleme-web-deploy
install -o root -g root -m 755 web-deploy.py /usr/local/sbin/lianleme-web-deploy
install -o root -g root -m 755 web-gateway.sh /usr/local/bin/lianleme-web-deploy-gateway
install -d -o root -g root -m 755 /home/lianleme-web-deploy/.ssh
printf 'restrict,command="/usr/local/bin/lianleme-web-deploy-gateway" %s\n' "$(cat "$1")" > /home/lianleme-web-deploy/.ssh/authorized_keys
chown root:root /home/lianleme-web-deploy/.ssh/authorized_keys
chmod 644 /home/lianleme-web-deploy/.ssh/authorized_keys
test -d /www/server/nginx/html/lianleme-web || install -d -o root -g root -m 755 /www/server/nginx/html/lianleme-web
test -d /root/lianleme || install -d -o root -g root -m 755 /root/lianleme
test -d /root/lianleme/web-releases || install -d -o root -g root -m 700 /root/lianleme/web-releases
sudoers=$(mktemp)
trap 'rm -f "$sudoers"' EXIT
printf 'lianleme-web-deploy ALL=(root) NOPASSWD: /usr/local/sbin/lianleme-web-deploy *\n' > "$sudoers"
visudo -cf "$sudoers"
install -o root -g root -m 440 "$sudoers" /etc/sudoers.d/lianleme-web-deploy
echo 'WEB_CI_INSTALLED'
