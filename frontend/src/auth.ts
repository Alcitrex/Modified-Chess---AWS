/*
 * Username + password sign-in against the Cognito user pool, using plain fetch calls to the
 * Cognito API (no auth library). Tokens are kept in localStorage so a reload stays signed in.
 * When the VITE_* settings are missing (e.g. local dev without .env.local), auth is off and
 * the game runs without a login, saving to localStorage as before.
 */
import { config } from "./config";

const SESSION_KEY = "modified-chess-session";
const REFRESH_MARGIN_MS = 60_000;

export const authEnabled = Boolean(config.apiUrl && config.userPoolId && config.userPoolClientId);

interface Session {
    username: string;
    idToken: string;
    refreshToken: string;
    /** When the ID token expires, in ms since the epoch. */
    expiresAt: number;
}

interface AuthenticationResult {
    IdToken: string;
    RefreshToken?: string;
    ExpiresIn: number;
}

export class AuthError extends Error {}

const MESSAGES: Record<string, string> = {
    NotAuthorizedException: "Wrong username or password.",
    UserNotFoundException: "Wrong username or password.",
    UsernameExistsException: "That username is taken.",
    InvalidPasswordException: "Password needs at least 8 characters, with a lowercase letter and a number.",
    InvalidParameterException: "Username or password isn't allowed. Check the length and characters.",
    TooManyRequestsException: "Too many attempts. Wait a moment and try again.",
    LimitExceededException: "Too many attempts. Wait a moment and try again.",
};

async function cognito<T>(action: string, body: object): Promise<T> {
    const region = config.userPoolId!.split("_")[0];
    let response: Response;
    try {
        response = await fetch(`https://cognito-idp.${region}.amazonaws.com/`, {
            method: "POST",
            headers: {
                "Content-Type": "application/x-amz-json-1.1",
                "X-Amz-Target": `AWSCognitoIdentityProviderService.${action}`,
            },
            body: JSON.stringify(body),
        });
    } catch {
        throw new AuthError("Could not reach the sign-in service. Check your connection.");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const type = String(data.__type ?? "").split("#").pop() ?? "";
        throw new AuthError(MESSAGES[type] ?? data.message ?? "Something went wrong. Try again.");
    }
    return data as T;
}

function readSession(): Session | null {
    try {
        const text = localStorage.getItem(SESSION_KEY);
        return text ? JSON.parse(text) as Session : null;
    } catch {
        return null;
    }
}

function writeSession(session: Session | null): void {
    try {
        if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        else localStorage.removeItem(SESSION_KEY);
    } catch (error) {
        console.warn("Could not store the sign-in session", error);
    }
}

function toSession(username: string, result: AuthenticationResult, refreshToken: string): Session {
    return {
        username,
        idToken: result.IdToken,
        refreshToken,
        expiresAt: Date.now() + result.ExpiresIn * 1000,
    };
}

export function currentUsername(): string | null {
    return readSession()?.username ?? null;
}

export async function signIn(username: string, password: string): Promise<void> {
    const response = await cognito<{ AuthenticationResult?: AuthenticationResult }>("InitiateAuth", {
        AuthFlow: "USER_PASSWORD_AUTH",
        ClientId: config.userPoolClientId,
        AuthParameters: { USERNAME: username, PASSWORD: password },
    });
    const result = response.AuthenticationResult;
    if (!result?.RefreshToken) throw new AuthError("Sign-in needs an extra step this game doesn't support.");
    writeSession(toSession(username, result, result.RefreshToken));
}

/** Creates the account (it is confirmed automatically) and signs in. */
export async function signUp(username: string, password: string): Promise<void> {
    await cognito("SignUp", {
        ClientId: config.userPoolClientId,
        Username: username,
        Password: password,
    });
    await signIn(username, password);
}

export function signOut(): void {
    writeSession(null);
}

/** A valid ID token for the API, refreshed if it is about to expire. Throws if signed out. */
export async function getIdToken(): Promise<string> {
    const session = readSession();
    if (!session) throw new AuthError("Not signed in.");
    if (Date.now() < session.expiresAt - REFRESH_MARGIN_MS) return session.idToken;

    try {
        const response = await cognito<{ AuthenticationResult: AuthenticationResult }>("InitiateAuth", {
            AuthFlow: "REFRESH_TOKEN_AUTH",
            ClientId: config.userPoolClientId,
            AuthParameters: { REFRESH_TOKEN: session.refreshToken },
        });
        // A refresh doesn't return a new refresh token, so keep the current one
        const refreshed = toSession(session.username, response.AuthenticationResult, session.refreshToken);
        writeSession(refreshed);
        return refreshed.idToken;
    } catch (error) {
        // Only a rejected refresh token means the session is over; a network error should not sign anyone out
        if (error instanceof AuthError && error.message === MESSAGES.NotAuthorizedException) writeSession(null);
        throw error;
    }
}
