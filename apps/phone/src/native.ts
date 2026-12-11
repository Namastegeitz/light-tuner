/** The Android app shows this same page and adds `LightTunerPhone`. In a browser it is missing, and everything here does nothing. */
interface Bridge {
  state(): string;
  load(): string;
  save(json: string): void;
  setOn(on: boolean): void;
  preview(at: number): void;
  setOption(name: string, value: boolean): void;
  openNightLight(): void;
  addTile(): void;
  torch(on: boolean): void;
  theme(red: number, green: number, blue: number): void;
  panel(open: boolean): void;
  stage(on: boolean, full: boolean): void;
}
export interface PhoneState {
  /** True only while the layer is really on the screen. */
  on: boolean;
  paused: boolean;
  /** Android lets this app draw over others. */
  allowed: boolean;
  notes: boolean;
  canAddTile: boolean;
  dimTorch: boolean;
  phoneColors: boolean;
  warmer: boolean;
  remindWind: boolean;
  remindBreak: boolean;
}

export const phone: Bridge | null = (window as { LightTunerPhone?: Bridge }).LightTunerPhone ?? null;
if (phone) document.documentElement.dataset['app'] = 'android';
export const phoneState = (): PhoneState | null => (phone ? (JSON.parse(phone.state()) as PhoneState) : null);

/** Lets the app call into the page: when the real state changes, and when the user presses Back. */
export function listen(changed: () => void, back: () => boolean): void {
  if (phone) Object.assign(window, { lightTunerChanged: changed, lightTunerBack: back });
}

/** The iPhone app shows this same page and adds `LightTunerIOS`. It cannot tint the whole phone, so the page keeps its own tint. */
export interface AppleHost {
  /** The page's saved state when the app opened. */
  saved: string;
  /** The phone has a flashlight that can be set low. */
  torch: boolean;
  /** Wind-down reminders are on and allowed. */
  reminders: boolean;
  post(message: Record<string, unknown>): void;
}
export const apple: AppleHost | null = (window as { LightTunerIOS?: AppleHost }).LightTunerIOS ?? null;
if (apple) document.documentElement.dataset['app'] = 'ios';
