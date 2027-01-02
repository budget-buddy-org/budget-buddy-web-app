#!/bin/sh
set -e

# Allow only the Grafana Cloud collector origin in CSP, without the app key.
FARO_ORIGIN=$(printf '%s' "$VITE_FARO_URL" | tr '\n' ' ' | sed -nE 's|^(https://faro-collector-[a-z0-9-]+\.grafana\.net)/collect/[a-zA-Z0-9_-]+$|\1|p')
if [ -z "$FARO_ORIGIN" ]; then VITE_FARO_URL=; fi
export VITE_FARO_URL FARO_ORIGIN

envsubst '$VITE_API_URL $VITE_OIDC_ISSUER $VITE_OIDC_CLIENT_ID $VITE_OIDC_SCOPES $VITE_OIDC_USER_MANAGEMENT_URL $VITE_FARO_URL' \
  < /usr/share/nginx/html/config.json.template \
  > /usr/share/nginx/html/config.json

# Build the Content-Security-Policy header with runtime-resolved OIDC issuer.
envsubst '$VITE_API_URL $VITE_OIDC_ISSUER $FARO_ORIGIN' \
  < /etc/nginx/snippets/security-headers.conf.template \
  > /etc/nginx/snippets/security-headers.conf

# Execute the original command
exec "$@"
