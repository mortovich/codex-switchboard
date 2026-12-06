# Codex Switchboard

Локальный переключатель аккаунтов Codex для Windows x64. Добавляйте свои профили, смотрите остаток лимитов и переключайте сеанс с автоматическим перезапуском Codex.

**[Скачать build.exe](https://github.com/mortovich/codex-switchboard/releases/latest/download/build.exe)** · [Релизы и контрольные суммы](https://github.com/mortovich/codex-switchboard/releases)

![Главный экран Codex Switchboard с демонстрационными аккаунтами](preview.png)

## Запуск

1. Скачайте и запустите `build.exe`. Установка не нужна. Для входа и обновления лимитов понадобится Codex из Microsoft Store или Codex CLI.
2. Выберите **Добавить аккаунт**. Можно войти через ChatGPT или сохранить текущий файловый сеанс Codex.
3. Нажмите **Переключить** рядом с нужным профилем. После подтверждения Switchboard завершит работу открытого Codex из Microsoft Store, сохранит выбранный сеанс и запустит Codex снова. Перед этим завершите активные задачи Codex.
4. Нажмите **Обновить**, чтобы получить остатки 5-часового и 7-дневного лимитов и время их сброса. Дата подписки показывается, когда она есть в данных входа ChatGPT.

Поддерживаются русская и английская локализации, личные и общие метки, заметки и аватары. В настройках можно выбрать прозрачность окна. Системное размытие Acrylic доступно в Windows 11 22H2 и новее при включённых эффектах прозрачности.

## Хранение данных

Профили, заметки и журнал остаются в `%APPDATA%\Codex Switchboard\switchboard`. Сохранённые данные входа шифруются средствами Windows для текущего пользователя. В журнал записываются коды событий и время. Вход и обновление лимитов выполняет установленный Codex App Server, который обращается к сервисам OpenAI.

Переключение работает с файловым сеансом `auth.json` в `CODEX_HOME` или `%USERPROFILE%\.codex`. Для передачи приложения используйте `build.exe`. Папку данных Switchboard и `auth.json` держите у себя.

## Сборка из исходников

Нужны Windows x64, Node.js 24 и npm. Исходники доступны на GitHub и в архивах **Source code** на странице каждого релиза.

```powershell
npm ci
npm run check
npm run build
```

Сборка создаёт `release\build.exe` и `release\SHA256SUMS.txt`. Бинарник публикуется без Authenticode-подписи. Контрольную сумму можно сравнить с файлом релиза:

```powershell
Get-FileHash .\build.exe -Algorithm SHA256
```

Для запуска из исходников используйте `npm start`. Команда `npm run demo` открывает интерфейс с демонстрационными профилями и отдельным хранилищем.

## English

Codex Switchboard is an unofficial Windows x64 desktop utility for managing local Codex profiles, checking rate limits, and restarting Codex after a profile switch. Download `build.exe` from [Releases](https://github.com/mortovich/codex-switchboard/releases) or build it locally with the commands above.

[MIT License](LICENSE) · [Сообщить об уязвимости](SECURITY.md) · [Инструкция для релизов](RELEASING.md)
