#!/bin/sh
# backup.sh daily            копия сразу и затем раз в сутки
# backup.sh once             одна копия
# backup.sh restore <время>  вернуть базу и аудио букв из копии, например 20261227-030000
set -eu
umask 077
trap 'exit 0' TERM INT

copy() {
  stamp=$(date -u +%Y%m%d-%H%M%S)
  pg_dump --format=custom --file="/backups/.$stamp.tmp"
  pg_restore --list "/backups/.$stamp.tmp" >/dev/null # файл читается целиком
  tar -C /uploads -czf "/backups/$stamp.uploads.tgz" .
  mv "/backups/.$stamp.tmp" "/backups/$stamp.dump" # .dump появляется, только когда копия готова
  find /backups -maxdepth 1 -type f \( -name '*.dump' -o -name '*.uploads.tgz' -o -name '.*.tmp' \) \
    -mtime "+${KEEP_DAYS:-14}" -delete
  echo "backup: $stamp готова"
}

case "${1:-}" in
  once) copy ;;
  daily)
    while true; do
      copy || echo "backup: ОШИБКА, копия не создана" >&2
      sleep 86400 &
      wait $!
    done
    ;;
  restore)
    file="/backups/${2:?укажите время копии}"
    pg_restore --clean --if-exists --no-owner --single-transaction --exit-on-error \
      --dbname="$PGDATABASE" "$file.dump"
    tar -C /uploads -xzf "$file.uploads.tgz"
    echo "backup: $2 восстановлена"
    ;;
  *) echo "backup.sh daily | once | restore <время>" >&2; exit 2 ;;
esac
