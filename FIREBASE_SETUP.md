# Firebase Bonus Setup

This project already contains Firebase Auth, Firestore leaderboard, cloud progress save/restore, and Hosting config for `webmario-3bb13`.

## In Firebase Console

1. Authentication: enable Email/Password.
2. Firestore Database: create a database.
3. Firestore Rules: deploy the included `firestore.rules`.

## In Cocos Creator

1. Open `NewProject`.
2. Build as Web Mobile.
3. Use game name `WebMario`.
4. Build path should stay `./build`.

## Deploy

From `NewProject`:

```bat
firebase login
firebase deploy
```

The hosted game will use `build/web-mobile` because `firebase.json` points Hosting there.

## How To Test

1. Open the hosted page or Cocos Web preview.
2. Click `ACCOUNT`.
3. Use `SIGN UP` to create an email/password account.
4. Play and finish or lose a game.
5. Open `LEADERBOARD`; cloud scores should appear.
6. During gameplay press `S` to save progress.
7. Return to menu and click `LOAD SAVE` to restore progress.

If sign-up/login reports an API key error, copy the Firebase config text from the Firebase console again and replace the `firebaseConfig` block in `assets/scripts/GameManager.ts`.
