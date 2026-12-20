#!/bin/sh
# Stop with a clear message when a setting is missing or malformed, instead of starting a site that can't work.
case "${API_ORIGIN:-}" in
  */) echo "API_ORIGIN must not end with a slash" >&2; exit 1 ;;
  https://?* | http://?*) ;;
  *) echo "API_ORIGIN is missing: the backend's address, e.g. https://api.example.com" >&2; exit 1 ;;
esac
[ -n "${PROXY_SECRET:-}" ] || { echo "PROXY_SECRET is missing: the same value as on the backend server" >&2; exit 1; }
