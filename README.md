# Trace portal

## Deploy on Vercel

1. Import the repository into Vercel with the project root set to this directory. Use the Other preset, leave the build command empty and keep the public output directory from vercel.json.
2. For a fictional demo, leave all credentials unset. For live access, add the following server-side variables to Production only and redeploy after changes.

| Variable | Value |
| --- | --- |
| API_HOST | Reachable HTTPS backend base URL without /api/message or /api/page |
| API_KEY | Backend key without the Bearer prefix |

3. Protect the portal and all /api/* routes with your external authentication layer before enabling live data. Make sure this also covers direct deployment URLs. The portal does not authenticate users itself.

The backend runs separately. Localhost on Vercel cannot reach a laptop. Keep both backend endpoints authenticated and use only authorized customer data. For team use, add individual access controls and audit logging.

## Local development

Run npm start with Node.js 22.9+ and open http://localhost:3001. No dependencies are required. Leave .env absent for demo mode or configure it using .env.example for local API access. Never commit secrets.

Run npm test to check parsing, pagination, and both HTTP adapters with simulated data.
