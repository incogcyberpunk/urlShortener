#!/bin/sh

set -e # Exit immediately if a command exits with a non-zero status.

bun run migrate

exec bun server # exec replaces the shell with the specified command, allowing the application to run as PID 1 in the container.
# If ran by `bun server` without exec, the shell would be PID 1 and the application would be a child process. This can cause issues with signal handling and graceful shutdowns.
