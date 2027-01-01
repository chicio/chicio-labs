export const meta = {
    name: 'workflow',
    description: 'Build an Approved Plan Wave by Wave: parallel Work Units with Unit Reviews, then Full Checks and an Integration Review',
    whenToUse: 'Dispatched by the /chicio-labs-sdlc:sdlc skill after the Human Gate; never started on its own.',
    phases: [
        { title: 'Work Units', detail: 'implement ⇄ Unit Review per Work Unit, Wave by Wave' },
        { title: 'Merge', detail: 'merge the Work Unit branches of a parallel Wave into the feature branch' },
        { title: 'Integration', detail: 'Full Checks, Integration Review and live QA on everything combined' },
    ],
}

const A = typeof args === 'string' ? JSON.parse(args) : args
// BEGIN generated delivery contracts
const DELIVERY = {
    "plugin": "chicio-labs-sdlc",
    "roles": {
        "exploration": "explorer",
        "diagnosis": "bug-investigator",
        "implementation": "implementer",
        "unitReview": "code-reviewer",
        "integrationReview": "code-reviewer",
        "validation": "gate-runner",
        "visualReview": "e2e-sentinel"
    },
    "limits": {
        "unitRounds": 2,
        "integrationRounds": 2,
        "parallelUnits": 3
    },
    "mutation": {
        "script": "test:mutation"
    },
    "unitChecks": {
        "lint": "lint",
        "validateArchitecture": "validate-architecture",
        "typecheck": "typecheck",
        "testRun": "test:run"
    },
    "integrationChecks": {
        "knip": "knip",
        "build": "build"
    },
    "uiChecks": {
        "testE2e": "test:e2e"
    }
}
const IMPLEMENT_SCHEMA = {
    "type": "object",
    "properties": {
        "knowledgeCandidates": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "observation": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 8192
                    },
                    "evidence": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 8192
                    }
                },
                "required": [
                    "observation",
                    "evidence"
                ],
                "additionalProperties": false
            },
            "description": "Sanitized durable findings. Return [] when there are none. Never include secrets or transcripts."
        },
        "status": {
            "type": "string",
            "enum": [
                "done",
                "blocked"
            ]
        },
        "baseSha": {
            "type": "string",
            "description": "HEAD of the branch you worked on, recorded before your first commit"
        },
        "summary": {
            "type": "string"
        },
        "commits": {
            "type": "array",
            "items": {
                "type": "string"
            }
        },
        "unitChecks": {
            "type": "object",
            "properties": {
                "lint": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                },
                "validateArchitecture": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                },
                "typecheck": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                },
                "testRun": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                }
            },
            "required": [
                "lint",
                "validateArchitecture",
                "typecheck",
                "testRun"
            ]
        },
        "checksOutput": {
            "type": "string",
            "description": "the tail of each check run, real output"
        },
        "mutation": {
            "type": "object",
            "description": "the report of `npm run test:mutation -- --changed <baseSha>` over the lines you changed; not a check",
            "properties": {
                "status": {
                    "type": "string",
                    "enum": [
                        "ran",
                        "skipped",
                        "error"
                    ],
                    "description": "error is never reported as skipped"
                },
                "reason": {
                    "type": "string",
                    "description": "the runner's reason for skipped or error; empty after a run"
                },
                "survivors": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "id": {
                                "type": "string",
                                "description": "the runner's id for the Surviving Mutant: M1, M2, …"
                            },
                            "file": {
                                "type": "string"
                            },
                            "line": {
                                "type": "integer"
                            },
                            "mutator": {
                                "type": "string"
                            },
                            "replacement": {
                                "type": "string"
                            },
                            "outcome": {
                                "type": "string",
                                "enum": [
                                    "survived",
                                    "no coverage",
                                    "timeout"
                                ],
                                "description": "the runner's suffix: none is survived, ' (no coverage)' is no coverage, ' (timeout)' is timeout (labelled like any other; killed with no new test when the mutant makes the code loop forever)"
                            },
                            "label": {
                                "type": "string",
                                "enum": [
                                    "killed",
                                    "equivalent",
                                    "accepted"
                                ],
                                "description": "killed: a new test kills it, confirmed by re-running; equivalent: no observable behaviour changes; accepted: behaviour not worth a test, never on behaviour the Approved Plan specifies"
                            },
                            "reason": {
                                "type": "string",
                                "description": "the test that kills it, or why it is equivalent or accepted"
                            },
                            "supersedes": {
                                "type": "string",
                                "description": "only when this entry restates a Surviving Mutant from an earlier round under a new label: that round and id, e.g. \"implement M2\""
                            }
                        },
                        "required": [
                            "id",
                            "file",
                            "line",
                            "mutator",
                            "label",
                            "reason"
                        ]
                    },
                    "description": "every Surviving Mutant, labelled"
                }
            },
            "required": [
                "status",
                "survivors"
            ]
        },
        "blockers": {
            "type": "array",
            "items": {
                "type": "string"
            },
            "description": "why you stopped, e.g. a file you do not own"
        },
        "uncertainties": {
            "type": "array",
            "items": {
                "type": "string"
            }
        }
    },
    "required": [
        "knowledgeCandidates",
        "status",
        "baseSha",
        "summary",
        "commits",
        "unitChecks",
        "checksOutput",
        "mutation",
        "blockers"
    ]
}
const FIX_SCHEMA = {
    "type": "object",
    "properties": {
        "knowledgeCandidates": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "observation": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 8192
                    },
                    "evidence": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 8192
                    }
                },
                "required": [
                    "observation",
                    "evidence"
                ],
                "additionalProperties": false
            },
            "description": "Sanitized durable findings. Return [] when there are none. Never include secrets or transcripts."
        },
        "status": {
            "type": "string",
            "enum": [
                "done",
                "blocked"
            ]
        },
        "resolutions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "id": {
                        "type": "string"
                    },
                    "outcome": {
                        "type": "string",
                        "enum": [
                            "fixed",
                            "rebutted"
                        ]
                    },
                    "note": {
                        "type": "string"
                    }
                },
                "required": [
                    "id",
                    "outcome",
                    "note"
                ]
            }
        },
        "commits": {
            "type": "array",
            "items": {
                "type": "string"
            }
        },
        "unitChecks": {
            "type": "object",
            "properties": {
                "lint": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                },
                "validateArchitecture": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                },
                "typecheck": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                },
                "testRun": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                }
            },
            "required": [
                "lint",
                "validateArchitecture",
                "typecheck",
                "testRun"
            ]
        },
        "checksOutput": {
            "type": "string"
        },
        "mutation": {
            "type": "object",
            "description": "the report of `npm run test:mutation -- --changed <baseSha>` over the lines you changed; not a check",
            "properties": {
                "status": {
                    "type": "string",
                    "enum": [
                        "ran",
                        "skipped",
                        "error"
                    ],
                    "description": "error is never reported as skipped"
                },
                "reason": {
                    "type": "string",
                    "description": "the runner's reason for skipped or error; empty after a run"
                },
                "survivors": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "id": {
                                "type": "string",
                                "description": "the runner's id for the Surviving Mutant: M1, M2, …"
                            },
                            "file": {
                                "type": "string"
                            },
                            "line": {
                                "type": "integer"
                            },
                            "mutator": {
                                "type": "string"
                            },
                            "replacement": {
                                "type": "string"
                            },
                            "outcome": {
                                "type": "string",
                                "enum": [
                                    "survived",
                                    "no coverage",
                                    "timeout"
                                ],
                                "description": "the runner's suffix: none is survived, ' (no coverage)' is no coverage, ' (timeout)' is timeout (labelled like any other; killed with no new test when the mutant makes the code loop forever)"
                            },
                            "label": {
                                "type": "string",
                                "enum": [
                                    "killed",
                                    "equivalent",
                                    "accepted"
                                ],
                                "description": "killed: a new test kills it, confirmed by re-running; equivalent: no observable behaviour changes; accepted: behaviour not worth a test, never on behaviour the Approved Plan specifies"
                            },
                            "reason": {
                                "type": "string",
                                "description": "the test that kills it, or why it is equivalent or accepted"
                            },
                            "supersedes": {
                                "type": "string",
                                "description": "only when this entry restates a Surviving Mutant from an earlier round under a new label: that round and id, e.g. \"implement M2\""
                            }
                        },
                        "required": [
                            "id",
                            "file",
                            "line",
                            "mutator",
                            "label",
                            "reason"
                        ]
                    },
                    "description": "every Surviving Mutant, labelled"
                }
            },
            "required": [
                "status",
                "survivors"
            ]
        },
        "blockers": {
            "type": "array",
            "items": {
                "type": "string"
            }
        }
    },
    "required": [
        "knowledgeCandidates",
        "status",
        "resolutions",
        "commits",
        "unitChecks",
        "checksOutput",
        "mutation",
        "blockers"
    ]
}
const REVIEW_SCHEMA = {
    "type": "object",
    "properties": {
        "knowledgeCandidates": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "observation": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 8192
                    },
                    "evidence": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 8192
                    }
                },
                "required": [
                    "observation",
                    "evidence"
                ],
                "additionalProperties": false
            },
            "description": "Sanitized durable findings. Return [] when there are none. Never include secrets or transcripts."
        },
        "verdict": {
            "type": "string",
            "enum": [
                "PASS",
                "CHANGES_REQUIRED"
            ]
        },
        "blocking": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "id": {
                        "type": "string",
                        "description": "B1, B2, …; keep the same id for the same finding across rounds"
                    },
                    "file": {
                        "type": "string"
                    },
                    "summary": {
                        "type": "string"
                    },
                    "direction": {
                        "type": "string"
                    }
                },
                "required": [
                    "id",
                    "summary",
                    "direction"
                ]
            },
            "description": "only the findings still open after this round: empty on a PASS. A finding fixed or withdrawn is not listed here; put its ruling in nonBlocking if it is worth keeping"
        },
        "nonBlocking": {
            "type": "array",
            "items": {
                "type": "string"
            }
        },
        "rebuttalDecisions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "id": {
                        "type": "string"
                    },
                    "decision": {
                        "type": "string",
                        "enum": [
                            "withdraw",
                            "reassert"
                        ]
                    },
                    "reason": {
                        "type": "string"
                    }
                },
                "required": [
                    "id",
                    "decision",
                    "reason"
                ]
            }
        }
    },
    "required": [
        "knowledgeCandidates",
        "verdict",
        "blocking",
        "nonBlocking",
        "rebuttalDecisions"
    ]
}
const GATE_SCHEMA = {
    "type": "object",
    "properties": {
        "knowledgeCandidates": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "observation": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 8192
                    },
                    "evidence": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 8192
                    }
                },
                "required": [
                    "observation",
                    "evidence"
                ],
                "additionalProperties": false
            },
            "description": "Sanitized durable findings. Return [] when there are none. Never include secrets or transcripts."
        },
        "verdict": {
            "type": "string",
            "enum": [
                "GREEN",
                "RED",
                "ENVIRONMENT"
            ]
        },
        "checks": {
            "type": "object",
            "properties": {
                "lint": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                },
                "validateArchitecture": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                },
                "typecheck": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                },
                "testRun": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                },
                "knip": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                },
                "build": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                },
                "testE2e": {
                    "type": "string",
                    "enum": [
                        "pass",
                        "fail",
                        "skipped",
                        "unavailable"
                    ]
                }
            },
            "required": [
                "lint",
                "validateArchitecture",
                "typecheck",
                "testRun",
                "knip",
                "build",
                "testE2e"
            ]
        },
        "touchesUi": {
            "type": "boolean"
        },
        "failures": {
            "type": "string",
            "description": "per failing check: the file/test/rule and a 5–20 line excerpt"
        },
        "environment": {
            "type": "string"
        },
        "incompleteTasks": {
            "type": "array",
            "items": {
                "type": "string"
            },
            "description": "Unfinished tasks with check ID, scope, cause and retry command. Empty only for complete evidence."
        }
    },
    "required": [
        "knowledgeCandidates",
        "verdict",
        "checks",
        "touchesUi",
        "failures",
        "environment",
        "incompleteTasks"
    ]
}
const SENTINEL_SCHEMA = {
    "type": "object",
    "properties": {
        "knowledgeCandidates": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "observation": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 8192
                    },
                    "evidence": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 8192
                    }
                },
                "required": [
                    "observation",
                    "evidence"
                ],
                "additionalProperties": false
            },
            "description": "Sanitized durable findings. Return [] when there are none. Never include secrets or transcripts."
        },
        "verdict": {
            "type": "string",
            "enum": [
                "PASS",
                "FAIL",
                "SETUP_ISSUE"
            ]
        },
        "blocking": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "id": {
                        "type": "string",
                        "description": "B1, B2, …; keep the same id for the same finding across rounds"
                    },
                    "file": {
                        "type": "string"
                    },
                    "summary": {
                        "type": "string"
                    },
                    "direction": {
                        "type": "string"
                    }
                },
                "required": [
                    "id",
                    "summary",
                    "direction"
                ]
            }
        },
        "nonBlocking": {
            "type": "array",
            "items": {
                "type": "string"
            }
        }
    },
    "required": [
        "knowledgeCandidates",
        "verdict",
        "blocking",
        "nonBlocking"
    ]
}
// END generated delivery contracts

const MAX_WAVE = DELIVERY.limits.parallelUnits
const maxUnitRounds = A.maxUnitRounds ?? DELIVERY.limits.unitRounds
const maxIntegrationRounds = A.maxIntegrationRounds ?? DELIVERY.limits.integrationRounds
if (![maxUnitRounds, maxIntegrationRounds].every(n => Number.isSafeInteger(n) && n > 0)) {
    throw new Error('Review budgets must be positive integers')
}
const resolutions = A.resolutions || {}

function agentType(responsibility) {
    return DELIVERY.plugin + ':' + DELIVERY.roles[responsibility]
}

function missingChecks(keys, outcomes) {
    return keys.some(key => !outcomes?.[key] || ['skipped', 'unavailable'].includes(outcomes[key]))
}

function completed(result) {
    return result.status === 'converged' || result.status === 'accepted-with-exceptions'
}

function accepted(decision) {
    return decision?.action === 'accept' && decision.note?.trim()
}

function collectCandidates(record, result, agentName) {
    for (const candidate of result?.knowledgeCandidates ?? []) {
        if (typeof candidate?.observation === 'string' && typeof candidate.evidence === 'string') {
            record.knowledgeCandidates.push({
                observation: candidate.observation,
                evidence: candidate.evidence,
                origin: { harness: 'claude-code', agent: agentName },
            })
        }
    }
}

const MERGE_SCHEMA = {
    type: 'object',
    properties: {
        merged: { type: 'array', items: { type: 'string' } },
        conflicts: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    files: { type: 'array', items: { type: 'string' } },
                    reason: { type: 'string' },
                },
                required: ['id', 'files', 'reason'],
            },
        },
        installed: { type: 'boolean', description: 'whether you re-ran npm install after merging' },
    },
    required: ['merged', 'conflicts', 'installed'],
}

function waves(units) {
    const ids = new Set(units.map(u => u.id))
    if (!units.length || ids.size !== units.length || units.some(u => typeof u.id !== 'string' || !u.id.trim() || u.id === 'integration')) {
        throw new Error('Expected nonempty Work Unit Graph with unique identifiers distinct from integration')
    }
    const done = new Set()
    const left = units.slice()
    const result = []
    while (left.length) {
        const ready = left.filter((u) => (u.dependsOn || []).every((d) => done.has(d)))
        if (!ready.length) {
            throw new Error(`Work Unit Graph has a cycle or an unknown dependency among: ${left.map((u) => u.id).join(', ')}`)
        }
        if (ready.length > MAX_WAVE) {
            throw new Error(`Wave of ${ready.length} Work Units exceeds the cap of ${MAX_WAVE}: split the plan into two PRs`)
        }
        result.push(ready)
        ready.forEach((u) => {
            done.add(u.id)
            left.splice(left.indexOf(u), 1)
        })
    }
    return result
}

const context = [
    `Approved Plan (already approved by Fabrizio at the Human Gate; do NOT reopen it): ${A.planFile}`,
    A.explorationFile ? `Exploration report: ${A.explorationFile}` : '',
    A.docs && A.docs.length ? `Glossary / ADRs agreed for this change (use their terms): ${A.docs.join(', ')}` : '',
    `Repository (the pipeline worktree): ${A.repoRoot}`,
    `Unit Check commands: ${JSON.stringify(DELIVERY.unitChecks)}. Full Checks also include ${JSON.stringify(DELIVERY.integrationChecks)} and for UI, routes or flows ${JSON.stringify(DELIVERY.uiChecks)}. Use npm run for each command. Report unavailable checks explicitly.`,
    `Feature branch: ${A.featureBranch} · base: ${A.baseBranch || 'main'} · mode: ${A.mode || 'feature'}`,
].filter(Boolean).join('\n')

function worktreeOf(unit) {
    return `${A.repoRoot}/.claude/worktrees/${A.slug}-${unit.id.toLowerCase()}`
}

function branchOf(unit) {
    return `wu/${A.slug}/${unit.id.toLowerCase()}`
}

function unitHeader(unit, isolated) {
    const where = isolated
        ? `Location: its OWN worktree at ${worktreeOf(unit)} on branch ${branchOf(unit)}, based on ${A.featureBranch}. ` +
          'Other Work Units are being built in parallel in their own worktrees; never touch the shared tree.'
        : `Location: the shared tree at ${A.repoRoot}, on ${A.featureBranch}.`
    return [
        context,
        '',
        `Work Unit ${unit.id}: ${unit.title}`,
        `Owns (touch only these and their co-located tests): ${(unit.owns || []).join(', ')}`,
        `Depends on (already merged into ${A.featureBranch}): ${(unit.dependsOn || []).join(', ') || 'none'}`,
        where,
    ].join('\n')
}

function listFindings(findings) {
    return findings.map((f) => `${f.id}. ${f.file ? f.file + ' — ' : ''}${f.summary}\n   Direction: ${f.direction}`).join('\n')
}

function describeMutation(mutation) {
    const head = `Mutation testing: ${mutation.status}${mutation.reason ? ` (${mutation.reason})` : ''}`
    if (!mutation.survivors.length) {
        return `${head}, no Surviving Mutants`
    }
    return [
        `${head}, ${mutation.survivors.length} Surviving Mutant(s), labelled by the implementer:`,
        ...mutation.survivors.map(
            (m) => `${m.id} ${m.file}:${m.line} ${m.mutator}${m.replacement ? ` → ${m.replacement}` : ''}` +
                `${m.outcome && m.outcome !== 'survived' ? ` (${m.outcome})` : ''}: ` +
                `${m.label}, ${m.reason}${m.supersedes ? ` (restates ${m.supersedes})` : ''}`,
        ),
    ].join('\n')
}

function describeMutationRounds(rounds) {
    if (!rounds || !rounds.length) {
        return 'Mutation testing: no report'
    }
    return rounds.map((r) => `[${r.round}] ${describeMutation(r)}`).join('\n')
}

const RESTATE =
    'A `--changed` run reports only this round\'s delta. If this round relabelled a Surviving Mutant from an ' +
    'earlier round (for example an accepted one a test-only change now kills, which the run reports as skipped), ' +
    'restate it in `mutation.survivors` with its new label and `supersedes` set to that round and id.'

// The verdict decides: a PASS leaves nothing open, even when the reviewer kept a finding it ruled resolved in
// `blocking` to put the ruling on record.
function reviewOpen(review, rebutted) {
    const reasserted = (review.rebuttalDecisions || []).filter((d) => d.decision === 'reassert')
    const withdrawn = new Set((review.rebuttalDecisions || []).filter((d) => d.decision === 'withdraw').map((d) => d.id))
    const blocking = review.verdict === 'PASS' ? [] : review.blocking.filter((f) => !withdrawn.has(f.id))
    return { blocking, reasserted: reasserted.filter((d) => rebutted.includes(d.id)) }
}

async function runUnit(unit, isolated) {
    const header = unitHeader(unit, isolated)
    const label = (step) => `${unit.id}:${step}`
    const record = { knowledgeCandidates: [], id: unit.id, title: unit.title, status: 'converged', rounds: 0, commits: [], blocking: [], nonBlocking: [] }
    const firstRound = isolated
        ? `First create the worktree: \`git worktree add ${worktreeOf(unit)} -b ${branchOf(unit)} ${A.featureBranch}\`, ` +
          'then `npm install` inside it, then record `git rev-parse HEAD` there as baseSha.'
        : 'Record `git rev-parse HEAD` as baseSha before your first commit.'
    const mutationStep = 'After the Unit Checks, mutation-test your changed lines: ' +
        '`npm run ' + DELIVERY.mutation.script + ' -- --changed <baseSha>` (not a check). Label every Surviving Mutant killed, equivalent ' +
        'or accepted, with a reason, and report it as `mutation`.'
    const fixMode = A.mode === 'fix'
        ? 'This is a bug fix: strict red-green. Write the failing regression test first, confirm it fails, then fix.'
        : ''

    const impl = await agent(
        [header, '', firstRound, fixMode, 'Implement this Work Unit, micro-commit per logical step, and pass the Unit Checks.', mutationStep]
            .filter(Boolean).join('\n'),
        { agentType: agentType('implementation'), label: label('implement'), phase: 'Work Units', schema: IMPLEMENT_SCHEMA },
    )
    collectCandidates(record, impl, DELIVERY.roles.implementation)
    if (!impl) {
        return { ...record, status: 'failed', note: 'implementer returned nothing' }
    }
    record.commits.push(...impl.commits)
    record.mutationRounds = [{ round: 'implement', ...impl.mutation }]
    if (impl.status === 'blocked') {
        return { ...record, status: 'blocked', blockers: impl.blockers }
    }
    if (missingChecks(Object.keys(DELIVERY.unitChecks), impl.unitChecks)) {
        return { ...record, status: 'blocked', blockers: ['Unit Checks unavailable'] }
    }
    if (A.units.length === 1) {
        return { ...record, note: 'single Work Unit: the Integration Review is its review' }
    }

    const range = `${impl.baseSha}...${isolated ? branchOf(unit) : 'HEAD'}`
    let checks = { unitChecks: impl.unitChecks, output: impl.checksOutput, summary: impl.summary, uncertainties: impl.uncertainties || [] }
    let rebuttals = []
    let extraRound = false

    for (let round = 1; ; round++) {
        record.rounds = round
        if (missingChecks(Object.keys(DELIVERY.unitChecks), checks.unitChecks)) {
            return { ...record, status: 'blocked', blockers: ['Unit Checks unavailable'] }
        }
        const review = await agent(
            [
                header,
                '',
                `Unit Review of ${unit.id}, round ${round}. Diff range: ${range}` +
                    (isolated ? ` (read files under ${worktreeOf(unit)} with absolute paths).` : '.'),
                `Implementer's summary: ${checks.summary}`,
                checks.uncertainties.length ? `Implementer's uncertainties: ${checks.uncertainties.join('; ')}` : '',
                `Unit Checks as reported: ${JSON.stringify(checks.unitChecks)}\n${checks.output}`,
                `${describeMutationRounds(record.mutationRounds)}\nRule on each label (see your severity model); re-run a disputed file ` +
                    'with `npm run ' + DELIVERY.mutation.script + ' -- <path>:<start>-<end>`.',
                rebuttals.length
                    ? `The implementer rebutted these findings; decide withdraw or reassert for each:\n` +
                      rebuttals.map((r) => `${r.id}: ${r.note}`).join('\n')
                    : '',
            ].filter(Boolean).join('\n'),
            { agentType: agentType('unitReview'), label: label(`review-r${round}`), phase: 'Work Units', schema: REVIEW_SCHEMA },
        )
        collectCandidates(record, review, DELIVERY.roles.unitReview)
        if (!review) {
            return { ...record, status: 'failed', note: 'reviewer returned nothing' }
        }
        record.nonBlocking = review.nonBlocking
        const open = reviewOpen(review, rebuttals.map((r) => r.id))
        if (review.verdict !== 'PASS' && !open.blocking.length && !review.rebuttalDecisions?.length) {
            return { ...record, status: 'failed', note: 'Review requested changes without findings' }
        }
        record.blocking = open.blocking

        const decision = Object.prototype.hasOwnProperty.call(resolutions, unit.id) ? resolutions[unit.id] : undefined
        if (open.reasserted.length && !(decision && decision.action === 'continue' && !extraRound)) {
            if (accepted(decision)) {
                return { ...record, status: 'accepted-with-exceptions', acceptedByHuman: decision.note }
            }
            return { ...record, status: 'escalated', escalation: { findings: open.blocking, rebuttals, reviewer: open.reasserted } }
        }
        if (!open.blocking.length && Object.keys(DELIVERY.unitChecks).every(key => checks.unitChecks?.[key] === 'pass')) {
            return record
        }
        if (round >= maxUnitRounds && !(decision && decision.action === 'continue' && !extraRound)) {
            if (accepted(decision)) {
                return { ...record, status: 'accepted-with-exceptions', acceptedByHuman: decision.note }
            }
            return { ...record, status: 'exhausted' }
        }
        if (round >= maxUnitRounds || open.reasserted.length) {
            extraRound = true
        }

        const fix = await agent(
            [
                header,
                '',
                `Fix round after Unit Review round ${round}.` +
                    (isolated ? ` Your worktree already exists at ${worktreeOf(unit)}: cd into it and work there.` : ''),
                extraRound && decision ? `Fabrizio's decision on the open findings: ${decision.note}` : '',
                'Resolve each blocking finding by id as fixed (and re-run the Unit Checks) or rebutted (written ' +
                    'technical justification; you may rebut a finding only once):',
                listFindings(open.blocking),
                'Then mutation-test the lines this round changed: `npm run ' + DELIVERY.mutation.script + ' -- --changed <HEAD before this ' +
                    'round>`, label every Surviving Mutant killed, equivalent or accepted, and report it as `mutation`.',
                `Reports so far (every round is kept):\n${describeMutationRounds(record.mutationRounds)}`,
                RESTATE,
            ].filter(Boolean).join('\n'),
            { agentType: agentType('implementation'), label: label(`fix-r${round}`), phase: 'Work Units', schema: FIX_SCHEMA },
        )
        collectCandidates(record, fix, DELIVERY.roles.implementation)
        if (!fix) {
            return { ...record, status: 'failed', note: 'implementer returned nothing on a fix round' }
        }
        record.commits.push(...fix.commits)
        record.mutationRounds.push({ round: `fix-r${round}`, ...fix.mutation })
        if (fix.status === 'blocked') {
            return { ...record, status: 'blocked', blockers: fix.blockers }
        }
        rebuttals = fix.resolutions.filter((r) => r.outcome === 'rebutted')
        checks = { unitChecks: fix.unitChecks, output: fix.checksOutput, summary: `fix round ${round}`, uncertainties: [] }
    }
}

async function mergeWave(wave, results) {
    const ready = wave.filter((u) => completed(results[u.id]))
    if (!ready.length) {
        return
    }
    const merge = await agent(
        [
            context,
            '',
            `In ${A.repoRoot}, on ${A.featureBranch}, merge these Work Unit branches one at a time, in this order, with ` +
                '`git merge --no-ff <branch> -m "chore(ai): :twisted_rightwards_arrows: merge <id> <title>"`:',
            ready.map((u) => `- ${u.id} (${u.title}): ${branchOf(u)}, worktree ${worktreeOf(u)}`).join('\n'),
            '',
            'Before merging a branch, commit any agent memory its agents left uncommitted in its worktree: ' +
                '`git -C <worktree> add .claude/agent-memory` and, if that staged anything, ' +
                '`git -C <worktree> commit -m "chore(ai): :brain: agent memory from <id>"`. Removing the worktree ' +
                'would otherwise throw that memory away.',
            'Each Work Unit owns its files, so conflicts should not happen. Resolve a conflict ONLY when it is trivial: ' +
                'both sides add separate, independent entries (e.g. two new lines in a list or a barrel). Anything else: ' +
                '`git merge --abort`, report it as a conflict, and carry on with the next branch.',
            'After each successful merge: `git worktree remove --force <worktree>` then `git branch -d <branch>`. ' +
                'Leave the worktree and branch of a conflicted Work Unit in place for inspection.',
            'If any merged branch changed a package.json or package-lock.json, run `npm install` in the repository afterwards.',
            'A branch that no longer exists and whose commits are already on the feature branch was merged by an ' +
                'earlier run of this workflow: report it as merged.',
            'Never push, never rebase, never touch main.',
        ].join('\n'),
        { label: `merge:${ready.map((u) => u.id).join('+')}`, phase: 'Merge', model: 'sonnet', schema: MERGE_SCHEMA },
    )
    if (!merge) {
        ready.forEach((u) => {
            results[u.id] = { ...results[u.id], status: 'merge-conflict', note: 'merge agent returned nothing' }
        })
        return
    }
    for (const unit of ready) {
        if (!merge.merged.includes(unit.id)) {
            results[unit.id] = { ...results[unit.id], status: 'merge-conflict', note: 'Merge not confirmed' }
        }
    }
    merge.conflicts.forEach((c) => {
        results[c.id] = { ...results[c.id], status: 'merge-conflict', conflict: c }
    })
}

async function integrate(anyUi) {
    const record = { knowledgeCandidates: [], status: 'converged', rounds: 0, checks: null, sentinel: null, mutationRounds: [], blocking: [], nonBlocking: [] }
    const mutationReports = () => {
        const perUnit = A.units.map((u) => `${u.id} (${u.title}):\n${describeMutationRounds(results[u.id].mutationRounds)}`)
        const fixRounds = record.mutationRounds.length
            ? [`Integration fix rounds:\n${describeMutationRounds(record.mutationRounds)}`]
            : []
        return perUnit.concat(fixRounds).join('\n')
    }
    let rebuttals = []
    let extraRound = false
    const decision = resolutions.integration

    for (let round = 1; ; round++) {
        record.rounds = round
        const gate = await agent(
            [
                context,
                '',
                `Integration round ${round}: run the Full Checks in ${A.repoRoot} on ${A.featureBranch} against base ` +
                    `${A.baseBranch || 'main'}. The plan ${anyUi ? 'does' : 'does not'} expect UI/route/flow changes; ` +
                    'confirm from the diff and set touchesUi.',
            ].join('\n'),
            { agentType: agentType('validation'), label: `full-checks-r${round}`, phase: 'Integration', schema: GATE_SCHEMA },
        )
        collectCandidates(record, gate, DELIVERY.roles.validation)
        if (!gate) {
            return { ...record, status: 'failed', note: 'gate-runner returned nothing' }
        }
        record.checks = gate
        const needsUi = anyUi || gate.touchesUi
        const mandatory = [...Object.keys(DELIVERY.unitChecks), ...Object.keys(DELIVERY.integrationChecks)]
        if (needsUi) mandatory.push(...Object.keys(DELIVERY.uiChecks))
        const unavailable = missingChecks(mandatory, gate.checks)
        if (!Array.isArray(gate.incompleteTasks) || gate.incompleteTasks.length > 0) {
            return { ...record, status: 'environment', note: 'Incomplete Full Checks evidence' }
        }
        if (gate.verdict === 'ENVIRONMENT' || unavailable) {
            return { ...record, status: 'environment' }
        }

        const [review, sentinel] = await parallel([
            () => agent(
                [
                    context,
                    '',
                    `Integration Review, round ${round}. Diff range: ${A.baseBranch || 'main'}...${A.featureBranch}. ` +
                        'All Work Units are merged; judge the seams between them and the whole against the Approved Plan.',
                    `Full Checks (from ${agentType('validation')}): ${gate.verdict} ${JSON.stringify(gate.checks)}`,
                    gate.failures ? `Failures:\n${gate.failures}` : '',
                    'Mutation reports (Surviving Mutants labelled by the implementers; not part of the Full Checks):\n' +
                        mutationReports(),
                    rebuttals.length
                        ? `The implementer rebutted these findings; decide withdraw or reassert for each:\n` +
                          rebuttals.map((r) => `${r.id}: ${r.note}`).join('\n')
                        : '',
                ].filter(Boolean).join('\n'),
                { agentType: agentType('integrationReview'), label: `integration-review-r${round}`, phase: 'Integration', schema: REVIEW_SCHEMA },
            ),
            () => needsUi
                ? agent(
                    [
                        context,
                        '',
                        `Live QA of the combined change, round ${round}, in ${A.repoRoot}. The changed flows and URLs are ` +
                            'in the Approved Plan; derive anything missing from the diff against the base branch. ' +
                            'Give each blocking finding an id S1, S2, ….',
                    ].join('\n'),
                    { agentType: agentType('visualReview'), label: `live-qa-r${round}`, phase: 'Integration', schema: SENTINEL_SCHEMA },
                )
                : Promise.resolve(null),
        ])
        collectCandidates(record, sentinel, DELIVERY.roles.visualReview)
        collectCandidates(record, review, DELIVERY.roles.integrationReview)
        if (!review) {
            return { ...record, status: 'failed', note: 'Integration Review returned nothing' }
        }
        record.sentinel = sentinel
        const open = reviewOpen(review, rebuttals.map((r) => r.id))
        if (review.verdict !== 'PASS' && !open.blocking.length && !review.rebuttalDecisions?.length) {
            return { ...record, status: 'failed', note: 'Review requested changes without findings' }
        }
        if (needsUi && (!sentinel || sentinel.verdict === 'SETUP_ISSUE')) {
            return { ...record, status: 'environment', note: 'Required Live QA unavailable' }
        }
        const blocking = open.blocking.concat(sentinel ? sentinel.blocking : [])
        record.blocking = blocking
        record.nonBlocking = review.nonBlocking.concat(sentinel ? sentinel.nonBlocking : [])

        if (open.reasserted.length && !(decision && decision.action === 'continue' && !extraRound)) {
            if (accepted(decision)) {
                return { ...record, status: 'accepted-with-exceptions', acceptedByHuman: decision.note }
            }
            return { ...record, status: 'escalated', escalation: { findings: blocking, rebuttals, reviewer: open.reasserted } }
        }
        if (gate.verdict === 'GREEN' && mandatory.every(key => gate.checks[key] === 'pass') &&
            (!needsUi || sentinel.verdict === 'PASS') && !blocking.length) {
            return record
        }
        if (round >= maxIntegrationRounds && !(decision && decision.action === 'continue' && !extraRound)) {
            if (accepted(decision)) {
                return { ...record, status: 'accepted-with-exceptions', acceptedByHuman: decision.note }
            }
            return { ...record, status: 'exhausted' }
        }
        if (round >= maxIntegrationRounds || open.reasserted.length) {
            extraRound = true
        }

        const fix = await agent(
            [
                context,
                '',
                `Integration fix round ${round}, in the shared tree at ${A.repoRoot} on ${A.featureBranch}.`,
                extraRound && decision ? `Fabrizio's decision on the open findings: ${decision.note}` : '',
                gate.verdict === 'RED' ? `Full Checks were RED (gate-runner):\n${gate.failures}` : '',
                blocking.length
                    ? 'Resolve each blocking finding by id as fixed or rebutted (once, with written justification):\n' +
                      listFindings(blocking)
                    : '',
                'Then re-run the Unit Checks plus whichever specific check was red, and mutation-test the lines this ' +
                    'round changed (`npm run ' + DELIVERY.mutation.script + ' -- --changed <HEAD before this round>`), labelling every ' +
                    'Surviving Mutant killed, equivalent or accepted, and report it as `mutation`.',
                `Reports so far (every round is kept):\n${mutationReports()}`,
                RESTATE,
            ].filter(Boolean).join('\n'),
            { agentType: agentType('implementation'), label: `integration-fix-r${round}`, phase: 'Integration', schema: FIX_SCHEMA },
        )
        collectCandidates(record, fix, DELIVERY.roles.implementation)
        if (!fix) {
            return { ...record, status: 'failed', note: 'implementer returned nothing on an integration fix round' }
        }
        record.mutationRounds.push({ round: `integration-fix-r${round}`, ...fix.mutation })
        if (fix.status === 'blocked') {
            return { ...record, status: 'blocked', blockers: fix.blockers }
        }
        rebuttals = fix.resolutions.filter((r) => r.outcome === 'rebutted')
    }
}

const plan = waves(A.units)
log(`Work Unit Graph: ${plan.map((w, i) => `Wave ${i + 1} [${w.map((u) => u.id).join(', ')}]`).join(' → ')}`)

const results = Object.create(null)
for (let i = 0; i < plan.length; i++) {
    const wave = plan[i]
    const isolated = wave.length > 1
    const runnable = []
    wave.forEach((u) => {
        const stuck = (u.dependsOn || []).filter((d) => !completed(results[d]))
        if (stuck.length) {
            results[u.id] = { id: u.id, title: u.title, status: 'skipped', note: `depends on stuck ${stuck.join(', ')}` }
        } else {
            runnable.push(u)
        }
    })
    if (runnable.length < wave.length) {
        log(`Wave ${i + 1}: skipping ${wave.length - runnable.length} Work Unit(s) whose dependencies are stuck`)
    }
    const outcomes = await parallel(runnable.map((u) => () => runUnit(u, isolated)))
    runnable.forEach((u, k) => {
        results[u.id] = outcomes[k] || { id: u.id, title: u.title, status: 'failed', note: 'Work Unit run threw' }
    })
    if (isolated) {
        await mergeWave(runnable, results)
    }
}

const units = A.units.map((u) => results[u.id])
const stuck = units.filter((u) => !completed(u))
if (stuck.length) {
    log(`Not integrating: ${stuck.map((u) => `${u.id} ${u.status}`).join(', ')}`)
    return { status: 'partial', units, integration: null }
}

const integration = await integrate(A.units.some((u) => u.touchesUi))
const exception = units.some(u => u.status === 'accepted-with-exceptions')
const status = exception && integration.status === 'converged' ? 'accepted-with-exceptions' : integration.status
return { status, units, integration }
