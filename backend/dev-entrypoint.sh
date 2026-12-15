#!/bin/sh
set -eu

watch_sources() {
  last_hash=""
  while true; do
    current_hash="$(find src/main -type f \( -name '*.java' -o -name '*.yml' -o -name '*.yaml' -o -name '*.properties' \) -print0 \
      | sort -z \
      | xargs -0 sha1sum \
      | sha1sum \
      | awk '{print $1}')"

    if [ "$current_hash" != "$last_hash" ]; then
      last_hash="$current_hash"
      mvn -B -q -DskipTests compile
    fi

    sleep 2
  done
}

find target -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +
mvn -B -q -DskipTests compile
watch_sources &
exec mvn -B spring-boot:run
