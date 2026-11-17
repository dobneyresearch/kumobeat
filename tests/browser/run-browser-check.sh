#!/usr/bin/env bash
# Runs the browser check in headless Firefox against the Vite dev server.
# Exits non-zero if any check fails. Firefox is the development browser (see DECISIONS.md).
set -uo pipefail
cd "$(dirname "$0")/../.."
app_port=5181
report_port=8772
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
# Allow audio without a click, as the check presses buttons by script.
cat > "$work/profile/user.js" <<'PREFS'
user_pref("media.autoplay.default", 0);
user_pref("media.autoplay.blocking_policy", 0);
user_pref("browser.shell.checkDefaultBrowser", false);
user_pref("datareporting.policy.dataSubmissionEnabled", false);
PREFS

npx vite --port "$app_port" --strictPort --logLevel error >"$work/vite.log" 2>&1 &
server=$!
for _ in $(seq 1 100); do
  curl -sf "http://localhost:$app_port/" >/dev/null && break
  sleep 0.1
done
curl -sf "http://localhost:$app_port/" >/dev/null || { echo "Dev server did not start" >&2; cat "$work/vite.log" >&2; exit 2; }

results="$work/results.json"
python3 -I -c '
import http.server, sys
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers["content-length"]))
        open(sys.argv[1], "wb").write(body)
        self.send_response(200); self.end_headers()
    def log_message(self, *a): pass
s = http.server.HTTPServer(("127.0.0.1", int(sys.argv[2])), H); s.timeout = 120; s.handle_request()
' "$results" "$report_port" &
listener=$!
timeout 120 firefox --headless --no-remote --profile "$work/profile" \
  "http://localhost:$app_port/tests/browser/check.html?report=$report_port" >/dev/null 2>&1 &
browser=$!
wait "$listener"
[ -s "$results" ] || { echo "No results arrived from the page" >&2; exit 2; }
python3 -I -c '
import json, sys
results = json.load(open(sys.argv[1]))
failed = [r for r in results if not r["ok"]]
for r in results:
    print(("ok  " if r["ok"] else "FAIL"), r["name"], ("- " + r["detail"]) if r["detail"] else "")
print(f"\n{len(results) - len(failed)} of {len(results)} passed")
sys.exit(1 if failed else 0)
' "$results"
