#!/usr/bin/env bash
# Kolton Event — установка и обновление сервера редактора в Yandex Cloud (запускать в Cloud Shell консоли).
# Можно запускать сколько угодно раз: каталог kolton-event, база ke-db, бакет с фото, сервисный аккаунт ke-func, функция ke-api.
# KE_RESET=1 — выдать владельцу новую ссылку для входа.
set -euo pipefail
BRANCH="${KE_BRANCH:-main}"
RAW="${KE_RAW:-https://raw.githubusercontent.com/DoctorTima/KOLTON-EVENT/${BRANCH}/admin/backend}"
ADMIN_URL="${KE_ADMIN_URL:-https://doctortima.github.io/KOLTON-EVENT/admin/}"
ORIGINS="${KE_ORIGINS:-https://koltonevent.ru,https://www.koltonevent.ru,https://doctortima.github.io}"
FOLDER=kolton-event
umask 077
J() { python3 -c "import sys,json; d=json.load(sys.stdin); print(eval(sys.argv[1]))" "$1"; }

CLOUD_ID="${KE_CLOUD_ID:-$(yc resource-manager cloud list --format json | J 'd[0]["id"]')}"
yc resource-manager folder get --name "$FOLDER" --cloud-id "$CLOUD_ID" >/dev/null 2>&1 ||
  yc resource-manager folder create --name "$FOLDER" --cloud-id "$CLOUD_ID" --description "Kolton Event: редактор сайта" >/dev/null
FID=$(yc resource-manager folder get --name "$FOLDER" --cloud-id "$CLOUD_ID" --format json | J 'd["id"]')
echo "folder $FID"

yc ydb database get --name ke-db --folder-id "$FID" >/dev/null 2>&1 ||
  yc ydb database create --name ke-db --serverless --folder-id "$FID" --description "Kolton Event: черновик, версии, доступ" >/dev/null
for i in $(seq 1 60); do
  [ "$(yc ydb database get --name ke-db --folder-id "$FID" --format json | J 'd["status"]')" = "RUNNING" ] && break; sleep "${KE_WAIT:-5}"
done
EP=$(yc ydb database get --name ke-db --folder-id "$FID" --format json | J 'd["endpoint"]')
echo "ydb ok"

BUCKET="kolton-event-$(echo -n "$FID" | tail -c 8)"
yc storage bucket get --name "$BUCKET" >/dev/null 2>&1 ||
  yc storage bucket create --name "$BUCKET" --folder-id "$FID" --max-size 5368709120 >/dev/null
# читать файлы можно всем (это фото сайта), список файлов и настройки закрыты; предел 5 ГБ, чтобы не было лишних трат
yc storage bucket update --name "$BUCKET" --public-read \
  --cors "allowed-methods=[method-get,method-head],allowed-origins=[*],allowed-headers=[*],max-age-seconds=86400" >/dev/null
echo "bucket $BUCKET"

yc iam service-account get --name ke-func --folder-id "$FID" >/dev/null 2>&1 ||
  yc iam service-account create --name ke-func --folder-id "$FID" --description "Функция ke-api: база и загрузка фото" >/dev/null
SAID=$(yc iam service-account get --name ke-func --folder-id "$FID" --format json | J 'd["id"]')
for ROLE in ydb.editor storage.uploader; do
  yc resource-manager folder add-access-binding "$FID" --role "$ROLE" --subject "serviceAccount:$SAID" >/dev/null 2>&1 || true
done
if [ ! -s "$HOME/.ke_s3.json" ]; then
  yc iam access-key create --service-account-id "$SAID" --description "ke-api: загрузка в бакет" --format json > "$HOME/.ke_s3.json"
fi
S3_KEY=$(J 'd["access_key"]["key_id"]' < "$HOME/.ke_s3.json"); S3_SECRET=$(J 'd["secret"]' < "$HOME/.ke_s3.json")
echo "sa ok"

yc serverless function get --name ke-api --folder-id "$FID" >/dev/null 2>&1 ||
  yc serverless function create --name ke-api --folder-id "$FID" --description "Kolton Event: сервер редактора сайта" >/dev/null
yc serverless function allow-unauthenticated-invoke --name ke-api --folder-id "$FID" >/dev/null
FNID=$(yc serverless function get --name ke-api --folder-id "$FID" --format json | J 'd["id"]')

SRC="$HOME/ke-api"; rm -rf "$SRC"; mkdir -p "$SRC"
for F in index.py requirements.txt default-content.json; do curl -sfL "$RAW/$F?$(date +%s)" -o "$SRC/$F"; done
[ -s "$HOME/.ke_setup_key" ] || openssl rand -hex 24 > "$HOME/.ke_setup_key"
KEY=$(cat "$HOME/.ke_setup_key")
MEDIA="https://storage.yandexcloud.net/$BUCKET/media/"
# yc делит --environment по запятым, поэтому список адресов идёт через пробел
yc serverless function version create --function-id "$FNID" --runtime python312 --entrypoint index.handler \
  --memory 256m --execution-timeout 30s --source-path "$SRC" --service-account-id "$SAID" \
  --environment "YDB_ENDPOINT=${EP%%/?database=*},YDB_DATABASE=${EP#*database=},BUCKET=$BUCKET,S3_KEY=$S3_KEY,S3_SECRET=$S3_SECRET,SETUP_KEY=$KEY,MEDIA_URL=$MEDIA" \
  --environment "ORIGINS=${ORIGINS//,/ }" >/dev/null
URL="https://functions.yandexcloud.net/$FNID"
echo "url $URL"; echo "content https://storage.yandexcloud.net/$BUCKET/content/site.json"

RESET=false; [ "${KE_RESET:-}" = 1 ] && RESET=true
for i in 1 2 3; do  # первые секунды новая версия и права могут ещё не примениться
  curl -s -X POST -H 'Content-Type: text/plain;charset=utf-8' -d "{\"a\":\"setup\",\"key\":\"$KEY\",\"reset\":$RESET}" "$URL" > "$HOME/.ke_setup_last.json" || true
  grep -q '"ok": true' "$HOME/.ke_setup_last.json" && break; sleep "${KE_WAIT:-10}"
done
python3 - "$HOME/.ke_setup_last.json" "$ADMIN_URL" "$HOME/ke_login_link.txt" <<'PY'
import json, os, sys
d = json.load(open(sys.argv[1]))
print('setup', 'ok' if d.get('ok') else {k: d[k] for k in d if k != 'code'})
if d.get('code'):   # ссылка одноразовая: лежит только в личном файле Cloud Shell, на экран не выводится
    open(sys.argv[3], 'w').write(sys.argv[2] + '#invite=' + d['code'] + '\n')
    print('LINK saved: cat ~/ke_login_link.txt')
PY
curl -s "$URL" | head -c 200; echo; echo DONE
