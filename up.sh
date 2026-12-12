#!/usr/bin/env bash
# Bring up the current deployment. The runtime is idle-recycled, so after any
# recycle run this and everything is back.
#
# No service is wired yet: the previous company site (:12000) and trading engine
# (:12001) were removed along with the old projects. Add the next deployment's
# start command here.
set -u
echo "[up] nothing to start — no deployment configured"
exit 0
