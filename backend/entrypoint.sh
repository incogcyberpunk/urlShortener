#!/bin/sh

set -e # Exit immediately if a command exits with a non-zero status.

# Applies pending migrations once. An advisory lock serialises concurrent replicas.
bun run migrate

exec bun server.ts # exec replaces the shell with the specified command, allowing the application to run as PID 1 in the container.
# If ran by `bun server.ts` without exec, the shell would be PID 1 and the application would be a child process. This can cause issues with signal handling and graceful shutdowns.
