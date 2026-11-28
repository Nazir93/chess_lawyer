# Firewall

Allow inbound:

- TCP 80 (HTTP → Caddy ACME / redirect)
- TCP 443 (HTTPS)
- TCP 22 (SSH; preferably from admin IPs)

Deny everything else on the public interface. Postgres, Valkey, GlitchTip, and backup tooling listen only on the Docker internal network.
