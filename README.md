# Rent Calculator V2

Serve a clean checkout with python -m http.server 8000 --bind 127.0.0.1 and open http://127.0.0.1:8000/index.html. Use a dedicated browser profile and origin. Open the owner section and create a local username and password on first use. Existing owners require a saved salted password verifier. Legacy default credentials are excluded.

Readings, dated rates and photos stay in browser storage. Anyone with access to that browser profile can access the data. Losing site data loses records. Export JSON from Account and keep it private. Restore replaces readings and rates for the selected account after review. Local owners share a backup scope across installations. Check the file before confirming.

Google sign-in requires an authorized origin, network access and a Firebase web configuration supplied as window.rentFirebaseConfig before js/session.js on every page. The checkout defaults to local use. Google authentication provides no record sync.

Run node test-auth.cjs, node test-backup.cjs and node test-rates.cjs from the project root. Google tests use a simulated provider.

## Local configuration

Before opening an existing installation, retain the ignored js/owner.local.js for legacy sign-in and use the bundled js/firebase.public.js for Google. Keep the original browser profile, host and port. The first successful legacy login saves a salted verifier. Fresh installations without either file can use local setup on localhost or HTTPS with Web Locks. Use only the verified Firebase web app configuration with a Firebase-restricted browser key in js/firebase.public.js. Browser scripts are readable by visitors. Never include admin keys. Serve only release files and required local scripts, excluding archives and QA profiles.
