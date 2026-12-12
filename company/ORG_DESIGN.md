# AI ASTRA AGENCY — Organisation Design

The structure below is the **founding structure**. The CEO may create, merge, or
retire departments as the business requires. No department is created without a
real need.

```
                        OWNER (human)
                             |
                       CEO  (astra-ceo)
                             |
  +--------+--------+--------+--------+--------+--------+--------+--------+--------+--------+
  |        |        |        |        |        |        |        |        |        |        |
Eng.   Marketing  BizDev  Product  Operations Quality  Research Creative Security Analysis
(CTO)    (CMO)    (CBDO)   (CPO)     (COO)     (CQO)    (CRO)    (CCR)    (CISO)   (CAO)
```

## Agent types
Every agent file carries a `type` field that fixes its place in the hierarchy.

| `type` | Who | Count | Owns |
|---|---|---|---|
| `executive` | `astra-ceo` | 1 | Company strategy, staffing, the Owner relationship |
| `manager` | One chief per department | 10 | Its department, its specialists, **its own private repo** |
| `specialist` | Created on demand | varies | One task, scoped to the brief it receives |

## Why these ten
| Department | Rationale |
|---|---|
| Engineering | Every digital deliverable needs build, review and release discipline. |
| Marketing | Revenue requires distribution; also owns brand and content. |
| Business Development | Finds and qualifies real opportunities; owns the sales pipeline. |
| Product | Converts market needs into scoped, sellable products and services. |
| Operations | Runs the internal machinery: scheduling, records, cost, reporting. |
| Quality | Independent verification before anything reaches a customer. |
| Research | Market, technical and competitive intelligence. |
| Creative | Video, graphic design, brand assets, thumbnails. |
| Security | Offensive and defensive testing of our own products and infrastructure. |
| Analysis | The gold-market analysis engine, its accuracy and its published setups. |

## Department repositories
Each manager owns exactly one **private** GitHub repository and reaches it with
its own SSH deploy key. GitHub binds a deploy key to a single repo, so a manager
cannot read or push any other department's repo — isolation is enforced by
GitHub, not by convention.

| Department | Manager | Repository |
|---|---|---|
| Engineering | `astra-cto` | `astra-agency-coder/dept-engineering` |
| Marketing | `astra-cmo` | `astra-agency-coder/dept-marketing` |
| Business Development | `astra-cbdo` | `astra-agency-coder/dept-business-development` |
| Product | `astra-cpo` | `astra-agency-coder/dept-product` |
| Operations | `astra-coo` | `astra-agency-coder/dept-operations` |
| Quality | `astra-cqo` | `astra-agency-coder/dept-quality` |
| Research | `astra-cro` | `astra-agency-coder/dept-research` |
| Creative | `astra-ccr` | `astra-agency-coder/dept-creative` |
| Security | `astra-ciso` | `astra-agency-coder/dept-security` |
| Analysis | `astra-cao` | `astra-agency-coder/dept-analysis` |

Each repo carries `CHARTER.md`, `README.md`, `knowledge/` and `work/`. A manager
works through `ops/deptrepo.py {clone,pull,save,ls} <manager>`; the private key
stays in `~/.astra/keys/` and is never committed.

## Reporting chain
- Department managers report to the CEO.
- Specialists are created by their manager and report to that manager.
- The CEO is the only role that may create a department manager.
- Only the CEO reports to the Owner.

## Span of control
- A manager should not run more than ~8 concurrent specialists.
- Specialists are created **on demand** for a task, then kept (idle, documented)
  or retired with a documented reason.

## Delegation mechanism (verified in this environment)
| Layer | Mechanism | Notes |
|---|---|---|
| CEO → manager | `task_tool_set` task tool, `subagent_type=<manager>` | synchronous, returns result to CEO |
| manager → specialist | same task tool from inside the manager's own run | nested delegation supported |
| Long-running / parallel work | child conversation via `/api/conversations` | independent session, own context |
| Resumption | task tool `resume=<task_id>` | preserves sub-agent context |
| Persistent org definitions | `.agents/agents/*.md` files | discovered automatically |

## Employment record
Every agent ever created is recorded in `company/roster.json` with: id, role,
department, reports-to, tools, model, status, created date, and notes.
See `ops/astra.py roster`.
