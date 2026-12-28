#!/bin/sh
set -eu
source=$(cd "$(dirname "$0")" && pwd -P)
mkdir -p "$1"
target=$(cd "$1" && pwd -P)
case "$target/" in
  "$source"/*)
    echo "Choose a folder outside $source." >&2
    exit 1
    ;;
esac
for part in ftplugin lsp lua plugin queries grammars; do
  rm -rf "${target:?}/$part"
done
cp -R "$source/ftplugin" "$source/lsp" "$source/lua" "$source/plugin" "$source/queries" \
  "$source/README.md" "$source/build.lua" "$source/../../LICENSE" "$target"
mkdir -p "$target/grammars/tree-sitter-common"
cp "$source/../../grammars/tree-sitter-common/indentation.h" "$target/grammars/tree-sitter-common"
for name in viewlayout viewspec; do
  mkdir -p "$target/grammars/tree-sitter-$name"
  cp -R "$source/../../grammars/tree-sitter-$name/src" "$target/grammars/tree-sitter-$name"
done
echo parser/ > "$target/.gitignore"
