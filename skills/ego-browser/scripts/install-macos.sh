#!/bin/sh
set -eu

if [ "$(uname -s)" != Darwin ]; then
  printf '%s\n' 'Ego Lite needs a local Mac for this installer.' >&2
  exit 1
fi

app_name='ego lite.app'
applications="$HOME/Applications"
target="$applications/$app_name"
for app in "$target" "/Applications/$app_name"; do
  if [ -d "$app/Contents" ]; then
    exec open "$app"
  fi
done

case "$(uname -m)" in
  arm64) architecture=arm64 ;;
  x86_64)
    architecture=x64
    if [ "$(sysctl -n hw.optional.arm64 2>/dev/null || true)" = 1 ]; then
      architecture=arm64
    fi
    ;;
  *) printf '%s\n' 'Unsupported Mac architecture.' >&2; exit 1 ;;
esac

mkdir -p "$applications"
staging=$(mktemp -d "$applications/.ego-lite-install.XXXXXX")
mount="$staging/mount"
mounted=false
cleanup() {
  if "$mounted"; then
    hdiutil detach "$mount" -quiet || return
  fi
  rm -rf -- "$staging"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

image="$staging/egolite.dmg"
mkdir "$mount"
curl --fail --location --proto '=https' --proto-redir '=https' --retry 2 --max-time 600 \
  --output "$image" "https://cdn.ego.app/setup/macos/$architecture/egolite-fHoqgZ74bOEM.dmg"
hdiutil attach "$image" -nobrowse -readonly -mountpoint "$mount" -quiet
mounted=true

app=$(find "$mount" -maxdepth 2 -type d -iname "$app_name" -print | head -n 1)
if [ -z "$app" ]; then
  printf '%s\n' 'The Ego Lite disk image does not contain the expected app bundle.' >&2
  exit 1
fi
spctl --assess --type execute "$app"
ditto "$app" "$staging/$app_name"
mv -n "$staging/$app_name" "$applications/"
if [ ! -d "$target/Contents" ]; then
  printf '%s\n' 'Ego Lite could not be placed in the Applications folder.' >&2
  exit 1
fi
open "$target"
