#!/usr/bin/env bash
# Lyra Android build environment — NDK clang/bindgen setup.
# Usage: source scripts/android-build-env.sh  (from lyra/ root)
NDK="C:/Users/aflin/AppData/Local/Android/Sdk/ndk/29.0.14206865"
BIN="$NDK/toolchains/llvm/prebuilt/windows-x86_64/bin"
SR="$NDK/toolchains/llvm/prebuilt/windows-x86_64/sysroot"
INC="$NDK/toolchains/llvm/prebuilt/windows-x86_64/lib/clang/21/include"

export JAVA_HOME="/c/Program Files/Java/jdk-25.0.5.1"
export ANDROID_HOME="C:/Users/aflin/AppData/Local/Android/Sdk"
export PATH="$JAVA_HOME/bin:$BIN:$PATH"

# cc-rs + bindgen
export CC_aarch64_linux_android="$BIN/clang.exe"
export AR_aarch64_linux_android="$BIN/llvm-ar.exe"
export CFLAGS_aarch64_linux_android="--target=aarch64-linux-android29 --sysroot=$SR"
export BINDGEN_EXTRA_CLANG_ARGS="--target=aarch64-linux-android --sysroot=$SR -isystem $INC -I$SR/usr/include/aarch64-linux-android"
export LIBCLANG_PATH="$BIN"
