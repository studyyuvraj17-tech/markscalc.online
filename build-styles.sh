#!/bin/sh
# Run from the repository root after adding Tailwind classes. Deploy the generated CSS with the HTML.
set -eu
cd "$(dirname "$0")"
for theme in default inter; do
  MC_THEME="$theme" npx --yes tailwindcss@3.4.17 -c tailwind.config.cjs --minify -o "public/assets/utilities-$theme.css"
done
