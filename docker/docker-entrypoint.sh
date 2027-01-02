#!/bin/sh
set -e

# Only the validated, fixed upstream goes into nginx. Browsers use the same origin.
collector=$(printf '%s' "$VITE_FARO_URL" | tr '\n' ' ' | sed -nE '/^https:\/\/faro-collector-[a-z0-9-]+\.grafana\.net\/collect\/[a-zA-Z0-9_-]+$/p')
printf 'set $faro_url "%s";\n' "$collector" > /etc/nginx/snippets/faro.conf
export VITE_FARO_URL=${collector:+/faro}

envsubst '$VITE_API_URL $VITE_OIDC_ISSUER $VITE_OIDC_CLIENT_ID $VITE_OIDC_SCOPES $VITE_OIDC_USER_MANAGEMENT_URL $VITE_FARO_URL' \
  < /usr/share/nginx/html/config.json.template \
  > /usr/share/nginx/html/config.json

# Build the Content-Security-Policy header with runtime-resolved OIDC issuer.
envsubst '$VITE_API_URL $VITE_OIDC_ISSUER' \
  < /etc/nginx/snippets/security-headers.conf.template \
  > /etc/nginx/snippets/security-headers.conf

# Execute the original command
exec "$@"
