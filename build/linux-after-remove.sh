#!/bin/sh
set -eu

case "${1:-}" in
  remove|purge|0) ;;
  [0-9]*[!0-9]*) ;;
  *) exit 0 ;;
esac

if [ -n "${DOMI_POSTINSTALL_TEST_ROOT:-}" ]; then
  TEST_ROOT="$(realpath -e -- "${DOMI_POSTINSTALL_TEST_ROOT}")"
  case "$TEST_ROOT" in
    /tmp/*) ;;
    *) echo "Domi test install root must stay under /tmp" >&2; exit 1 ;;
  esac
  TEST_MODE=1
else
  TEST_MODE=0
fi

# Preserve electron-builder's cleanup of the exact legacy launcher. Never
# remove an unrelated file that now happens to use the same command name.
# The rpm (erase passes 0) never shipped that launcher, and Fedora's
# update-alternatives fails on a link group that does not exist.
if [ "$TEST_MODE" -eq 0 ] && [ "${1:-}" != 0 ]; then
  if command -v update-alternatives >/dev/null 2>&1; then
    update-alternatives --remove domi /opt/Domi/domi
  elif [ -L /usr/bin/domi ] && [ "$(readlink /usr/bin/domi)" = /opt/Domi/domi ]; then
    rm -- /usr/bin/domi
  fi
fi
