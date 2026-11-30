#!/usr/bin/env bash
# Cargo Android linker wrapper — NDK clang.exe + target/sysroot.
# Usage: set CARGO_TARGET_AARCH64_LINUX_ANDROID_LINKER=scripts/ndk-aarch64-link.sh
NDK="C:/Users/aflin/AppData/Local/Android/Sdk/ndk/29.0.14206865"
CLANG="$NDK/toolchains/llvm/prebuilt/windows-x86_64/bin/clang.exe"
SYSROOT="$NDK/toolchains/llvm/prebuilt/windows-x86_64/sysroot"
exec "$CLANG" --target=aarch64-linux-android29 --sysroot="$SYSROOT" "$@"
