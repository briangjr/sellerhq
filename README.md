# SellerHQ
Start with [EBAY.md](EBAY.md) to link an eBay seller account. The sun or moon button switches themes. Dark is the default. Use To ship to filter your local sales.
**Grade review preview** — Start with [SETUP.md](SETUP.md) for the optional AI function, evidence review and private test deployment. The scanner and ledger still work without API keys.

Personal card inventory, scanning, expense ledger and eBay listing preparation. This is a SellerHQ v0.4 project. It includes the scanner's English language model and WebAssembly files. The original ledger needs no build step or API keys.

## Deploy from GitHub

1. Create an empty private repository on GitHub. Upload the extracted contents together. Keep the public directory intact, including public/ocr. Check that netlify.toml and public are at the top level.
2. In Netlify choose Add new project, import a Git repository, and choose your GitHub repository. Use main, leave the build command and base directory empty, and use public for the publish directory.
3. Deploy and check the demo dashboard. Test Scan cards with a clear upright photo. New commits to the connected production branch trigger deployments.

## Move your records

On the original device and browser, open the original app, switch to Personal, and use Workspace & backups to download a backup. In the new deployment switch to Personal, then use Restore backup on the empty ledger. Verify counts and photos before removing the original. Restore replaces the selected ledger. Keep backup files outside the repository.

## Privacy and limits

The static app has no login or cloud database. Configure visitor access controls in Netlify before using it as a private app. A private GitHub repository and noindex headers do not restrict access to a live deployment. Each browser stores its own records and images. Anyone with access to that browser profile may see them. Clearing site data can erase records. Back up regularly. Never place secrets, customer data or exports in the repository.

The scanner uses local OCR with manual review. eBay research opens sold searches and publishing requires completing a draft on eBay. See EBAY.md to enable read-only order retrieval. No credentials are included.

## Local test

Run python3 -m http.server 8080 --directory public from the repository root and open http://localhost:8080. Licenses for bundled OCR resources are in public/ocr.
