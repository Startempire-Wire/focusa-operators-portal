#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "usage: $0 <domain> [domain ...]" >&2
  echo "Set CLOUDFLARE_API_TOKEN to also upsert A records in Cloudflare." >&2
  exit 2
fi

public_ip="${PUBLIC_IPV4:-$(curl -fsS4 https://ifconfig.me 2>/dev/null || true)}"
if [[ -z "$public_ip" ]]; then
  echo "Could not discover public IPv4; set PUBLIC_IPV4." >&2
  exit 1
fi

cf_curl() {
  # Supply the bearer header through stdin so the token never appears in argv.
  printf 'Authorization: Bearer %s\nContent-Type: application/json\n' "$CLOUDFLARE_API_TOKEN" |
    curl -fsS -H @- "$@"
}

sudo apt-get update >/dev/null
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y nginx curl >/dev/null
sudo mkdir -p /srv/simplylucy/landing-pages

for domain in "$@"; do
  safe_domain="${domain//[^A-Za-z0-9._-]/}"
  if [[ "$safe_domain" != "$domain" || "$domain" != *.* ]]; then
    echo "Refusing invalid domain: $domain" >&2
    exit 2
  fi

  root="/srv/simplylucy/landing-pages/$domain"
  sudo mkdir -p "$root"
  sudo tee "$root/index.html" >/dev/null <<HTML
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>$domain</title>
  <style>
    :root { color-scheme: light dark; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: radial-gradient(circle at top left, #7c3aed, transparent 32rem), linear-gradient(135deg, #111827, #0f766e); color: white; }
    main { max-width: 760px; padding: 48px 28px; text-align: center; }
    .card { border: 1px solid rgba(255,255,255,.22); border-radius: 28px; padding: 42px; background: rgba(10,10,20,.42); box-shadow: 0 24px 80px rgba(0,0,0,.30); backdrop-filter: blur(16px); }
    h1 { font-size: clamp(2.1rem, 7vw, 4.8rem); margin: 0 0 16px; letter-spacing: -.055em; overflow-wrap: anywhere; }
    p { font-size: clamp(1.05rem, 3vw, 1.35rem); line-height: 1.55; margin: 0; opacity: .92; }
    .tag { display: inline-block; margin-bottom: 22px; padding: 8px 14px; border-radius: 999px; background: rgba(255,255,255,.16); font-size: .9rem; letter-spacing: .08em; text-transform: uppercase; }
  </style>
</head>
<body>
  <main>
    <section class="card" aria-label="$domain landing page">
      <div class="tag">Coming Soon</div>
      <h1>$domain</h1>
      <p>This domain is reserved for Lucy. A dedicated landing page is ready on the SimplyLucy VPS.</p>
    </section>
  </main>
</body>
</html>
HTML

  sudo tee "/etc/nginx/sites-available/landing-$domain" >/dev/null <<NGINX
server {
    listen 80;
    listen [::]:80;
    server_name $domain www.$domain;

    root $root;
    index index.html;

    access_log /var/log/nginx/landing-$domain.access.log;
    error_log /var/log/nginx/landing-$domain.error.log;

    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy strict-origin-when-cross-origin always;

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
NGINX
  sudo ln -sfn "/etc/nginx/sites-available/landing-$domain" "/etc/nginx/sites-enabled/landing-$domain"

  if [[ -n "${CLOUDFLARE_API_TOKEN:-}" ]]; then
    zone_json="$(cf_curl "https://api.cloudflare.com/client/v4/zones?name=$domain" 2>/dev/null || true)"
    zone_id="$(printf '%s' "$zone_json" | python3 -c 'import json,sys; raw=sys.stdin.read(); d=json.loads(raw) if raw else {}; print(d["result"][0]["id"] if d.get("success") and d.get("result") else "")')"
    if [[ -z "$zone_id" ]]; then
      echo "No Cloudflare zone found for $domain" >&2
      continue
    fi
    for name in "$domain" "www.$domain"; do
      record_json="$(cf_curl "https://api.cloudflare.com/client/v4/zones/$zone_id/dns_records?type=A&name=$name" 2>/dev/null || true)"
      if [[ -z "$record_json" ]]; then
        echo "Cloudflare DNS record access failed for $name; token likely lacks DNS:Read/Edit. Local nginx page remains ready." >&2
        continue
      fi
      record_id="$(printf '%s' "$record_json" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d["result"][0]["id"] if d.get("success") and d.get("result") else "")')"
      payload="{\"type\":\"A\",\"name\":\"$name\",\"content\":\"$public_ip\",\"ttl\":1,\"proxied\":true}"
      if [[ -n "$record_id" ]]; then
        cf_curl -X PUT --data "$payload" "https://api.cloudflare.com/client/v4/zones/$zone_id/dns_records/$record_id" >/dev/null || { echo "Cloudflare DNS update failed for $name; token likely lacks DNS:Edit." >&2; continue; }
      else
        cf_curl -X POST --data "$payload" "https://api.cloudflare.com/client/v4/zones/$zone_id/dns_records" >/dev/null || { echo "Cloudflare DNS create failed for $name; token likely lacks DNS:Edit." >&2; continue; }
      fi
      echo "Cloudflare A record ready: $name -> $public_ip proxied=true"
    done
  fi

  echo "Landing page ready locally: http://127.0.0.1/ with Host: $domain"
done

sudo nginx -t
sudo systemctl enable --now nginx >/dev/null
sudo systemctl reload nginx

echo "Public IPv4: $public_ip"
