// Installs the Sellf config provider. Players already on the page read their config
// after all statically imported modules have run, so entry.ts can import this anywhere.
import { setConfigProviderForElement } from "../../packages/core/src/playerstack-element";
import { createSellfConfigProvider } from "../../packages/plugin-sellf-adapter/src/index";

setConfigProviderForElement(
  createSellfConfigProvider({
    baseUrl: "https://sellf.app",
    // fetchOptions: { credentials: "include" }, // if your endpoint needs cookies
  }),
);
