import { describe, expect, test } from "bun:test";
import { springPhysics } from "../src/contract/spring";
import { TS_HEADER } from "../src/generate/header";
import { readableAction } from "../src/generate/readable-action";
import { buildThemeSet } from "../src/generate/theme";
import { generateFlutter, member, slotSize, withMaterialImport } from "../src/stacks/flutter/generate";
import { hooksSource } from "../src/stacks/flutter/hooks";
import { HARNESS_SOURCE } from "../src/stacks/flutter/harness";
import { docFrom, hexColor, partnerTokens, validTokens, withCompanion } from "./helpers";

const dartFor = (tokens: any, googleFonts = true) => {
  const files = generateFlutter(buildThemeSet(docFrom(tokens)), { googleFonts });
  expect(files.map((f) => f.path)).toEqual(["motif_theme.dart"]);
  return files[0]!.content;
};

describe("generateFlutter, the test guide (no variants)", () => {
  const dart = dartFor(validTokens());

  test("starts with Motif's header and imports Material", () => {
    expect(dart.startsWith(TS_HEADER + "\n")).toBe(true);
    expect(dart).toContain("import 'package:flutter/material.dart';");
    expect(dart).not.toContain("material_ui");
  });

  test("an app on material_ui (Flutter 3.47 and later) gets Material from there: its ThemeData is a different type", () => {
    const [file] = generateFlutter(buildThemeSet(docFrom(validTokens())), { googleFonts: true, materialUi: true });
    expect(file!.content).toContain("import 'package:material_ui/material_ui.dart';");
    expect(file!.content).not.toContain("package:flutter/material.dart");
  });

  test("colours: a theme extension with one field per role, light and dark", () => {
    expect(dart).toContain("class MotifColors extends ThemeExtension<MotifColors>");
    expect(dart).toContain("final Color textPrimary;");
    expect(dart).toContain("final Color onActionPrimary;");
    expect(dart).toContain("static const MotifColors light = MotifColors(");
    expect(dart).toContain("static const MotifColors dark = MotifColors(");
    expect(dart).toContain("actionPrimary: Color(0xFF4338CA),"); // light
    expect(dart).toContain("actionPrimary: Color(0xFF818CF8),"); // dark
    expect(dart).toContain("static MotifColors of(BuildContext context)");
    expect(dart).toContain("MotifColors copyWith({");
    expect(dart).toContain("textPrimary: Color.lerp(textPrimary, other.textPrimary, t)!,");
  });

  test("the colour scheme is explicit and comes from the roles", () => {
    expect(dart).not.toContain("fromSeed");
    for (const line of [
      "primary: colors.actionPrimary,",
      "onPrimary: colors.onActionPrimary,",
      "secondary: colors.actionSecondary,",
      "onSecondary: colors.onActionSecondary,",
      "error: colors.danger,",
      "onError: colors.onDanger,",
      "surface: colors.surface,",
      "onSurface: colors.textPrimary,",
      "onSurfaceVariant: colors.textSecondary,",
      "surfaceContainerLow: colors.background,",
      "surfaceContainer: colors.surface,",
      "surfaceContainerHigh: colors.surfaceRaised,",
      "surfaceContainerHighest: colors.surfaceRaised,",
      "outline: colors.border,",
      "outlineVariant: colors.border,",
      "inverseSurface: colors.textPrimary,",
      "onInverseSurface: colors.textInverse,",
      "surfaceTint: colors.surface,",
      "scaffoldBackgroundColor: colors.background,",
      "dividerColor: colors.border,",
      "extensions: [colors],",
    ]) expect(dart).toContain(line);
  });

  test("sizes, shadows and motion", () => {
    expect(dart).toContain("abstract final class MotifSpace {");
    expect(dart).toContain("static const double s0 = 0;");
    expect(dart).toContain("static const double s4 = 16;");
    expect(dart).toContain("static const double full = 9999;");
    expect(dart).toContain("static const List<BoxShadow> md = [");
    // md: black at 0.1, 4px down, 12px blur
    expect(dart).toContain("    BoxShadow(color: Color(0x1A000000), offset: Offset(0, 4), blurRadius: 12),");
    expect(dart).toContain("static const Duration fast = Duration(milliseconds: 120);");
    expect(dart).toContain("static const Cubic standard = Cubic(0.2, 0, 0, 1);");
    const p = springPhysics({ duration: 0.25, bounce: 0 });
    // Split one argument per line, as dart format lays it out; values to 2 decimals.
    expect(dart).toContain(
      `static final SpringDescription snappy = SpringDescription(\n    mass: 1,\n    stiffness: ${p.stiffness.toFixed(2)},\n    damping: ${p.damping.toFixed(2)},\n  );`,
    );
    expect(dart).toContain("static bool reduced(BuildContext context) =>");
    expect(dart).toContain("MediaQuery.disableAnimationsOf(context)");
    expect(dart).toContain("reduced(context) ? Duration.zero : value");
  });

  test("type: one getter per role, with no colour, mapped onto the text theme", () => {
    expect(dart).toContain("static TextStyle get body =>");
    expect(dart).toContain("static TextStyle get body => _font(\n    'Inter',\n    const TextStyle(");
    // One guarded helper loads a family through google_fonts only when it has it.
    expect(dart).toContain("static TextStyle _font(");
    expect(dart).toContain("GoogleFonts.asMap().containsKey(family)");
    expect(dart).toContain(": style.copyWith(fontFamily: family);");
    expect(dart).not.toContain("GoogleFonts.getFont('");
    // No companion, so no fallback helper (an unused one is a lint warning).
    expect(dart).not.toContain("_family(");
    expect(dart).toContain("fontWeight: FontWeight.w600,");
    expect(dart).toContain("height: 1.3,");
    expect(dart).not.toMatch(/TextStyle\([^)]*color:/);
    // The slots step down as Material's do, on the guide's own sizes (40, 28, 20, 16, 14, 12 px here): a title slot
    // never grows to the heading role's size, which made an app's small titles and labels too big.
    for (const line of [
      "displayLarge: MotifText.display,",
      "displaySmall: MotifText.display,",
      "headlineLarge: MotifText.title,",
      "headlineSmall: MotifText.title.copyWith(fontSize: 20),",
      "titleLarge: MotifText.heading,",
      "titleMedium: MotifText.heading.copyWith(fontSize: 16),",
      "titleSmall: MotifText.heading.copyWith(fontSize: 14),",
      "bodyLarge: MotifText.body,",
      "bodyMedium: MotifText.body.copyWith(fontSize: 14),",
      "bodySmall: MotifText.caption,",
      "labelLarge: MotifText.label,",
      "labelMedium: MotifText.label.copyWith(fontSize: 12),",
      "labelSmall: MotifText.label.copyWith(fontSize: 12),",
    ]) expect(dart).toContain(line);
  });

  test("a slot's size: the guide's closest to Material's, never above its role, ties to the smaller", () => {
    const scale = [32, 24, 20, 16, 14, 12];
    expect(slotSize(16, 20, scale)).toBe(16);
    expect(slotSize(14, 20, scale)).toBe(14);
    expect(slotSize(22, 20, scale)).toBe(20);
    expect(slotSize(57, 32, scale)).toBe(32);
    expect(slotSize(11, 14, scale)).toBe(12);
    expect(slotSize(15, 20, scale)).toBe(14);
    expect(slotSize(12, 10, scale)).toBe(10);
  });

  test("Material's own widgets take the guide's corners and roles, as the stack guide's components draw them", () => {
    // Types that compile from Flutter 3.27 to today: CardThemeData and DialogThemeData exist in both, while
    // InputDecorationTheme and AppBarTheme are the ones 3.27 takes (newer versions accept them too).
    for (const line of [
      "final corners = RoundedRectangleBorder(\n      borderRadius: BorderRadius.circular(MotifRadius.md),\n    );",
      "OutlineInputBorder field(Color color, [double width = 1]) {",
      "borderSide: BorderSide(color: color, width: width),",
      "appBarTheme: AppBarTheme(",
      "backgroundColor: colors.background,",
      "foregroundColor: colors.textPrimary,",
      "cardTheme: CardThemeData(",
      "color: colors.surfaceRaised,",
      "elevation: 0,",
      "borderRadius: BorderRadius.circular(MotifRadius.lg),",
      "side: BorderSide(color: colors.border),",
      "filledButtonTheme: FilledButtonThemeData(\n        style: FilledButton.styleFrom(shape: corners),\n      ),",
      "elevatedButtonTheme: ElevatedButtonThemeData(",
      "outlinedButtonTheme: OutlinedButtonThemeData(",
      "textButtonTheme: TextButtonThemeData(",
      "inputDecorationTheme: InputDecorationTheme(",
      "filled: true,",
      "fillColor: colors.surface,",
      "enabledBorder: field(colors.border),",
      "focusedBorder: field(colors.focus, 2),",
      "errorBorder: field(colors.danger),",
      "focusedErrorBorder: field(colors.danger, 2),",
      "dialogTheme: DialogThemeData(",
      "bottomSheetTheme: BottomSheetThemeData(",
      "top: Radius.circular(MotifRadius.lg),",
    ]) expect(dart).toContain(line);
    expect(dart).not.toContain("InputDecorationThemeData");
    expect(dart).not.toContain("AppBarThemeData");
  });

  test("a component theme is left out when the guide lacks a role it needs", () => {
    const t = validTokens();
    delete t.radius.lg;
    delete t.color["surface-raised"];
    const dart = dartFor(t);
    expect(dart).not.toContain("cardTheme:");
    expect(dart).not.toContain("dialogTheme:");
    expect(dart).not.toContain("bottomSheetTheme:");
    // Buttons and fields need only md, border, surface, focus and danger.
    expect(dart).toContain("filledButtonTheme:");
    expect(dart).toContain("inputDecorationTheme:");
  });

  test("without variants there is no variant enum, parameter or override", () => {
    expect(dart).not.toContain("MotifVariant");
    expect(dart).not.toContain("debugVariantOverride");
    expect(dart).toContain("static ThemeData light() =>");
    expect(dart).toContain("static ThemeData dark() =>");
  });

  test("the whole file", () => {
    expect(dart).toMatchSnapshot();
  });
});

describe("generateFlutter, names", () => {
  test("role names become lint-clean lowerCamelCase members", () => {
    expect(member("0-5", "s")).toBe("s0p5");
    expect(member("2xl", "r")).toBe("r2xl");
    expect(member("on-action-primary", "c")).toBe("onActionPrimary");
    expect(member("surface_raised", "c")).toBe("surfaceRaised");
    expect(member("default", "c")).toBe("defaultValue");
    const t = validTokens();
    t.space["0-5"] = { $value: { value: 2, unit: "px" } };
    expect(dartFor(t)).toContain("static const double s0p5 = 2;");
  });
});

describe("generateFlutter, two variants", () => {
  const dart = dartFor(partnerTokens());

  test("an enum with the default first, and colours for each variant", () => {
    expect(dart).toContain("enum MotifVariant { defaultVariant, partner }");
    expect(dart).toContain("static const MotifColors light = MotifColors(");
    expect(dart).toContain("static const MotifColors partnerLight = MotifColors(");
    expect(dart).toContain("static const MotifColors partnerDark = MotifColors(");
    const partnerLight = dart.slice(dart.indexOf("static const MotifColors partnerLight"));
    expect(partnerLight).toContain("surface: Color(0xFFFFF7ED),");
  });

  test("light and dark take a variant, and the screenshots' override wins", () => {
    expect(dart).toContain("static ThemeData light({MotifVariant variant = MotifVariant.defaultVariant})");
    expect(dart).toContain("static ThemeData dark({MotifVariant variant = MotifVariant.defaultVariant})");
    expect(dart).toContain("/// Set by Motif's screenshots. Leave it null in your app.\n  static MotifVariant? debugVariantOverride;");
    expect(dart.split("switch (debugVariantOverride ?? variant)")).toHaveLength(3);
    expect(dart).toContain("MotifVariant.partner => MotifColors.partnerDark,");
  });
});

describe("generateFlutter, an Arabic companion", () => {
  test("with google_fonts, both families load through it", () => {
    const dart = dartFor(withCompanion(validTokens()));
    expect(dart).toContain("import 'package:google_fonts/google_fonts.dart';");
    expect(dart).toContain("static TextStyle get body => _font(\n    'Onest',");
    // _font adds the companion after google_fonts has set its own fallback list.
    expect(dart).toContain("    [_family('Readex Pro')],\n  );");
    expect(dart).toContain(": font.copyWith(fontFamilyFallback: fallback);");
    expect(dart).toContain("static String _family(String family, [FontWeight weight = FontWeight.w400]) {");
    expect(dart).toContain("? GoogleFonts.getFont(family, fontWeight: weight).fontFamily!\n        : family;");
  });

  test("a bold role asks for the companion's bold face", () => {
    const t = withCompanion(validTokens());
    t.font.heading.$value.fontFamily = ["Onest", "Readex Pro"];
    expect(dartFor(t)).toContain("[_family('Readex Pro', FontWeight.w600)],");
  });

  test("a family google_fonts may not know goes through the guarded helper, never straight to getFont", () => {
    const t = validTokens();
    t.font.body.$value.fontFamily = ["Satoshi", "sans-serif"];
    const dart = dartFor(t);
    expect(dart).toContain("static TextStyle get body => _font(\n    'Satoshi',");
    expect(dart).not.toContain("getFont('Satoshi'");
  });

  test("after the system font: Latin text in the platform's own family, named at run time, and Arabic in the companion (v0.5.0 sweep, fix round 1)", () => {
    const t = validTokens();
    t.font.body.$value.fontFamily = ["system-ui", "Readex Pro"];
    const dart = dartFor(t);
    // Without a family, Flutter would take the first fallback as the preferred family, for Latin text too.
    expect(dart).toContain("static TextStyle get body => TextStyle(\n    fontFamily: _systemFamily,\n    fontFamilyFallback: [_family('Readex Pro')],\n    fontSize: 16,");
    expect(dart).toContain("import 'package:google_fonts/google_fonts.dart';");
    expect(dart).toContain("import 'package:flutter/foundation.dart' show defaultTargetPlatform;\n");
    expect(dart).toContain(
      "  static String? get _systemFamily => Typography.material2021(\n    platform: defaultTargetPlatform,\n  ).black.bodyMedium?.fontFamily;",
    );
    const plain = dartFor(t, false);
    expect(plain).toContain("static TextStyle get body => TextStyle(\n    fontFamily: _systemFamily,\n    fontFamilyFallback: ['Readex Pro'],\n    fontSize: 16,");
  });

  test("a guide with no role in the system font and a companion has no system family helper (fix round 1)", () => {
    const dart = dartFor(withCompanion(validTokens()));
    expect(dart).not.toContain("_systemFamily");
    expect(dart).not.toContain("package:flutter/foundation.dart");
  });

  test("without google_fonts, both are plain family names", () => {
    const dart = dartFor(withCompanion(validTokens()), false);
    expect(dart).not.toContain("GoogleFonts");
    expect(dart).not.toContain("google_fonts");
    expect(dart).toContain("fontFamily: 'Onest',");
    expect(dart).toContain("fontFamilyFallback: ['Readex Pro'],");
  });
});

describe("generateFlutter, a light action colour (HiSalon's mint on a near-white page)", () => {
  /** HiSalon's light colours: mint #7EEBC1 on #F7F9F8 with white cards, about 1.4:1. Dark stays the fixture's. */
  const hisalon = (t = validTokens()) => {
    t.color["action-primary"].$value = hexColor("#7EEBC1");
    t.color.background.$value = hexColor("#F7F9F8");
    t.color.surface.$value = hexColor("#FFFFFF");
    return t;
  };
  const tokens = hisalon();
  const dart = dartFor(tokens);
  const readable = readableAction(buildThemeSet(docFrom(tokens)))!;
  const argb = (hex: string) => `Color(0xFF${hex.slice(1)})`;

  test("MotifColors gains actionText, light and dark, with a doc comment", () => {
    expect(dart).toContain("  /// The action colour for text, readable on the background.\n  final Color actionText;");
    expect(dart).toContain("required this.actionText");
    const light = dart.slice(dart.indexOf("static const MotifColors light"), dart.indexOf("static const MotifColors dark"));
    const dark = dart.slice(dart.indexOf("static const MotifColors dark"), dart.indexOf("static MotifColors of("));
    expect(light).toContain(`actionText: ${argb(readable.base.light.text)},`);
    expect(readable.base.light.text).not.toBe("#7EEBC1");
    // Dark mode's action colour already reads: actionText is action-primary there.
    expect(dark).toContain("actionText: Color(0xFF818CF8),");
    expect(dart).toContain("Color? actionText");
    expect(dart).toContain("actionText: actionText ?? this.actionText,");
    expect(dart).toContain("actionText: Color.lerp(actionText, other.actionText, t)!,");
  });

  test("text, outlined and elevated buttons draw their labels in actionText; the filled button keeps the brand fill", () => {
    for (const widget of ["TextButton", "OutlinedButton", "ElevatedButton"]) {
      expect(dart).toContain(`style: ${widget}.styleFrom(\n          foregroundColor: colors.actionText,\n          shape: corners,\n        ),`);
    }
    expect(dart).toContain("primary: colors.actionPrimary,");
    expect(dart).toContain("filledButtonTheme: FilledButtonThemeData(\n        style: FilledButton.styleFrom(shape: corners),\n      ),");
    expect(dart).not.toContain("style: ElevatedButton.styleFrom(shape: corners),");
  });

  test("without the md corner, text and outlined buttons still take actionText", () => {
    const t = hisalon();
    delete t.radius.md;
    const dart = dartFor(t);
    expect(dart).not.toContain("final corners");
    expect(dart).toContain("textButtonTheme: TextButtonThemeData(\n        style: TextButton.styleFrom(foregroundColor: colors.actionText),\n      ),");
    expect(dart).toContain("outlinedButtonTheme: OutlinedButtonThemeData(");
    expect(dart).toContain("elevatedButtonTheme: ElevatedButtonThemeData(\n        style: ElevatedButton.styleFrom(foregroundColor: colors.actionText),\n      ),");
    expect(dart).not.toContain("filledButtonTheme:");
  });

  test("with variants, every variant has actionText: the light one's readable version, action-primary elsewhere", () => {
    const t = partnerTokens();
    t.color["action-primary"].$extensions["dev.motif"].variants = { partner: { value: hexColor("#7EEBC1") } };
    const dart = dartFor(t);
    const r = readableAction(buildThemeSet(docFrom(t)))!;
    const instance = (name: string) => {
      const start = dart.indexOf(`static const MotifColors ${name} =`);
      return dart.slice(start, dart.indexOf(");", start));
    };
    expect(instance("light")).toContain("actionText: Color(0xFF4338CA),");
    expect(instance("dark")).toContain("actionText: Color(0xFF818CF8),");
    expect(instance("partnerLight")).toContain(`actionText: ${argb(r.variants.partner!.light.text)},`);
    expect(r.variants.partner!.light.text).not.toBe("#7EEBC1");
    expect(instance("partnerDark")).toContain("actionText: Color(0xFF818CF8),");
  });

  test("a guide with its own action-text role keeps it; the readable colour takes another name", () => {
    const t = hisalon();
    t.color["action-text"] = { $value: hexColor("#123456"), $extensions: { "dev.motif": { modes: { dark: hexColor("#654321") } } } };
    const dart = dartFor(t);
    expect(dart).toContain("  final Color actionText;\n");
    expect(dart).toContain("  /// The action colour for text, readable on the background.\n  final Color actionTextValue;");
    expect(dart).toContain("foregroundColor: colors.actionTextValue,");
  });

  test("a guide whose action colour reads has no actionText at all", () => {
    for (const t of [validTokens(), partnerTokens()]) {
      const dart = dartFor(t);
      expect(dart).not.toContain("actionText");
      expect(dart).toContain("style: TextButton.styleFrom(shape: corners),");
      expect(dart).toContain("style: ElevatedButton.styleFrom(shape: corners),");
    }
  });
});

describe("Material's import in the screenshot files", () => {
  const spec = { main: "package:shop/main.dart", goRouter: false, googleFonts: false, sharedPreferences: false, screens: [] };

  test("motif_hooks.dart follows the app: material_ui when it depends on it, package:flutter/material.dart otherwise", () => {
    expect(hooksSource(spec)).toContain("import 'package:flutter/material.dart';");
    expect(hooksSource(spec)).not.toContain("material_ui");
    const ui = hooksSource({ ...spec, materialUi: true });
    expect(ui).toContain("import 'package:material_ui/material_ui.dart';");
    expect(ui).not.toContain("package:flutter/material.dart");
  });

  test("the harness's Material import is swapped for material_ui's, and left alone otherwise", () => {
    expect(HARNESS_SOURCE).toContain("import 'package:flutter/material.dart';");
    expect(withMaterialImport(HARNESS_SOURCE, false)).toBe(HARNESS_SOURCE);
    const ui = withMaterialImport(HARNESS_SOURCE, true);
    expect(ui).toContain("import 'package:material_ui/material_ui.dart';");
    expect(ui).not.toContain("package:flutter/material.dart");
  });
});
