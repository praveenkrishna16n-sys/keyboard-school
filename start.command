#!/bin/zsh
# Double-click to open Keyboard School. Only this computer can reach it. Close this window to stop.
cd "$(dirname "$0")" || exit 1
PORT=8137
URL="http://127.0.0.1:$PORT/"
show() { open -a "Google Chrome" "$URL" 2>/dev/null || open -a "Microsoft Edge" "$URL" 2>/dev/null || open "$URL"; }
if curl -s -m 2 "$URL" | grep -q "<title>Keyboard School</title>"; then echo "Keyboard School is already running."; show; exit; fi
if ! python3 -c "" 2>/dev/null; then echo "Python 3 is needed. Install it from python.org, then open this file again."; exit 1; fi
if curl -s -m 2 -o /dev/null "$URL"; then echo "Another program is using port $PORT. Close it, then open this file again."; exit 1; fi
(sleep 1; show) &
echo "Keyboard School is running at $URL"
echo "Use Chrome or Edge for a USB keyboard. Close this window to stop."
exec python3 -m http.server $PORT --bind 127.0.0.1 2>/dev/null
