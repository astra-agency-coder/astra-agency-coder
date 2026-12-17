# Department repositories — one private repo per manager

Every department manager owns exactly one private GitHub repository under
`astra-agency-coder`. A manager authenticates with its own write-enabled deploy
key, which GitHub binds to that single repository, so a manager cannot read or
write any other department's repo.

| Department | Manager | Private repo | Deploy key | Verified |
|---|---|---|---|---|
| Engineering | `astra-cto` | `dept-engineering` | `astra-astra-cto` | clone + push OK |
| Marketing | `astra-cmo` | `dept-marketing` | `astra-astra-cmo` | clone + push OK |
| Business Development | `astra-cbdo` | `dept-business-development` | `astra-astra-cbdo` | clone + push OK |
| Product | `astra-cpo` | `dept-product` | `astra-astra-cpo` | clone + push OK |
| Operations | `astra-coo` | `dept-operations` | `astra-astra-coo` | clone + push OK |
| Quality | `astra-cqo` | `dept-quality` | `astra-astra-cqo` | clone + push OK |
| Research | `astra-cro` | `dept-research` | `astra-astra-cro` | clone + push OK |
| Creative | `astra-ccr` | `dept-creative` | `astra-astra-ccr` | clone + push OK |
| Security | `astra-ciso` | `dept-security` | `astra-astra-ciso` | clone + push OK |
| Analysis | `astra-cao` | `dept-analysis` | `astra-astra-cao` | clone + push OK |

## How a manager uses its repo

```
python3 ops/deptrepo.py clone astra-cto          # -> ~/.astra/work/dept-engineering
python3 ops/deptrepo.py pull  astra-cto
python3 ops/deptrepo.py save  astra-cto "message"
python3 ops/deptrepo.py ls    astra-cto
```

Each repo carries `CHARTER.md`, `README.md`, `knowledge/` and `work/`.
Durable department knowledge goes in `knowledge/`; per-agent work records go in
`work/<agent>/`.

## Key handling

- Private keys live at `~/.astra/keys/<manager>_deploy` with mode `0600` and in
  the runtime secret store as `<MANAGER>_DEPLOY_KEY`. They are never committed.
- The public half is registered on the manager's own repo only.
- To replace a key: `python3 ops/rotate_dept_keys.py --only <manager> --verify`.

## Runtime note

This image ships no `openssh-client` and no `ssh-keygen`. `ops/ssh_shim.py`
(paramiko) serves as git's SSH transport via `GIT_SSH_COMMAND`, and
`provision_access.generate_keypair` generates keys with paramiko when
`ssh-keygen` is unavailable. Both live in `ops/` and are used automatically.
