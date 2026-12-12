pkgname=codex-switchboard
pkgver=1.2.0
pkgrel=1
pkgdesc='Local Codex account switcher and usage limits viewer'
arch=('x86_64')
url='https://github.com/mortovich/codex-switchboard'
license=('MIT')
depends=('electron42' 'libsecret' 'hicolor-icon-theme')
optdepends=('gnome-keyring: encrypted profile storage under GNOME'
            'chatgpt-desktop-bin: ChatGPT Desktop integration and bundled Codex CLI'
            'ptyxis: launch standalone Codex CLI from the app')
options=('!debug' '!strip')

package() {
  sh "$startdir/scripts/install-linux.sh" --destdir "$pkgdir"
}
