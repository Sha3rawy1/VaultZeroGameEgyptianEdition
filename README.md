# عملية الخزنة (Amaleyat El Khazna)

A mobile-first, 2-player asymmetric co-op heist web game with an **Egyptian theme and Egyptian Arabic (العامية المصرية) interface**—built specifically for playing together over a voice or video call.

Both players share a 4-character room code, but each sees a completely different screen. The only way to crack the vault is by describing what you see and guiding each other in real time.

## Gameplay & Roles

* **المُقتحم (The Infiltrator — Hands):** Inside the vault. Interacts with locks, buttons, sliders, and the laser grid, but is missing the blueprints and rules.
* **العقل المدبر (The Mastermind — Eyes):** Watching from the terminal. Sees the schematics, priority charts, target frequencies, and safe zones, and guides the Infiltrator step by step.

### Game Modes

* **على السريع (Rush Mode):** 5:00 countdown timer and a 3-strike limit for high-energy runs.
* **على الهادي (Cozy Mode):** No timer and unlimited strikes—ideal for relaxed late-night calls.

## The 4 Procedural Puzzle Modules

Every heist uses a deterministic seeded PRNG (`mulberry32`), generating a fresh set of puzzles from a single room seed:

1. **قفل الخرطوش (Cartouche Lock):** Describe and press 4 Egyptian-inspired SVG glyphs (Ankh, Eye of Horus, Pyramids, Fanous, Cairo Tower, Palm Tree, Felucca, Lotus, Scarab, Kanaka, Bastet Cat, Crescent & Star) in the exact priority order shown on the Mastermind's chart.
2. **شبكة الليزر (Laser Grid):** A guaranteed-solvable 5×5 blind maze with 3 colored floor beacons, a shared `START` anchor, visited footsteps, and bumped-wall reveals.
3. **ظبط الموجة (Frequency Spoofer):** Live HTML5 Canvas sine-wave matching where the Infiltrator adjusts sliders while the Mastermind checks the ghost target wave and active Egyptian Arabic firewall rule.
4. **فتح الخزنة (Vault Override):** A real-time timing finale where the Infiltrator holds the override button while the Mastermind calls out when the oscillating needle enters the shifting Safe Zone.

## Tech Stack

* **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
* **Multiplayer Sync:** Firebase Realtime Database (Spark Free Tier) with automatic `BroadcastChannel` + `localStorage` fallback for local 2-tab testing
* **Audio:** Procedural Web Audio API synthesizer (zero external audio files)
* **Testing:** Vitest

## Running Locally

### 1. Install dependencies

```bash
npm install
```

### 2. Start the dev server (Local 2-Tab Mode)

```bash
npm run dev
```

Open `http://localhost:5173` in **two browser tabs side by side**. Without a Firebase `.env.local` file, the game automatically runs in **محلي (Local 2-Tab Sync)** mode so you can test both roles immediately.

### 3. Enable Online Multiplayer (Firebase)

1. Create a Firebase project and enable **Realtime Database**.
2. Set your Realtime Database rules to allow room sync:

```json
{
  "rules": {
    "rooms": {
      "$roomId": {
        ".read": true,
        ".write": true
      }
    }
  }
}
```

3. Copy `.env.example` to `.env.local` in the project root and fill in your Firebase web config values:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=https://your-project-default-rtdb.region.firebasedatabase.app
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

4. Restart `npm run dev`. The header sync badge will switch from **محلي** to **أونلاين**.

## Scripts

```bash
npm run dev      # Start local Vite dev server
npm test         # Run Vitest unit tests (PRNG, glyphs, maze BFS, frequency, vault)
npm run build    # Type-check and build production bundle to dist/
```

## Deploying for Free (Vercel / Cloudflare Pages)

1. Push this repository to GitHub (`.env.local` is ignored by default).
2. Import the repository into **Vercel** or **Cloudflare Pages** (Vite is auto-detected).
3. Add your `VITE_FIREBASE_*` environment variables in the hosting dashboard.
4. Deploy and share the live URL with your partner.