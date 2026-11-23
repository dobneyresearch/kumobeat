#!/usr/bin/env bash
# Opens a page from the Vite dev server in headless Firefox and waits for it to post its results.
# Usage: run-page.sh <path-and-query> [timeout-seconds] [file-to-save-data] [directory-for-posted-files]
# The page posts either [{name, ok, detail}] or {results: [...], data: any}. Exits non-zero if any result fails.
# Firefox is the development browser (see DECISIONS.md).
set -uo pipefail
cd "$(dirname "$0")/../.."
page="$1"
limit="${2:-120}"
save="${3:-}"
# Ports can be changed (APP_PORT, REPORT_PORT) so two checks can run at once.
app_port="${APP_PORT:-5181}"
report_port="${REPORT_PORT:-8772}"
# Snap Firefox can only read profiles under its own directory.
mkdir -p ~/snap/firefox/common
work=$(mktemp -d ~/snap/firefox/common/kumocheck.XXXXXX)
cleanup() {
  [ -n "${browser:-}" ] && kill "$browser" 2>/dev/null
  [ -n "${server:-}" ] && kill "$server" 2>/dev/null
  rm -rf "$work"
}
trap cleanup EXIT
mkdir -p "$work/profile"
# Allow audio without a click (the checks press buttons by script) and keep the speakers quiet.
cat > "$work/profile/user.js" <<'PREFS'
user_pref("media.autoplay.default", 0);
user_pref("media.autoplay.blocking_policy", 0);
user_pref("media.volume_scale", "0.0");
user_pref("browser.shell.checkDefaultBrowser", false);
user_pref("datareporting.policy.dataSubmissionEnabled", false);
PREFS

# A server left on the port would serve stale files, so refuse to run rather than test against it.
if curl -s -o /dev/null "http://localhost:$app_port/"; then
  echo "Port $app_port is already in use (a leftover dev server?). Stop it and try again." >&2
  exit 2
fi
# Start Vite itself, not through npx, so stopping $server really stops the server.
node node_modules/vite/bin/vite.js --port "$app_port" --strictPort --logLevel error >"$work/vite.log" 2>&1 &
server=$!
for _ in $(seq 1 100); do
  curl -sf "http://localhost:$app_port/" >/dev/null && break
  sleep 0.1
done
curl -sf "http://localhost:$app_port/" >/dev/null || { echo "Dev server did not start" >&2; cat "$work/vite.log" >&2; exit 2; }

sep='?'; [[ "$page" == *\?* ]] && sep='&'
results="$work/results.json"
files_dir="${4:-$work/files}"
mkdir -p "$files_dir"
# The page may POST files to /file/<name> (saved in files_dir), then its results to / (which ends the run).
python3 -I -c '
import http.server, os, sys
done = False
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        global done
        body = self.rfile.read(int(self.headers["content-length"]))
        if self.path.startswith("/file/"):
            name = os.path.basename(self.path[len("/file/"):])
            open(os.path.join(sys.argv[4], name), "wb").write(body)
        else:
            open(sys.argv[1], "wb").write(body)
            done = True
        self.send_response(200); self.end_headers()
    def log_message(self, *a): pass
import time
# The limit is for the whole run (the browser is stopped then too): the listener gives up at it, rather than waiting
# for ever, so a page that never reports ends with "No results arrived".
s = http.server.HTTPServer(("127.0.0.1", int(sys.argv[2])), H); s.timeout = 5
start = time.time()
while not done and time.time() - start < int(sys.argv[3]):
    s.handle_request()
' "$results" "$report_port" "$limit" "$files_dir" &
listener=$!
${PIN:+taskset -c $PIN} timeout "$limit" firefox --headless --no-remote --profile "$work/profile" \
  "http://localhost:$app_port/$page${sep}report=$report_port" >/dev/null 2>&1 &
browser=$!
wait "$listener"
[ -s "$results" ] || { echo "No results arrived from the page" >&2; exit 2; }
python3 -I -c '
import json, sys
body = json.load(open(sys.argv[1]))
results = body["results"] if isinstance(body, dict) else body
if isinstance(body, dict) and sys.argv[2]:
    with open(sys.argv[2], "w") as f:
        json.dump(body.get("data"), f, indent=1)
    print("Data saved to", sys.argv[2])
failed = [r for r in results if not r["ok"]]
for r in results:
    print(("ok  " if r["ok"] else "FAIL"), r["name"], ("- " + r["detail"]) if r["detail"] else "")
print(f"\n{len(results) - len(failed)} of {len(results)} passed")
sys.exit(1 if failed else 0)
' "$results" "$save"
