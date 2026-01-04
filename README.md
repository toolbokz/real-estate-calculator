## Real Estate Calculator (public)

This is a stand-alone, single-brand calculator application. Embedding, SDK redistribution, scraping, resale, and white-labelling are prohibited, but all calculator features are publicly accessible without login.

### Features
- Country rules layer (NZ/AU/US) with LVR, stamp duty, and property tax helpers.
- Plugin-style calculators: mortgage, rent vs buy, investment yield, cashflow & cap rate, refinance/extra repayment.
- AI/PDF hooks stubbed for later integration (Vercel AI SDK, serverless PDF).

### Architecture
- **Framework**: Next.js App Router (React 19, TS). Static prerender; no auth, billing, or middleware.
- **UI system**: Tailwind v4 via `@import "tailwindcss"` plus lightweight UI primitives in `src/components/ui`.
- **Calculators**: Zod schemas + typed registry; amortization/schedules in `src/lib/calculations`.
- **Country layer**: `src/lib/country-rules.ts` and NZ helpers (`src/lib/nz/*`) for LVR presets, bright-line, Healthy Homes costs.
- **PDF/AI**: Stubs only; safe no-ops that return placeholder responses.

### Calculators covered
- Mortgage (LVR caps, PMI for US, taxes toggle)
- Rent vs Buy (rent growth vs ownership stack)
- Investment Yield (gross/net yield, cap rate, cash-on-cash)
- Cashflow & Cap Rate (NOI, DSCR, management/maintenance toggles)
- Refinance / Extra Repay (term and interest savings)

### Running locally
```bash
npm install
npm run dev -- --hostname 0.0.0.0 --port 3000
# open http://localhost:3000
```

### Getting Started
```bash
npm install
npm run dev
# open http://localhost:3000
```

### Key Files
- Country rules: src/lib/country-rules.ts
- Calculators + registry: src/lib/calculators/*
- AI stub: src/lib/ai/insights.ts
- PDF stub: src/lib/pdf/reports.ts
- UI: src/app/page.tsx

### Build & deploy
- Build: `npm run build` (Turbopack)
- Start production: `npm run start`
- Output is static (prerendered `/`); no server routes remain after auth/Stripe removal.

### Next Steps
- Integrate a PDF renderer if needed.
- Add persistence for scenarios if desired (currently ephemeral).
# real-estate-calculator
