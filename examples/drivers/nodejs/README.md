# Example driver: Node.js

`basic_driver.js` is a minimal, dependency-free (Node built-ins only) driver script for F1
Track. Same behavior as the Python example: connect, handshake, receive a token, then drive
using telemetry.

Full message contract: [`docs/protocol.md`](../../../docs/protocol.md).

## Run it

Requires Node.js 18+, no extra packages.

```bash
node basic_driver.js --host localhost --port 7878 --name "Test Bot"
```
