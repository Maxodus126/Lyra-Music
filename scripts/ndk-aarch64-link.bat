@echo off
setlocal
set "NDK=C:\Users\aflin\AppData\Local\Android\Sdk\ndk\29.0.14206865"
set "CLANG=%NDK%\toolchains\llvm\prebuilt\windows-x86_64\bin\clang.exe"
set "SYSROOT=%NDK%\toolchains\llvm\prebuilt\windows-x86_64\sysroot"
"%CLANG%" --target=aarch64-linux-android29 --sysroot="%SYSROOT%" %*
exit /b %errorlevel%
