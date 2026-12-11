# Use with: source tools/android-env.sh
# Points this shell at the Android tools in C:\Users\<you>\android-dev (not on the system path).
export ANDROID_DEV="$HOME/android-dev"
export JAVA_HOME="$(cygpath -w "$(ls -d "$ANDROID_DEV"/jdk/jdk-17* | tail -1)")"
export ANDROID_HOME="$(cygpath -w "$ANDROID_DEV/sdk")"
export ANDROID_AVD_HOME="$(cygpath -w "$ANDROID_DEV/avd")"
export PATH="$ANDROID_DEV/sdk/platform-tools:$ANDROID_DEV/sdk/emulator:$ANDROID_DEV/sdk/cmdline-tools/latest/bin:$(ls -d "$ANDROID_DEV"/gradle/gradle-* | tail -1)/bin:$PATH"
