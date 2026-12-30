// Prints every spoken line as JSON. Run with macOS's built-in JavaScriptCore:
//   /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tools/export-lines.mjs
import { allSpokenLines } from '../js/engine.js';
print(JSON.stringify(allSpokenLines()));
