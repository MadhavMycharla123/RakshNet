# PhishGuard — Windows 11 Setup Guide

---

## STEP 1 — Install Required Software

Open **PowerShell as Administrator** (Right-click Start → "Windows Terminal (Admin)" or "PowerShell (Admin)")

### 1A. Install Node.js (v18 LTS)
Download and run the installer from:
https://nodejs.org/en/download  → click "18.x.x LTS" → Windows Installer (.msi)

After install, verify in a NEW terminal:
```
node -v     → should show v18.x.x
npm -v      → should show 9.x or 10.x
```

### 1B. Install Firebase CLI
```
npm install -g firebase-tools
firebase --version    → should show 12.x or 13.x
```

### 1C. Install Git (if not already)
Download from: https://git-scm.com/download/win
Use all default options during install.

---

## STEP 2 — Set Up Firebase Project

1. Go to https://console.firebase.google.com
2. Click "Add project" → name it "phishguard" → continue
3. Enable Google Analytics: YES (needed for Vertex AI billing link)
4. Once created, click the web icon </>  to add a web app
5. Name it "PhishGuard Web" → Register app
6. COPY the firebaseConfig object shown — you'll need it in Step 4

### Enable Firebase services:
In the Firebase Console left sidebar:

- **Authentication** → Get started → Enable:
  - Email/Password (toggle ON)
  - Google (toggle ON, add your support email)

- **Firestore Database** → Create database → Start in **production mode** → choose **nam5 (us-central)** → Done

- **Functions** → Get started (requires Blaze pay-as-you-go plan)
  - Click "Upgrade project" → Blaze plan → add billing (won't charge unless you exceed free tier)

---

## STEP 3 — Extract and Open the Project

1. Download **phishguard-project.zip** (from the chat above)
2. Right-click the zip → **Extract All** → choose a folder like `C:\Projects\phishguard`
3. Open **Windows Terminal** (or PowerShell) and navigate there:

```powershell
cd C:\Projects\phishguard
```

---

## STEP 4 — Paste Your Firebase Config

Open the file `src\firebase.ts` in any text editor (Notepad, VS Code, etc.)

Replace the placeholder values with YOUR config from Step 2:

```typescript
const firebaseConfig = {
  apiKey: 'AIzaSy...',               // ← paste your value
  authDomain: 'phishguard-xxx.firebaseapp.com',
  projectId: 'phishguard-xxx',
  storageBucket: 'phishguard-xxx.appspot.com',
  messagingSenderId: '12345678',
  appId: '1:12345:web:abcdef'
};
```

Save the file.

---

## STEP 5 — Install Dependencies

In your terminal at `C:\Projects\phishguard`:

```powershell
# Install React app dependencies
npm install

# Install Cloud Functions dependencies
cd functions
npm install
npm run build
cd ..
```

If you get an error about execution policy, run this first:
```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```
Then retry the npm commands.

---

## STEP 6 — Log in to Firebase

```powershell
firebase login
```

This opens your browser. Sign in with your Google account (the same one you used to create the Firebase project). Come back to the terminal after login.

---

## STEP 7 — Initialize Firebase in the Project

```powershell
firebase use --add
```

Select your project from the list (e.g., phishguard-xxx) and give it the alias "default".

---

## STEP 8 — Run Locally (with Emulators)

Open TWO terminal windows at `C:\Projects\phishguard`:

**Terminal 1 — Firebase Emulators:**
```powershell
firebase emulators:start
```
Wait until you see "All emulators ready". Emulator UI will be at http://localhost:4000

**Terminal 2 — React App:**
```powershell
npm start
```

Browser opens at http://localhost:3000 — PhishGuard is running!

> NOTE: When running with emulators, data stays local and is wiped on restart.
> To connect the React app to local emulators, add this to src\firebase.ts
> after the Firebase initialization:
> 
> import { connectFirestoreEmulator } from 'firebase/firestore';
> import { connectAuthEmulator } from 'firebase/auth';
> import { connectFunctionsEmulator } from 'firebase/functions';
> connectAuthEmulator(auth, 'http://localhost:9099');
> connectFirestoreEmulator(db, 'localhost', 8080);
> connectFunctionsEmulator(functions, 'localhost', 5001);
> 
> (Remove these lines before deploying to production)

---

## STEP 9 — Set Yourself as Admin

After your first login on the running app:

1. Go to https://console.firebase.google.com
2. Select your project → Firestore Database
3. Click the `users` collection → click your document (it's your UID)
4. Find the `role` field → click the pencil icon → change `"user"` to `"admin"` → Update
5. Refresh the app — you'll now have access to the Admin panel

---

## STEP 10 — Deploy to Production

When you're ready to go live:

```powershell
# Build the React app for production
npm run build

# Deploy everything (hosting + functions + firestore rules)
firebase deploy
```

After deploy completes, you'll see:
```
Hosting URL: https://phishguard-xxx.web.app
```

That's your live URL — share it with your evaluators!

---

## STEP 11 — Enable Vertex AI (for AI feature)

The AI analysis uses Vertex AI Gemini. To enable it:

1. Go to https://console.cloud.google.com
2. Select your Firebase project from the dropdown
3. Search "Vertex AI API" → Enable it
4. Search "Cloud Functions API" → Enable it (if not already)
5. Done — your Cloud Functions will automatically have Vertex AI access

---

## Common Windows Errors & Fixes

| Error | Fix |
|---|---|
| `'firebase' is not recognized` | Close and reopen terminal after `npm install -g firebase-tools` |
| `npm : execution policy` error | Run `Set-ExecutionPolicy RemoteSigned -Scope CurrentUser` |
| `Port 3000 already in use` | Type `Y` when prompted to use port 3001 instead |
| `ENOENT: no such file` in functions | Make sure you ran `cd functions && npm install && npm run build` |
| Firebase login opens browser but nothing happens | Try `firebase login --no-localhost` |
| `Error: could not handle the request` in Functions | Check Firebase Console → Functions → Logs for the actual error |
| Emulators crash on start | Make sure no other app is using ports 9099, 8080, 5001, 5000 |

---

## Recommended: Install VS Code

For the best development experience, install Visual Studio Code:
https://code.visualstudio.com/download

Open the project:
```powershell
cd C:\Projects\phishguard
code .
```

Recommended VS Code extensions:
- ESLint
- Prettier
- TypeScript and JavaScript Language Features (built-in)
- Firebase Explorer
