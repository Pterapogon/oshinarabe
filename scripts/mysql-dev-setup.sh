#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077

if [ ! -f .env ]; then
  app_password=$(openssl rand -hex 24)
  root_password=$(openssl rand -hex 24)
  (set -C; printf 'MYSQL_PASSWORD=%s\nMYSQL_ROOT_PASSWORD=%s\n' "$app_password" "$root_password" > .env)
fi

if [ ! -d .mysql-tls ]; then
  temporary_dir=$(mktemp -d .mysql-tls.XXXXXX)
  trap 'rm -rf "$temporary_dir"' EXIT
  cat > "$temporary_dir/openssl.cnf" <<'EOF'
[req]
distinguished_name = subject
x509_extensions = extensions
prompt = no

[subject]
CN = db

[extensions]
basicConstraints = critical, CA:TRUE
subjectAltName = DNS:db,DNS:localhost,IP:127.0.0.1
EOF
  openssl req -new -newkey rsa:3072 -nodes -x509 -days 365 -sha256 \
    -config "$temporary_dir/openssl.cnf" \
    -keyout "$temporary_dir/server-key.pem" -out "$temporary_dir/server-cert.pem"
  rm "$temporary_dir/openssl.cnf"
  # The directory is private on the host. MySQL reads the key via a single-file mount.
  chmod 644 "$temporary_dir/server-key.pem" "$temporary_dir/server-cert.pem"
  mv "$temporary_dir" .mysql-tls
fi
