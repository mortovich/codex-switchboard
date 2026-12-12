# Codex Switchboard

Локальный переключатель аккаунтов Codex для Windows x64 и CachyOS (Arch Linux x86_64). Добавляйте свои профили, смотрите остаток лимитов и переключайте сеанс Codex.

**[Windows x64](https://github.com/mortovich/codex-switchboard/releases/latest/download/build.exe)** · **[CachyOS / Arch Linux x86_64](https://github.com/mortovich/codex-switchboard/releases/latest)** · [Все релизы](https://github.com/mortovich/codex-switchboard/releases)

![Главный экран Codex Switchboard с демонстрационными аккаунтами](preview.png)

## CachyOS и Arch Linux

Для запуска нужны `electron42` и системное хранилище паролей, например GNOME Keyring. Switchboard находит `codex` в `PATH` или использует CLI из пакета `chatgpt-desktop-bin`.

Скачайте файл `.pkg.tar.zst` из [последнего релиза](https://github.com/mortovich/codex-switchboard/releases/latest) и установите его из папки загрузок:

```sh
sudo pacman -U ./codex-switchboard-1.2.0-1-x86_64.pkg.tar.zst
```

Из папки проекта можно запустить Switchboard или добавить его в меню приложений текущего пользователя:

```sh
sh linux/launch
sh scripts/install-linux.sh
```

После установки найдите **Codex Switchboard** в меню приложений. Для запуска с демонстрационными аккаунтами выполните `sh linux/launch --demo`. Команда `makepkg` собирает пакет для Arch Linux.

При переключении профиля Switchboard перезапускает ChatGPT Desktop из `chatgpt-desktop-bin`. Завершите задачи в ChatGPT и Codex перед переключением. При работе через отдельный Codex CLI закройте его до переключения и запустите снова после. Кнопка **Открыть Codex** запускает ChatGPT Desktop или открывает CLI в установленном Ptyxis.

Switchboard использует файловый сеанс `$CODEX_HOME/auth.json`, по умолчанию `~/.codex/auth.json`. Данные Switchboard находятся в `~/.config/Codex Switchboard/switchboard` или в соответствующей папке `$XDG_CONFIG_HOME`. Данные входа в сохранённых профилях защищает системное хранилище паролей.

## Windows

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

Codex Switchboard is an unofficial desktop utility for managing local Codex profiles and checking rate limits. On Windows x64, download `build.exe` from [Releases](https://github.com/mortovich/codex-switchboard/releases). On CachyOS or Arch Linux x86_64, run `sh linux/launch` with `electron42` installed, or run `makepkg` to build the Arch package.

[MIT License](LICENSE) · [Сообщить об уязвимости](SECURITY.md) · [Инструкция для релизов](RELEASING.md)
