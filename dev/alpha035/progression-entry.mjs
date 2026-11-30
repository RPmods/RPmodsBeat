import {api} from "./progression-ui.mjs";
import * as gacha from "./gacha-local.mjs";

if (window.RPB_DEV_MODE) {
  window.RPBProgress = api;
  window.RPBGacha = gacha;
  window.RPBProgressReady = Promise.resolve(true);
}
