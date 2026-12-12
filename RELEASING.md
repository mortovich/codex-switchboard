# Выпуск релиза

1. Обновите версию в `package.json` и `PKGBUILD`, затем выполните `npm install --package-lock-only`.
2. Выполните `npm ci`, `npm run check` и `npm run build` на Windows x64. Запустите готовый `release\build.exe`.
3. Зафиксируйте изменения и создайте тег, который совпадает с версией. Например, для версии 1.1.2 это тег `v1.1.2`.
4. Отправьте тег на GitHub. Workflow **Build and release** проверит версию, соберёт файл и приложит `build.exe` и `SHA256SUMS.txt` к релизу. GitHub добавит архивы исходников для тега.
5. Соберите пакет на CachyOS или Arch Linux x86_64 командой `makepkg`. Запишите SHA-256 файла `.pkg.tar.zst` в `SHA256SUMS-linux.txt` и приложите оба файла к тому же релизу.

Публикуемые сборки не включают локальные профили и не подписаны Authenticode.
