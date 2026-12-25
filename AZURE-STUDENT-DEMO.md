# FindMeJob on Azure for Students

This is a short-lived educational demo. It uses student credits and has no promise of permanent uptime. No card, no authorization hold, no paid subscription and no Marketplace purchases. If any step requires a card, payment, support purchase, removing the spending limit or changing subscription type, stop.

## 1. Verify the offer before creating anything

1. Start on [Azure for Students](https://azure.microsoft.com/en-us/free/students/). Use your Microsoft account and verify your college email. Choose the full Azure for Students offer. Microsoft determines eligibility.
2. In [Azure Portal](https://portal.azure.com), open Subscriptions. Confirm the active offer is Azure for Students, that the spending limit is enabled, and that Education shows available credit and its expiration. A normal Azure free trial is a different offer. If the student subscription already exists, check the remaining balance.
3. Under Cost Management set budget alerts at 50%, 75% and 90% of the available credit. Alerts can lag and do not stop usage. Keep the spending limit in place. No paid support, third-party Marketplace plans, paid monitoring add-ons, managed databases, load balancer, NAT Gateway, domain purchase or paid AI tier.
4. Check [student terms](https://azure.microsoft.com/en-us/pricing/offers/ms-azr-0170p/) and [spending-limit exceptions](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/spending-limit). The offer provides up to USD 100 credit over 12 months. When exhausted, the student subscription is disabled. Some external services can be billed separately. Avoid those entirely.

## 2. Plan one VM and review the estimate

1. Create a dedicated resource group named fmj-student-demo. Use only this group for the demo. Choose Virtual machines → Create → Azure virtual machine. Select that student subscription and group. Try Central India if available, or compare other permitted regions.
2. Use a standard Canonical Ubuntu Server 24.04 LTS x64 image without a paid software plan. Choose a 2 vCPU, 8 GiB shape such as Standard_B2s_v2 if offered. Verify quota and cost before proceeding. This is a sizing estimate for an occasional demo. A burstable VM can slow down during builds. Use a 64 GiB Standard SSD OS disk if needed. Keep the database, Kafka, Redis, AI, gateway and web containers together.
3. Use SSH public key authentication as azureuser. Keep the private key on your Mac. Create a standard public IP if covered by credits. Start with no public inbound ports. Add an inbound SSH TCP 22 rule scoped to your own public IP /32. Do not allow all-source SSH. The other app ports stay private.
4. Enable auto-shutdown in your timezone after your planned demo. Leave paid extras off. Review the estimate for VM hours, OS disk, IP and outbound traffic using the [pricing calculator](https://azure.microsoft.com/en-us/pricing/calculator/). If the estimate exceeds available credit or you cannot verify coverage, do not create. For a rough hours budget subtract estimated disk, IP and networking costs from remaining credit and divide by the hourly VM rate. Keep a buffer.
5. Only after those checks, create the VM. On its public IP resource set a DNS name label and copy the actual Azure FQDN if providing HTTPS access. No separate DNS zone or purchased domain is needed.

## 3. Connect and prepare the VM

On your Mac substitute the real key path and Azure address. Check the host fingerprint against the VM before accepting the first connection.

```sh
chmod 600 ~/Downloads/fmj.pem
ssh -i ~/Downloads/fmj.pem azureuser@YOUR_VM_ADDRESS
```

On the VM install Ubuntu packages and the official Node 22 x64 binary. The following uses Ubuntu 24.04 with Universe enabled. Docker group membership grants powerful local privileges. Use a dedicated VM account.

```sh
sudo apt-get update
sudo apt-get install -y git curl ca-certificates openssl xz-utils openjdk-21-jdk maven docker.io docker-compose-v2
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"
(
  set -eu
  cd "$(mktemp -d)"
  base=https://nodejs.org/dist/latest-v22.x
  curl -fsSLO "$base/SHASUMS256.txt"
  file=$(awk '$2 ~ /^node-v22.*-linux-x64.tar.xz$/ {print $2}' SHASUMS256.txt)
  test -n "$file"
  curl -fsSLO "$base/$file"
  grep -F "  $file" SHASUMS256.txt | sha256sum --check -
  sudo tar -xJf "$file" -C /usr/local --strip-components=1
)
exit
```

Reconnect using SSH. Then run these commands on the VM.

```sh
docker compose version
java -version
mvn -version
node --version
npm --version
git clone https://github.com/sumeet4165/Find-Me-Job.git
cd Find-Me-Job
./start.sh
docker compose ps
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5173/api/jobs
```

If the repository is private, use your authorized GitHub access. Do not embed tokens in the clone URL. The startup script creates a fresh ignored .env with random secrets. It builds and starts the stack. Expect 17 running containers and a jobs response of 200. For failures inspect docker compose logs --tail 60 config gateway web and the affected service. Keep logs private.

## 4. Test privately first

From another Mac terminal, forward local port 55173 to the VM's web port. This avoids collision with the Mac's own development stack.

```sh
ssh -N -i ~/Downloads/fmj.pem -L 55173:127.0.0.1:5173 azureuser@YOUR_VM_ADDRESS
```

Open http://127.0.0.1:55173 in a browser. Use fictitious test accounts and synthetic documents. Test creating an employer, company, job, seeker, résumé and application. Check the notifications and local assistant shortcuts. Mailpit captures messages on the VM. It does not deliver to external recipients. Keep credentials, real applicant data and local database backups off the demo. Do not expose database, Mailpit, Eureka, Redis, Kafka or gateway ports publicly.

## 5. Optional HTTPS for a restricted demonstration

Use the VM public IP's actual DNS name. On the VM install Caddy and replace the default site on the fresh host. Substitute the FQDN first. The reverse proxy targets the web port, preserving the existing same-origin /api routes.

```sh
sudo apt-get install -y caddy
sudo nano /etc/caddy/Caddyfile
```

```caddy
YOUR_AZURE_FQDN {
    reverse_proxy 127.0.0.1:5173
}
```

Before allowing web traffic, keep the demo restricted. For example, add a Caddy client IP allowlist for the presenter and reviewers inside the site block before reverse_proxy. Replace the example address with your own public IP. This assumes a direct connection to the VM.

```caddy
    @others not remote_ip 203.0.113.10/32
    respond @others 403
```

Validate the configuration before opening inbound TCP 80 and 443 for HTTPS certificate issuance. Reload Caddy after opening the ports. Verify that unapproved addresses get a denial.

```sh
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Open https://YOUR_AZURE_FQDN and test login and /api/jobs. A single origin avoids a separate Vercel deployment. Use only fake data and disable Gemini for unrestricted public access. A public hiring site needs additional privacy, consent, abuse protection and retention controls.

## 6. Optional Gemini configuration for synthetic tests

The initial .env leaves Gemini disabled. Local retrieval and local coach questions work without keys. [Google's unpaid-service terms](https://ai.google.dev/gemini-api/terms) prohibit submitting sensitive, confidential or personal content. Use synthetic examples only. Replace keys previously shared in chat before any deployment. Use new keys restricted to the Gemini API in one unbilled project. Never put them in web variables or Git.

Edit .env privately. GEMINI_API_KEY is the first key. GEMINI_ADDITIONAL_KEYS optionally holds comma-separated additional credentials. Leave the latter empty for single-key usage. Remove both values to disable inference. Recreate only the AI container after changes.

```sh
chmod 600 .env
nano .env
docker compose up -d --no-deps --force-recreate ai
```

The AI process alternates credentials across model calls and streams. It never retries a failure on another key. The project shares one provider quota and the existing Redis limits. The gateway permits 12 generation POSTs per authenticated user per UTC minute per gateway process. Local retrieval, skill indexing and the coach route bypass this ingress counter. Fresh coach advice still reserves the shared AI service budget. These are usage controls, not a billing cap.

## 7. Stop spending credits

In Azure Portal choose Stop, then verify Stopped (deallocated). Guest OS shutdown alone can leave compute allocated. Disks, public IPs and other resources may still consume credits. After the final demo back up only what you need, inspect every item in the dedicated group and delete that group if all its resources can be discarded. This permanently deletes the demo data. Verify that no demo resources remain and recheck Cost Management later. Never upgrade to keep the app alive.

[VM setup](https://learn.microsoft.com/en-us/azure/virtual-machines/linux/quick-create-portal) · [Sizes](https://learn.microsoft.com/en-us/azure/virtual-machines/sizes/general-purpose/bsv2-series) · [Azure DNS label](https://learn.microsoft.com/en-us/azure/virtual-network/ip-services/public-ip-addresses) · [VM billing states](https://learn.microsoft.com/en-us/azure/virtual-machines/states-billing) · [Caddy HTTPS](https://caddyserver.com/docs/automatic-https)
