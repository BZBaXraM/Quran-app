import { getRequestConfig } from "next-intl/server";
import messages from "../../messages/az.json";

export default getRequestConfig(async () => ({
  locale: "az",
  timeZone: "Asia/Baku",
  messages,
}));
