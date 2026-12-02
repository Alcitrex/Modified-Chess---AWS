/*
 * Login screen. requireLogin() resolves once the player is signed in; with auth turned off
 * (no VITE_* settings) it resolves straight away and nothing is shown.
 */
import { AuthError, authEnabled, currentUsername, getIdToken, signIn, signOut, signUp } from "./auth";

const overlay = document.querySelector<HTMLElement>("#auth-overlay")!;
const form = document.querySelector<HTMLFormElement>("#auth-form")!;
const usernameInput = document.querySelector<HTMLInputElement>("#auth-username")!;
const passwordInput = document.querySelector<HTMLInputElement>("#auth-password")!;
const errorText = document.querySelector<HTMLElement>("#auth-error")!;
const signInButton = document.querySelector<HTMLButtonElement>("#auth-signin")!;
const signUpButton = document.querySelector<HTMLButtonElement>("#auth-signup")!;
const accountBar = document.querySelector<HTMLElement>("#account-bar")!;
const accountName = document.querySelector<HTMLElement>("#account-name")!;
const signOutButton = document.querySelector<HTMLButtonElement>("#sign-out")!;

function showAccountBar(username: string): void {
    accountName.textContent = username;
    accountBar.hidden = false;
    // Signing out reloads, so the next player never sees the previous player's board
    signOutButton.onclick = () => {
        signOut();
        location.reload();
    };
}

export async function requireLogin(): Promise<void> {
    if (!authEnabled) return;

    const existing = currentUsername();
    if (existing) {
        try {
            await getIdToken();   // refreshes an old token; fails if the session has expired
        } catch {
            // getIdToken clears the session when it is rejected; anything else (e.g. offline) keeps it
        }
        if (currentUsername()) {
            showAccountBar(existing);
            return;
        }
    }

    overlay.hidden = false;
    usernameInput.focus();

    return new Promise<void>(resolve => {
        async function attempt(action: typeof signIn): Promise<void> {
            const username = usernameInput.value.trim();
            if (!form.reportValidity()) return;

            errorText.textContent = "";
            signInButton.disabled = signUpButton.disabled = true;
            try {
                await action(username, passwordInput.value);
            } catch (error) {
                errorText.textContent = error instanceof AuthError ? error.message : "Something went wrong. Try again.";
                signInButton.disabled = signUpButton.disabled = false;
                return;
            }
            passwordInput.value = "";
            overlay.hidden = true;
            showAccountBar(username);
            resolve();
        }

        form.onsubmit = event => {
            event.preventDefault();
            void attempt(signIn);
        };
        signUpButton.onclick = () => void attempt(signUp);
    });
}
