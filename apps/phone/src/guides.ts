/** Words and pictures for tinting the whole phone. `{wind}`, `{bed}` and `{wake}` become the user's own times. */
import type { Phone } from './state.ts';

/** One line in a picture: its label and what should show beside it. */
type Row = [label: string, shows: 'on' | 'off' | 'tick' | 'plain' | 'full' | 'red' | `=${string}`];
export interface Step { text: string; title: string; rows: Row[] }
export interface Guide { heading: string; intro?: string; steps: Step[]; tip?: [bold: string, rest: string] }

export const GUIDES: Record<Phone, Guide[]> = {
  ios: [
    {
      heading: 'Red screen with three clicks',
      intro: 'The quickest switch on an iPhone. It works in every app.',
      steps: [
        { text: 'Open Settings, Accessibility, Display & Text Size, then Color Filters. Turn it on.', title: 'Color Filters', rows: [['Color Filters', 'on']] },
        { text: 'Choose Color Tint, the last one. Slide Intensity all the way up, then move Hue until the screen is red.', title: 'Color Filters', rows: [['Grayscale', 'plain'], ['Color Tint', 'tick'], ['Intensity', 'full'], ['Hue', 'red']] },
        { text: 'Turn Color Filters off again. Your tint is saved.', title: 'Color Filters', rows: [['Color Filters', 'off']] },
        { text: 'Go to Settings, Accessibility, Accessibility Shortcut, and choose only Color Filters.', title: 'Accessibility Shortcut', rows: [['Color Filters', 'tick'], ['Reduce Motion', 'plain']] },
        { text: 'Click the side button three times, any time, to switch red on or off. On an iPhone SE, use the Home button.', title: 'Three clicks', rows: [['Your whole screen', 'red']] },
      ],
      tip: ['Screen turned gray?', 'Grayscale is selected. Go back to step 2 and choose Color Tint.'],
    },
    {
      heading: 'Warm evenings on their own',
      steps: [
        { text: 'Open Settings, Display & Brightness, then Night Shift.', title: 'Display & Brightness', rows: [['Night Shift', 'plain']] },
        { text: 'Turn on Scheduled and set it from {wind} to {wake}.', title: 'Night Shift', rows: [['Scheduled', 'on'], ['From', '={wind}'], ['To', '={wake}']] },
        { text: 'Slide the color all the way to More Warm, and lower your brightness too.', title: 'Night Shift', rows: [['More Warm', 'full']] },
      ],
      tip: ['Use one at a time.', 'Apple says Night Shift switches color filters off. If red drops out at night, turn off the Night Shift schedule.'],
    },
  ],
  and: [
    {
      heading: 'On and off from the top of the screen',
      steps: [
        { text: 'Swipe down twice from the top, then tap the pencil or Edit.', title: 'Quick Settings', rows: [['Edit', 'plain']] },
        { text: 'Drag Night Light and Extra Dim to the top row. Samsung calls Night Light “Eye comfort shield”.', title: 'Quick Settings', rows: [['Night Light', 'off'], ['Extra Dim', 'off']] },
        { text: 'Swipe down and tap them, any time, to switch on or off.', title: 'Quick Settings', rows: [['Night Light', 'on'], ['Extra Dim', 'on']] },
      ],
    },
    {
      heading: 'Warm evenings on their own',
      steps: [
        { text: 'Open Settings, Display, then Night Light.', title: 'Display', rows: [['Night Light', 'plain']] },
        { text: 'Choose Schedule, Custom time, and set it from {wind} to {wake}.', title: 'Night Light', rows: [['Schedule', '=Custom time'], ['Start time', '={wind}'], ['End time', '={wake}']] },
        { text: 'Move the intensity slider to the warmest end.', title: 'Night Light', rows: [['Intensity', 'full']] },
      ],
      tip: ['Can’t find it?', 'Names differ by phone maker. Search Settings for “night” or “eye comfort”.'],
    },
  ],
};

/** Optional and iPhone only: lets this page run the switch. */
export const SHORTCUTS: Guide = {
  heading: 'Optional: switch it from this app',
  intro: 'Finish the red screen steps first. Then make two shortcuts, once.',
  steps: [
    { text: 'Open the Shortcuts app, tap +, and name the new shortcut exactly Light Tuner On.', title: 'Shortcuts', rows: [['Light Tuner On', 'plain']] },
    { text: 'Search for Set Color Filters, add it, and set it to Turn On.', title: 'Light Tuner On', rows: [['Set Color Filters', '=Turn On']] },
    { text: 'Make a second one named Light Tuner Off, with Set Color Filters set to Turn Off.', title: 'Light Tuner Off', rows: [['Set Color Filters', '=Turn Off']] },
    { text: 'Come back here and tap Turn on below. Your phone may ask if this page can open Shortcuts. Allow it.', title: 'Light Tuner', rows: [['Turn on', 'red']] },
  ],
  tip: ['Leave Night Shift out.', 'It would switch the red tint off again.'],
};

/** Walks back every step above, in the order that clears the most common problem first. */
export const UNDO: Record<Phone, Step[]> = {
  ios: [
    { text: 'Screen is red: click the side button three times.', title: 'Three clicks', rows: [['Your whole screen', '=True color']] },
    { text: 'Gray, or still red: open Settings, Accessibility, Display & Text Size, Color Filters, and turn it off.', title: 'Color Filters', rows: [['Color Filters', 'off']] },
    { text: 'Still dim: on the page before that, turn Reduce White Point off. Then raise your brightness.', title: 'Display & Text Size', rows: [['Reduce White Point', 'off']] },
    { text: 'Still warm: open Settings, Display & Brightness, Night Shift. Turn off Scheduled and the manual switch.', title: 'Night Shift', rows: [['Scheduled', 'off'], ['Manually Enable Until Tomorrow', 'off']] },
    { text: 'To remove the three clicks: open Settings, Accessibility, Accessibility Shortcut, and tap Color Filters to clear its tick.', title: 'Accessibility Shortcut', rows: [['Color Filters', 'plain']] },
    { text: 'If you made the two shortcuts, hold each one in the Shortcuts app and choose Delete.', title: 'Shortcuts', rows: [['All Shortcuts', '=Empty']] },
  ],
  and: [
    { text: 'Swipe down twice from the top and turn off Night Light and Extra Dim.', title: 'Quick Settings', rows: [['Night Light', 'off'], ['Extra Dim', 'off']] },
    { text: 'Still warm: open Settings, Display, Night Light, and set Schedule to None.', title: 'Night Light', rows: [['Schedule', '=None']] },
    { text: 'Gray or odd colors: open Settings, Accessibility, Color and motion, Color correction, and turn it off.', title: 'Color correction', rows: [['Use color correction', 'off']] },
    { text: 'Still dim: raise the brightness slider at the top of the screen.', title: 'Quick Settings', rows: [['Brightness', 'full']] },
  ],
};
