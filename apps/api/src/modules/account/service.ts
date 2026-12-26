import { isAPIError } from "better-auth/api";
import type { Auth } from "../../auth";
import { ApiError } from "../../middleware/error";

/** Личные данные удаляет каскад внешних ключей. Возвращает cookie, которые нужно стереть. */
export async function deleteAccount(auth: Auth, headers: Headers, password: string) {
  try {
    const result = await auth.api.deleteUser({ headers, body: { password }, returnHeaders: true });
    return result.headers.getSetCookie();
  } catch (err) {
    if (isAPIError(err) && err.body?.code === "INVALID_PASSWORD") {
      throw new ApiError(403, "FORBIDDEN", "Wrong password");
    }
    // Access-токен ещё действует, а сессия уже закрыта на другом устройстве.
    if (isAPIError(err) && err.statusCode === 401) {
      throw new ApiError(401, "UNAUTHORIZED", "Sign in required");
    }
    throw err;
  }
}
