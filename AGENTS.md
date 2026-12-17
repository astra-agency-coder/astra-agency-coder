# AGENTS.md — AI ASTRA AGENCY

Persistent repository memory for every agent working in this repo.

## What this repository is
The **durable company state** of AI ASTRA AGENCY: company documents, agent
definitions, the internal control plane, memory, integrations and tests. The
runtime is ephemeral (idle-recycled); this repo is not. Commit often.

## Orientation — read these first
1. `company/IDENTITY.md` — who the company is and its hard constraints.
2. `company/CEO_CHARTER.md` — the CEO's authority and operating loop.
3. `company/ORG_DESIGN.md` — departments, managers, reporting chain.
4. `company/ESCALATION_POLICY.md` — what to handle alone vs escalate.
5. `ops/memory/` — decisions, lessons, playbooks, revenue, risks.

## Environment facts (verified)
- OpenHands Agent Server **v1.62.0**, SDK **1.62.0**.
- Delegation works two ways: the **`task` tool** (synchronous, nested) and
  **child conversations** (`python3 ops/astra.py spawn`).
- File-based agents live in `.agents/agents/*.md` (YAML frontmatter: `name`,
  `description`, `department`, `type`, `reports_to`, `tools`, `model`).
  `type` is one of `executive` (the CEO), `manager` (department head, owns a
  private repo) or `specialist` (created on demand by a manager).
- REST API auth: `X-Session-API-Key` from `SESSION_API_KEY` / `RUNTIME_URL`
  in `/proc/1/environ`. `ops/astra.py` handles this.
- The SDK is **not** installed locally and cannot be pip-installed (permission
  denied). Use the REST API, not `import openhands`.
- Deployments: `deliveries/ayzr-production/` holds the only current project —
  the AYZR v3 production codebase (`backend/` NestJS + Prisma, `admin_dashboard/`
  Next.js 14, `mobile_app/` Flutter, `infrastructure/` Docker Compose + Nginx).
  Nothing is deployed yet: `./up.sh` is a no-op and `ops/heal.py` has no site or
  engine checks. Wire the next deployment into `ops/astra.py:ensure_services()`
  and `up.sh` when it is ready.
  All earlier projects (company site, trading deck, AYZR v2 demo, upwork profile)
  were removed at the Owner's request; see git tag `pre-clean-20261212T222134Z`.
- Department repos: one **private** GitHub repo per department — **10 repos for
  10 managers**, each reachable only by its own manager's deploy key.
  Map: `company/departments/{repos,access}.json`.
  Tools: `ops/provision_repos.py`, `ops/provision_access.py`, `ops/deptrepo.py`.
  Isolation is verified (2026-12-12): all 10 managers could read their own repo
  and were denied every other manager's repo, 10/10 pairs.
  Write path verified end to end on `dept-security` and `dept-creative`:
  `deptrepo.py clone` → edit → `deptrepo.py save` → commit visible on GitHub.
  Requires `ssh` on PATH and `GITHUB_TOKEN_WRITE` set to the Owner PAT.

## Commands you will use
```bash
./up.sh                                # bring up the current deployment
python3 ops/astra.py status            # company + roster + tasks
python3 ops/astra.py roster            # agent list
python3 ops/astra.py hire <name> --dept <D> --reports-to <mgr> --tools a,b
python3 ops/astra.py spawn <agent> "<task>"    # run in a child conversation
python3 ops/astra.py fire <name> --reason "…"  # retire an agent
python3 ops/astra.py health            # component health (exit 1 if broken)
python3 ops/astra.py scan-secrets      # fail if a secret pattern is present
python3 ops/heal.py                    # diagnose + bounded self-repair
python3 ops/report.py owner --write    # Owner report
python3 ops/report.py board --write    # internal status board
python3 ops/tests/run_tests.py --live  # readiness tests
```

## Conventions
- **No secrets in this repo.** Run `scan-secrets` before every commit.
- Never claim a step you did not run; never fabricate results or capabilities.
- Wallet is **receive-only**; no agent holds keys or transfers funds.
- Bound retries to **3 attempts**, then change approach or escalate.
- Record durable knowledge in `ops/memory/` (or a department's `knowledge/`).
- No commercial activity until the Owner issues the first operational task.

## Verified capabilities & known limitations
| Capability | Status |
|---|---|
| Agent server + SDK v1.62.0 | Working |
| `task` tool nested delegation | Working (tested) |
| Child conversations | Working (tested) |
| File-based agents | Working (tested) |
| Session continuity across follow-ups | Working (tested) |
| GitHub **read** (identity, list repos) | Working |
| GitHub **write** (create repo, push) | Working — via `GITHUB_TOKEN_WRITE` in the secret store |
| Telegram / Gmail / Wallet | Prepared, awaiting Owner credentials |
| Durable scheduling | Must run as an OpenHands Cloud automation, not a local process |

## Department repositories (private)
Each department has its own private GitHub repository under `astra-agency-coder`.
Each holds `README.md`, `CHARTER.md`, `knowledge/` (durable department memory) and
`work/` (in-flight work). Specialists do not get their own repos; they work under
`work/<agent>/` inside their department repo.

| Manager | Private repo |
|---|---|
| `astra-cto` | `dept-engineering` |
| `astra-cmo` | `dept-marketing` |
| `astra-cbdo` | `dept-business-development` |
| `astra-cpo` | `dept-product` |
| `astra-coo` | `dept-operations` |
| `astra-cqo` | `dept-quality` |
| `astra-cro` | `dept-research` |
| `astra-ccr` | `dept-creative` |
| `astra-ciso` | `dept-security` |
| `astra-cao` | `dept-analysis` |

The binding is recorded in three places that must stay in sync: the roster
(`company/roster.json` → `agents.<manager>.repo`), the registry
(`company/departments/repos.json`), and each department's `CHARTER.md`.
`python3 ops/check_dept_repos.py` verifies all three agree and that no two
managers share a repo; run it after any roster or repo change. Provision or
refresh all repos with `python3 ops/provision_repos.py`.

## Payments (receive-only, multi-network)
Wallet addresses live in `company/finance/wallets.json` (public data, not secrets):
USDT-TRC20 (primary) `TFBEwXbB4iTyaPC2mtwu5yXSeDjEegJmE6`, USDT-BEP20 + Ethereum
`0x3321D9…d5C045`, Solana `3WqqQAa…81DwR`, Bitcoin `bc1q9ez…h2t`.
- List networks: `python3 ops/integrations/wallet.py`
- Validate all: `python3 -c "import sys;sys.path.insert(0,'ops');from integrations import wallet;print(wallet.validate_all())"`
- Verify a payment: `wallet.verify_payment(txid, amount, network)` — on-chain only.
- The company holds **no keys, signs nothing, transfers nothing, spends nothing**.
- Never treat a screenshot or chat link as payment proof.

## Scoped manager access (least privilege)
Each manager holds its OWN SSH keypair, registered as a **write-enabled deploy key on
exactly one repository** — its department repo. GitHub binds a deploy key to a single
repository, so a manager cannot read or push any other repo, and no manager ever holds
the company-wide token.

- Provision/refresh: `python3 ops/provision_access.py`
- Prove isolation: `python3 ops/provision_access.py --verify` (own repo reachable,
  every other repo denied)
- Managers work through `python3 ops/deptrepo.py {clone,pull,save,ls} <manager>`
- Private keys live only in `~/.astra/keys/` (0600) and the runtime secret store.
  They are never committed, never printed, never put in a report.

### Deploy-key recovery after a runtime recycle
The runtime filesystem is ephemeral: a recycle deletes `~/.astra/keys/` while the
deploy key stays registered on GitHub. Two rules keep manager auth working:
1. `ensure_keypair` restores the private key from the secret store
   (`<MANAGER>_DEPLOY_KEY`) **before** generating a new one. Never mint a fresh
   keypair over a registered key — it will not authenticate.
2. `register_deploy_key` is fingerprint-aware: if the registered key's material
   differs from the local public key, replace it (delete + add) instead of
   skipping by title.
3. If a private half is genuinely gone (never stored), the registered key is
   orphaned and must be rotated: `python3 ops/rotate_dept_keys.py --only <manager>
   --verify`. The `--verify` flag proves access with a real clone + push.

**This image has no openssh-client and no ssh-keygen, and there is no root to
install them.** Two shims keep the SSH path working:
- `ops/ssh_shim.py` — a paramiko `ssh` replacement wired in through
  `GIT_SSH_COMMAND` by `provision_access.ssh_env()` (auto-selected when `ssh`
  is absent).
- `provision_access.generate_keypair()` / `derived_pubkey()` — paramiko
  fallbacks used when `ssh-keygen` is absent.
Do not add an apt install step for openssh-client; it fails here.

## Git
- Canonical private company repo: `astra-agency-coder/ai-astra-agency` (branch `master`).
- Public profile repo: `astra-agency-coder/astra-agency-coder` (branch `main`).
- Push with `bash ops/gitpush.sh <remote> <branch>` — it uses an ephemeral credential
  helper so the token is never written to `.git/config`.
- Git identity for agent commits: `AI ASTRA AGENCY <agents@astra-agency.dev>`.
- Add `Co-authored-by: openhands <openhands@all-hands.dev>` to commits.
