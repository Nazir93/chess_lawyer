# Secrets (SOPS + age)

Encrypted env files for staging and production live here. Plain secrets never enter git.

## Layout

- `staging.sops.env` — encrypted staging secrets (created once age keys exist)
- `production.sops.env` — encrypted production secrets
- `*.sops.env` are committed; decrypted values stay on the machine or in CI

`.gitignore` already keeps plaintext `*.env` out and allows `*.sops.env`.

## Keys (three age recipients)

Per spec 0001: project owner, environment server, and CI. Create keys with `age-keygen`, put public keys in `.sops.yaml` at the repo root, keep private keys out of the repo.

## Local decrypt (once keys exist)

```bash
sops -d infra/secrets/staging.sops.env > /tmp/staging.env
```

Until real keys are issued, this directory holds the layout only. CI still blocks accidental plaintext via gitleaks and `.gitignore`.
