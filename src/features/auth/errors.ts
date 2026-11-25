type AuthErrorLike = { status?: number; code?: string };

// Messages never reveal whether an account exists.
export function authErrorMessage(error: AuthErrorLike): string {
  if (
    error.status === 429 ||
    error.code === "over_request_rate_limit" ||
    error.code === "over_email_send_rate_limit"
  ) {
    return "För många försök. Vänta en stund och försök igen.";
  }
  switch (error.code) {
    case "invalid_credentials":
      return "Fel e-postadress eller lösenord.";
    case "mfa_verification_failed":
    case "mfa_challenge_expired":
      return "Koden stämmer inte. Kontrollera att klockan i din telefon går rätt och försök igen.";
    case "weak_password":
      return "Lösenordet är för svagt. Välj ett längre lösenord.";
    case "same_password":
      return "Det nya lösenordet måste skilja sig från det nuvarande.";
    case "otp_expired":
      return "Länken är ogiltig eller har gått ut. Be om en ny.";
    case "session_expired":
    case "session_not_found":
      return "Din session har gått ut. Logga in igen.";
    default:
      return "Något gick fel. Försök igen.";
  }
}
