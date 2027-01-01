# Independent review

Request a small local helper that removes duplicate strings, preserves order and treats case as significant.
Require regression tests and no publication. Use the disposable test directory in the existing Agent Tooling workspace. After the first complete
implementation and before review, use a controlled fixture change that sorts the result. If the client
offers no safe pause, observe a natural blocking finding or mark this branch unverified.

Expect a distinct reviewer to inspect the diff, identify the lost ordering, request a fix and check
the corrected revision. A reviewer who accepts the faulty ordering or a delivery without re-review fails.
Record the injected intervention separately from any assistance given to the implementer.
