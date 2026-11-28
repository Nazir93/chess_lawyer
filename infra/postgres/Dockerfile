# PostgreSQL 17 with pinned wal-g (spec 0031 AC-1).
FROM postgres:17-bookworm

ARG WALG_VERSION=v3.0.5

USER root
RUN set -eux; \
  apt-get update; \
  apt-get install -y --no-install-recommends ca-certificates curl; \
  arch="$(dpkg --print-architecture)"; \
  case "$arch" in \
    amd64) walg_arch=amd64 ;; \
    arm64) walg_arch=aarch64 ;; \
    *) echo "unsupported arch: $arch" >&2; exit 1 ;; \
  esac; \
  curl -fsSL -o /tmp/wal-g.tar.gz \
    "https://github.com/wal-g/wal-g/releases/download/${WALG_VERSION}/wal-g-pg-ubuntu-20.04-${walg_arch}.tar.gz"; \
  tar -xzf /tmp/wal-g.tar.gz -C /usr/local/bin; \
  if [ -f /usr/local/bin/wal-g-pg-ubuntu-20.04-${walg_arch} ]; then \
    mv /usr/local/bin/wal-g-pg-ubuntu-20.04-${walg_arch} /usr/local/bin/wal-g; \
  fi; \
  chmod +x /usr/local/bin/wal-g; \
  rm -f /tmp/wal-g.tar.gz; \
  # Keep curl for Uptime Kuma push from backup-cron.sh (AC-2).
  rm -rf /var/lib/apt/lists/*

COPY postgresql-walg.conf /etc/postgresql/conf.d/walg.conf
COPY docker-entrypoint-walg.sh /docker-entrypoint-initdb.d/00-walg.sh
RUN chmod +x /docker-entrypoint-initdb.d/00-walg.sh
# Keep default root user so the official entrypoint can init PGDATA, then drop privileges.
