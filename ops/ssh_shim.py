#!/usr/bin/env python3
"""Drop-in `ssh` replacement for git, backed by paramiko.

The runtime image has no openssh-client, so git's SSH transport cannot start.
This shim accepts the subset of ssh arguments git actually passes
(`-i <key>`, `-o ...`, `-T`, `user@host`, remote command) and executes the
remote command over paramiko, wiring stdin/stdout/stderr and the exit status
the way ssh does.

Point git at it with GIT_SSH_COMMAND (see provision_access.ssh_env).

    python3 ops/ssh_shim.py -i key -T git@github.com git-upload-pack 'owner/repo.git'
"""
from __future__ import annotations

import os
import sys

import paramiko

# ssh options that consume the following argument
_ARG_OPTS = {
    "-i", "-o", "-p", "-l", "-F", "-E", "-J", "-L", "-R", "-D", "-W",
    "-b", "-c", "-e", "-m", "-O", "-Q", "-S", "-w",
}


def parse(argv: list[str]) -> tuple[str | None, str | None, list[str]]:
    key = None
    host = None
    rest: list[str] = []
    i = 0
    while i < len(argv):
        a = argv[i]
        if a in _ARG_OPTS:
            if a == "-i":
                key = argv[i + 1] if i + 1 < len(argv) else None
            i += 2
            continue
        if a.startswith("-"):
            i += 1
            continue
        if host is None:
            host = a
            rest = argv[i + 1:]
            break
        i += 1
    return key, host, rest


def main() -> int:
    key, host, remote_cmd = parse(sys.argv[1:])
    if not host:
        print("ssh_shim: no host given", file=sys.stderr)
        return 255
    user, _, hostname = host.rpartition("@")
    user = user or os.environ.get("USER", "git")
    hostname = hostname or host
    command = " ".join(remote_cmd) if remote_cmd else ""

    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    try:
        client.connect(
            hostname=hostname,
            port=22,
            username=user,
            key_filename=key,
            look_for_keys=False,
            allow_agent=False,
            timeout=30,
            # github.com is reached through a proxy in this environment
            banner_timeout=60,
            auth_timeout=60,
        )
    except Exception as exc:  # noqa: BLE001 - surface as ssh would
        print(f"ssh_shim: connect to {hostname} failed: {exc}", file=sys.stderr)
        return 255

    try:
        stdin, stdout, stderr = client.exec_command(command, get_pty=False)
    except Exception as exc:  # noqa: BLE001
        print(f"ssh_shim: exec failed: {exc}", file=sys.stderr)
        client.close()
        return 255

    # git speaks a bidirectional binary protocol, so pipe both ways.
    import select
    import threading

    def pump_stdin() -> None:
        try:
            while True:
                chunk = os.read(sys.stdin.fileno(), 32768)
                if not chunk:
                    break
                stdin.write(chunk)
                stdin.flush()
        except Exception:  # noqa: BLE001 - remote closed first is normal
            pass
        finally:
            try:
                stdin.channel.shutdown_write()
            except Exception:  # noqa: BLE001
                pass

    threading.Thread(target=pump_stdin, daemon=True).start()

    try:
        while True:
            r, _, _ = select.select([stdout.channel], [], [], 0.5)
            if stdout.channel in r:
                data = stdout.channel.recv(32768)
                if not data:
                    break
                os.write(sys.stdout.fileno(), data)
            elif stdout.channel.exit_status_ready() and not stdout.channel.recv_ready():
                break
        err = stderr.read()
        if err:
            os.write(sys.stderr.fileno(), err)
        return stdout.channel.recv_exit_status()
    finally:
        client.close()


if __name__ == "__main__":
    sys.exit(main())
