/**
 * Lynx design language: "Paper & Ink".
 *
 * A read-it-later app is a reading room, so the UI borrows from print:
 * warm paper surfaces, ink-coloured text, a serif for anything you read,
 * a monospace for datelines and metadata, and a single ember accent
 * (taken from the lynx's coat) used sparingly for state and action.
 *
 * See DESIGN.md at the repo root for the full rationale and rules.
 */
import {
  ActionIcon,
  Anchor,
  AppShell,
  Badge,
  Blockquote,
  Button,
  Card,
  createTheme,
  CSSVariablesResolver,
  Drawer,
  Kbd,
  MantineColorsTuple,
  Menu,
  Modal,
  NavLink,
  Pagination,
  Paper,
  Popover,
  Progress,
  SegmentedControl,
  Tabs,
  Title,
  Tooltip,
} from "@mantine/core";
import classes from "./theme.module.css";

/** Accent. Lynx coat ember: used for primary actions, active state, unread. */
const ember: MantineColorsTuple = [
  "#fdf4ee",
  "#f8e3d6",
  "#f0c4a9",
  "#e7a379",
  "#df8650",
  "#d97337",
  "#c8622a",
  "#a84f21",
  "#88401c",
  "#6a3217",
];

/** Light neutrals. Warm, slightly yellowed paper instead of cool grey. */
const paper: MantineColorsTuple = [
  "#f9f7f2",
  "#f1eee6",
  "#e6e1d6",
  "#d7d0c2",
  "#bdb4a3",
  "#9b9282",
  "#7a7264",
  "#5d564b",
  "#423d35",
  "#2a2620",
];

/** Dark neutrals. Mantine's `dark` scale drives dark mode surfaces and text. */
const ink: MantineColorsTuple = [
  "#e9e4da",
  "#bcb5a8",
  "#918a7e",
  "#6c665c",
  "#4b4640",
  "#38342f",
  "#2b2825",
  "#211f1c",
  "#1a1816",
  "#121110",
];

/** Highlighter yellow, used for saved highlights. */
const marker: MantineColorsTuple = [
  "#fff9e0",
  "#fdf0b8",
  "#fae38a",
  "#f6d45a",
  "#f1c633",
  "#e6b51c",
  "#c99a10",
  "#a17b0b",
  "#7a5d08",
  "#544005",
];

/** Muted sage, for success states so they don't fight the accent. */
const moss: MantineColorsTuple = [
  "#f1f5ef",
  "#dfe8da",
  "#bfd1b4",
  "#9db98c",
  "#81a46b",
  "#6f9657",
  "#5f834a",
  "#4d6b3c",
  "#3c5430",
  "#2b3c22",
];

export const FONT_SANS =
  "'Inter Variable', Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
export const FONT_SERIF =
  "'Newsreader Variable', Newsreader, 'Iowan Old Style', 'Palatino Linotype', Georgia, serif";
export const FONT_MONO =
  "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace";

export const theme = createTheme({
  primaryColor: "ember",
  // Dark mode uses the same shade as light. Mantine's autoContrast picks the
  // text colour from the *light* shade for both schemes, so filled components
  // always get white text; ember.5 + white is ~3.2:1, ember.7 + white ~5.4:1.
  primaryShade: { light: 7, dark: 7 },
  autoContrast: true,
  luminanceThreshold: 0.4,
  colors: {
    ember,
    gray: paper,
    dark: ink,
    yellow: marker,
    green: moss,
  },
  white: "#fffdf9",
  black: "#1f1c18",

  fontFamily: FONT_SANS,
  fontFamilyMonospace: FONT_MONO,
  headings: {
    fontFamily: FONT_SERIF,
    fontWeight: "560",
    sizes: {
      h1: { fontSize: "2.5rem", lineHeight: "1.1" },
      h2: { fontSize: "1.875rem", lineHeight: "1.15" },
      h3: { fontSize: "1.5rem", lineHeight: "1.2" },
      h4: { fontSize: "1.25rem", lineHeight: "1.25" },
      h5: { fontSize: "1.0625rem", lineHeight: "1.3" },
      h6: { fontSize: "0.9375rem", lineHeight: "1.35" },
    },
  },

  defaultRadius: "sm",
  radius: {
    xs: "2px",
    sm: "4px",
    md: "6px",
    lg: "10px",
    xl: "16px",
  },
  shadows: {
    xs: "0 1px 0 rgba(42, 38, 32, 0.04)",
    sm: "0 1px 2px rgba(42, 38, 32, 0.06)",
    md: "0 4px 12px -2px rgba(42, 38, 32, 0.10)",
    lg: "0 12px 32px -6px rgba(42, 38, 32, 0.16)",
    xl: "0 24px 48px -12px rgba(42, 38, 32, 0.22)",
  },
  cursorType: "pointer",
  focusRing: "auto",
  defaultGradient: { from: "ember.6", to: "ember.8", deg: 135 },

  other: {
    fontSerif: FONT_SERIF,
  },

  components: {
    AppShell: AppShell.extend({
      classNames: {
        header: classes.appShellHeader,
        navbar: classes.appShellNavbar,
      },
    }),
    ActionIcon: ActionIcon.extend({
      defaultProps: { variant: "subtle", color: "gray" },
    }),
    Anchor: Anchor.extend({
      defaultProps: { underline: "hover" },
    }),
    Badge: Badge.extend({
      defaultProps: { variant: "light", radius: "sm" },
      classNames: { root: classes.badge },
    }),
    Blockquote: Blockquote.extend({
      defaultProps: { color: "ember", radius: 0, iconSize: 0 },
      classNames: { root: classes.blockquote },
    }),
    Button: Button.extend({
      defaultProps: { radius: "sm" },
      classNames: { root: classes.button },
    }),
    Card: Card.extend({
      defaultProps: { radius: "md", shadow: undefined },
      classNames: { root: classes.card },
    }),
    Drawer: Drawer.extend({
      classNames: { title: classes.modalTitle },
    }),
    Kbd: Kbd.extend({
      classNames: { root: classes.kbd },
    }),
    Menu: Menu.extend({
      defaultProps: { shadow: "md", radius: "md" },
    }),
    Modal: Modal.extend({
      defaultProps: { radius: "md", overlayProps: { blur: 2 } },
      classNames: { title: classes.modalTitle },
    }),
    NavLink: NavLink.extend({
      classNames: { root: classes.navLink, label: classes.navLinkLabel },
    }),
    Pagination: Pagination.extend({
      defaultProps: { radius: "sm" },
    }),
    Paper: Paper.extend({
      classNames: { root: classes.paper },
    }),
    Popover: Popover.extend({
      defaultProps: { shadow: "md", radius: "md" },
    }),
    Progress: Progress.extend({
      defaultProps: { color: "ember" },
    }),
    SegmentedControl: SegmentedControl.extend({
      defaultProps: { radius: "sm" },
    }),
    Tabs: Tabs.extend({
      defaultProps: { color: "ember" },
      classNames: { tab: classes.tab, list: classes.tabsList },
    }),
    Title: Title.extend({
      classNames: { root: classes.title },
    }),
    Tooltip: Tooltip.extend({
      defaultProps: { openDelay: 250, radius: "sm", fz: "xs" },
    }),
  },
});

/**
 * Semantic surface tokens. Components should reach for these rather than raw
 * palette steps so light and dark stay in step.
 */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {
    "--indicator-z-index": "25",
    "--lynx-font-serif": FONT_SERIF,
    "--lynx-font-mono": FONT_MONO,
  },
  light: {
    "--mantine-color-body": "#f6f3ec",
    "--mantine-color-text": "#1f1c18",
    "--mantine-color-dimmed": "#6f675a",
    "--mantine-color-default-border": "#e2ddd1",
    "--lynx-surface": "#fffdf9",
    "--lynx-chrome": "rgba(246, 243, 236, 0.92)",
    "--lynx-rule": "#e2ddd1",
    "--lynx-rule-strong": "#cfc8b9",
    "--lynx-muted": "#6f675a",
    "--lynx-ink": "#1f1c18",
    "--lynx-accent": "var(--mantine-color-ember-7)",
    "--lynx-accent-soft": "var(--mantine-color-ember-0)",
    "--lynx-highlight": "#fbe9a6",
    "--lynx-code-bg": "#efebe2",
  },
  dark: {
    "--mantine-color-body": "#1a1816",
    "--mantine-color-text": "#e9e4da",
    "--mantine-color-dimmed": "#918a7e",
    "--mantine-color-default-border": "#34302b",
    "--lynx-surface": "#211f1c",
    "--lynx-chrome": "rgba(26, 24, 22, 0.92)",
    "--lynx-rule": "#34302b",
    "--lynx-rule-strong": "#4b4640",
    "--lynx-muted": "#918a7e",
    "--lynx-ink": "#e9e4da",
    "--lynx-accent": "var(--mantine-color-ember-4)",
    "--lynx-accent-soft": "rgba(217, 115, 55, 0.14)",
    "--lynx-highlight": "rgba(241, 198, 51, 0.32)",
    "--lynx-code-bg": "#26231f",
  },
});
