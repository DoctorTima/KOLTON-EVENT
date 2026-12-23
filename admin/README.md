# Редактор сайта Kolton Event
- `index.html`, `config.js`, `admin.js` — сам редактор (адрес: /admin/). `admin.js` собирается: `npm i && ./build.sh && cp dist/admin.js .`
- `src/` — исходники (Preact, без других библиотек, кроме SortableJS). `src/default-content.json` и `src/fields.json` получены из сборки 15 сайта скриптом `build_site.py`.
- `backend/` — сервер: функция Yandex Cloud `index.py` (YDB + Object Storage). Установка и обновление: `deploy.sh` в Cloud Shell. Проверки: `python3 test_backend.py`. Локальный стенд: `python3 devserver.py <папка>`.
- Сайт читает `content/site.json` из бакета (`CONTENT_URL` в `app.js`). Нет связи: берёт копию из памяти браузера, потом встроенное содержимое.
- Паролей и ключей в репозитории нет: они лежат в Cloud Shell и в настройках функции.
