#!/usr/bin/env bash
# Build lại máy chạy C# (cần .NET SDK 10). Chỉ cần chạy khi sửa thư mục csharp/.
set -euo pipefail
cd "$(dirname "$0")/.."
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
dotnet publish csharp/Runner -c Release -o "$out"
rm -rf public/csharp/_framework
cp -r "$out/wwwroot/_framework" public/csharp/
chmod -R a-x+X public/csharp
