#!/bin/sh
set -eu

collector=https://faro-collector-test.grafana.net
docker run --detach --name web-smoke --platform "$PLATFORM" \
  --publish 127.0.0.1::80 \
  --env VITE_API_URL=https://api.example.test \
  --env VITE_OIDC_ISSUER=https://identity.example.test \
  --env VITE_FARO_URL="$collector/collect/test" \
  "$IMAGE_REF"
trap 'docker logs web-smoke; docker rm --force web-smoke' EXIT
port=$(docker port web-smoke 80/tcp | awk -F: '{print $NF}')
url="http://127.0.0.1:$port"
curl --fail --retry 10 --retry-connrefused --retry-delay 1 "$url/" > /dev/null
curl --fail --silent "$url/config.json" | jq -e '.VITE_API_URL == "https://api.example.test"'

curl --fail --silent "$url/config.json" | jq -e --arg url "$collector/collect/test" '.VITE_FARO_URL == $url'
curl --fail --silent --head "$url/" | grep -i '^content-security-policy:' | grep -F "$collector;"

version=$(curl --fail --silent --show-error "$url/version.json" | jq -er '.version | strings')
[ -n "$version" ]
# Published builds are pulled by digest. Local PR images have no version label.
case "$IMAGE_REF" in
  *@sha256:*)
    expected=$(docker inspect --format '{{ index .Config.Labels "org.opencontainers.image.version" }}' web-smoke)
    ;;
  *)
    expected=$(jq -er '.version' package.json)
    ;;
esac
if [ "$version" != "$expected" ]; then
  echo "Served version '$version' does not match expected version '$expected'" >&2
  exit 1
fi

curl --fail --silent "$url/transactions" > /dev/null
[ "$(docker exec web-smoke id -u)" != '0' ]
