# 0039 — Flutter: Motif's code imports Material from the package the app uses

- Date: 2026-12-07
- Status: Accepted. Changes the Flutter theme generator, the screenshot harness, the Flutter guide, the Maktaba fixtures and the CI pin. Issue 42.
- Context: from Flutter 3.47, Material is the `material_ui` package and `package:flutter/material.dart` is deprecated. `flutter create` on 3.50 writes `import 'package:material_ui/material_ui.dart';` and adds `material_ui` to `pubspec.yaml`. `material_ui` is a separate copy of Material, not a re-export: its `ThemeData` is a different type from `package:flutter/material.dart`'s. Checked on Flutter 3.50.1: assigning one to the other is an `invalid_assignment` error. Motif always wrote `package:flutter/material.dart`, so on a fresh 3.50 app the generated theme did not compile against the app's `MaterialApp`. `cli/test/flutter-starter.test.ts` ("passes flutter analyze with Material's widgets on it") failed on 3.50.1 for this reason, and `cli/test/fixtures-flutter.test.ts` failed on the deprecation infos in Maktaba. CI did not see either, because it pinned Flutter 3.44.8.

## Decision

1. Motif follows the app, not the Flutter version. When the app's `pubspec.yaml` lists `material_ui`, `motif_theme.dart`, `motif_hooks.dart`, the shot harness and the audit import `package:material_ui/material_ui.dart`. Otherwise they keep `package:flutter/material.dart`. A version check would be wrong both ways: an app on 3.50 that hasn't moved has no `material_ui` to import, and both packages need Flutter 3.47 or newer, so the 3.27 floor keeps the old import.
2. Motif never moves an app between the two. The guide says to match the app's import and to change it only when the developer asks.
3. Maktaba and its seeded copy move to `material_ui`, so the fixtures test the current Flutter. `cli/test/fixtures/flutter-min` itself keeps the old import. The compile test sets its copy up the way `flutter create` does on the installed Flutter: from 3.47 it adds `material_ui` and generates for it, before 3.47 it leaves the app as it is. The starter test writes its `main.dart` with the same import as the fresh app. So the `flutter` job (3.50.2) analyzes the new import. `flutter-floor` (3.27.4) runs the starter test on a fresh 3.27 app, which analyzes the old import. Analyze still fails on any info in both.
4. The `flutter` CI job moves from 3.44.8 to 3.50.2. On 3.50.1, `flutter gen-l10n` still writes the deprecated `GlobalMaterialLocalizations` and `GlobalCupertinoLocalizations` from `flutter_localizations`. 3.50.2 fixes this (flutter/flutter#197319, "Support standalone UI packages in gen-l10n"). No analyzer rule was silenced and no generated file was excluded: the pin is the fix.

## Not done

- Moving the guide's Dart examples to `material_ui`. They are short and still right for apps on the old import. The guide states the rule once, in the adapter's README.
