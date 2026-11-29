# Visual assets

## When it applies
Any app icon, favicon, logo, illustration, mascot, avatar, custom emoji art or mockup picture, and every generated image (kit `image` role, Codex). Small UI icons (buttons, menus) come from the project's icon library or a simple SVG, not from image generation.

## Standards
- **Apple app icons**: one 1024x1024 px square master, no transparency, no pre-rounded corners (the system applies the mask); keep detail readable at small sizes. Why: App Store and the OS render it at many sizes. Source: https://developer.apple.com/design/human-interface-guidelines/app-icons
- **Android adaptive icons**: separate foreground and background layers, 108x108 dp with the key art inside the central 66x66 dp safe zone; add a monochrome layer for themed icons. Why: launchers crop to different shapes. Source: https://developer.android.com/develop/ui/views/launch/icon_design_adaptive
- **Web app manifest icons**: at least 192x192 and 512x512 PNG, plus a `maskable` icon with art inside the safe zone. Why: install prompts and home screens need them. Source: https://www.w3.org/TR/appmanifest/#icons-member
- **Favicons**: `favicon.ico` (16, 32, 48 px), a 180x180 `apple-touch-icon.png`, and an SVG favicon where possible. Why: browsers and devices pick different files. Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/rel#icon
- **Text alternatives (WCAG 2.2 1.1.1)**: every meaningful image has alt text that says what it shows or does; decorative images use empty alt. Why: screen reader users get the same meaning. Source: https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html
- **Non-text contrast (WCAG 2.2 1.4.11)**: icons and graphics needed to understand the UI reach 3:1 contrast with what is next to them. Why: low-vision users can see them. Source: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
- **Generated image policy and provenance**: follow the generator's usage policies (no real people without consent, no trademarks or logos of others, no deceptive content); keep every prompt in `assets/images/PROMPTS.md` with date, tool and file names. Why: you can show where an image came from and remake it. Source: https://openai.com/policies/usage-policies/

## Kit practice
- Image brief: use, final sizes, background, palette (from design tokens), style reference path, exact text, count, file names under `assets/images/`.
- For a set, make one anchor image first and pass it as the style reference for the rest.
- Generators return large PNGs (about 1024 px); make small sizes by resizing, never by asking for a tiny image.
- The lead views every image before use; at most 2 revision rounds, then ask the user.
- Client work: the client approves style and rights before generated images ship.

## Rules worth keeping
- (none yet)
