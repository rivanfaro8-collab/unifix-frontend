# Unifix UI update

This is a source-only update based on the supplied Unifix source and older ZankoBook project. It does not contain .env, node_modules, Android native files, or changes to package.json.

## Apply from the frontend project directory in PowerShell

1. Save the ZIP in the frontend directory (for example D:\u).
2. Check git status and commit or back up existing work.
3. Expand-Archive -LiteralPath .\unifix-ui-update.zip -DestinationPath . -Force
4. Remove-Item -LiteralPath 'src/app/(main)/index.tsx', 'src/app/explore.tsx' -ErrorAction SilentlyContinue

The old main index is replaced by dashboard.tsx to avoid duplicate index routes. The Expo sample Explore screen is retired.

5. Run npx expo start --dev-client --localhost (with adb reverse tcp:8081 tcp:8081 if using USB). If Metro was already open, restart it.
6. Run npx tsc --noEmit after Expo has refreshed its typed routes. No native rebuild or dependency installation is intended.

## Test

- Login with the existing development account. Verify Dashboard and Profile tabs.
- Check profile's name, email, phone, account type, roles and assigned scope names. Users without a scope display Not assigned.
- Toggle dark/light modes, select En/Ar/Ku, and verify the preference survives reopening.
- Open and close the sidebar; navigate to Profile and use logout.
- Check account password change with a disposable test account, not your only admin account.
- Forgot password calls POST /auth/forget-password. Actual email delivery/reset link handling depends on the backend mail configuration. It is NOT a complete mobile deep-link reset flow.

The original teal palette and old form/card/navigation styles are reused. No ZankoBook logos, old course features, dynamic theme icons or additional theme colors are included. Profile uses login response data rather than guessing scope names. Translation applies to the shared UI; backend-supplied strings may still be in English. As in the old project, header/tab/drawer layout remains left-to-right. Android system navigation is left available. The auth store still uses its original in-memory login state; a full process restart requires login again.

Static import and palette checks passed. Full TypeScript and Android runtime testing must be done on your existing project because this source-only archive does not include installed SDK dependencies.
