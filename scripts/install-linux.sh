#!/bin/sh
set -eu

project=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
desktop_name=io.github.mortovich.codexswitchboard
desktop_file="$project/linux/$desktop_name.desktop"

if [ "$#" -eq 0 ]; then
  command -v electron42 >/dev/null || { echo 'electron42 is required' >&2; exit 1; }
  data_dir=${XDG_DATA_HOME:-"$HOME/.local/share"}
  app_dir="$data_dir/codex-switchboard"
elif [ "$#" -eq 2 ] && [ "$1" = '--destdir' ] && [ "${2#/}" != "$2" ] && [ "$2" != '/' ]; then
  dest=$2
  data_dir="$dest/usr/share"
  app_dir="$dest/usr/lib/codex-switchboard"
else
  echo "Usage: $0 [--destdir DIR]" >&2
  exit 2
fi

install -d "$app_dir/linux" "$data_dir/applications"
install -m 644 "$project/package.json" "$project/main.cjs" "$project/codex.cjs" \
  "$project/linux.cjs" "$project/preload.cjs" "$project/index.html" \
  "$project/renderer.js" "$project/style.css" "$app_dir/"
install -m 644 "$project/linux/switchboard.png" "$app_dir/linux/"
install -m 755 "$project/linux/launch" "$app_dir/linux/"
install -Dm 644 "$project/linux/switchboard.png" "$data_dir/icons/hicolor/256x256/apps/$desktop_name.png"

if [ "$#" -eq 0 ]; then
  exec_path=$(printf '%s' "$app_dir/linux/launch" | sed 's/\\/\\\\\\\\/g; s/["`$]/\\\\&/g; s/%/%%/g')
  while IFS= read -r line; do
    case "$line" in
      Exec=*) printf 'Exec="%s"\n' "$exec_path" ;;
      *) printf '%s\n' "$line" ;;
    esac
  done < "$desktop_file" > "$data_dir/applications/$desktop_name.desktop"
else
  install -m 644 "$desktop_file" "$data_dir/applications/"
  install -d "$dest/usr/bin"
  ln -sfn ../lib/codex-switchboard/linux/launch "$dest/usr/bin/codex-switchboard"
  install -Dm 644 "$project/LICENSE" "$data_dir/licenses/codex-switchboard/LICENSE"
fi
