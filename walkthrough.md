# Security Summary

**Reviewed Files**: 26
**Issues Resolved**: 7

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Unsanitized HTML Rendering | `src/utils/shareContent.ts` | 72, 577 | Share save and theme-picker modals constructed markup strings with `.innerHTML`, allowing HTML injection through card titles or image strings. | High | Fixed | Replaced `.innerHTML` templates with safe DOM APIs (`document.createElement`, `.textContent`, `.replaceChildren`) and validated base64 image data URLs strictly. |
| Unvalidated External Link Intents | `android/app/src/main/java/com/muslim/azan/MainActivity.kt` | 218 | `shouldOverrideUrlLoading` forwarded any non-local URI directly to `Intent.ACTION_VIEW` without verifying an `https` scheme or host. | High | Fixed | Restricted external URI launching to `https://` URLs with a non-empty host and added `Intent.CATEGORY_BROWSABLE`. |
| Permissive WebView File & Browsing Defaults | `android/app/src/main/java/com/muslim/azan/MainActivity.kt` | 401 | WebView settings did not explicitly disable file-scheme cross-origin access or explicitly enable Safe Browsing on Android 8+. | Medium | Fixed | Explicitly set `allowFileAccessFromFileURLs = false`, `allowUniversalAccessFromFileURLs = false`, and `safeBrowsingEnabled = true` on Android O+. |
| Unchecked Foreground Service Promotion | `android/app/src/main/java/com/muslim/azan/service/QuranPlaybackService.kt` | 98 | Calling `startForeground(...)` without exception handling could crash the app on Android 14–16 when background start restrictions apply. | Medium | Fixed | Wrapped `startForeground(...)` in a `try/catch` block that safely releases the wake lock and stops the service cleanly if rejected by the OS. |
| Loose Download URL Validation | `android/app/src/main/java/com/muslim/azan/data/MediaFileManager.kt` | 370 | Audio download URL checks verified protocol and host, without blocking embedded credentials (`user:pass@host`) or non-standard ports, and mismatched allowed hosts. | Medium | Fixed | Rejected URLs containing userinfo or non-443 ports and aligned the HTTPS host allowlist with the server audio catalog. |
| Permissive CORS Reflection & Raw Error Leakage | `server.ts` | 33, 422, 472, 581, 868, 914, 1170, 1240, 1340, 1378, 1525, 1558 | API routes reflected arbitrary `Origin` headers, included raw internal exception strings (`details: error?.message`) in JSON error responses, and accepted unbounded TTS/search inputs. | Medium | Fixed | Enforced an origin allowlist for Android WebView, local development, and configured app domains; stripped raw error details from responses while logging server-side; and bounded search, document filename, dialect, and TTS voice inputs. |
| Vulnerable Production Package Versions | `package-lock.json` | — | Transitive runtime packages (`body-parser` and `ws`) had known high-severity security advisories. | High | Fixed | Updated lockfile resolutions cleanly (`npm audit --omit=dev` now reports 0 vulnerabilities). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Release Signing Secrets | `server.ts`, `android/signing.gradle`, `.github/workflows/build.yml` | `GEMINI_API_KEY` stays strictly server-side (`process.env`), and Android keystore credentials are read exclusively from CI/environment secrets without hardcoding or falling back to debug certificates on Release builds. |
| Network Transport Security | `android/app/src/main/AndroidManifest.xml`, `android/app/src/main/res/xml/network_security_config.xml` | `usesCleartextTraffic="false"` prevents unencrypted `http://` network traffic across the Android client. |
| Backup & Local Data Isolation | `android/app/src/main/res/xml/backup_rules.xml`, `android/app/src/main/res/xml/data_extraction_rules.xml` | Excludes temporary Sheikh voice recordings and runtime alarm state files from cloud backups and device transfers. |
| Component Export & Intent Immutability | `android/app/src/main/AndroidManifest.xml`, `android/app/src/main/java/com/muslim/azan/AlarmScheduler.java` | Only `MainActivity` and system-filtered `BootReceiver` are exported; background receivers/services are `exported="false"` and all `PendingIntent` instances use `FLAG_IMMUTABLE`. |
| Privacy & Play Policy Alignment | `android/app/src/main/AndroidManifest.xml`, `src/components/modals/SettingsModal.tsx`, `src/components/modals/FirstTimeSetupModal.tsx` | Restricted permissions (`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, `SYSTEM_ALERT_WINDOW`, `USE_FULL_SCREEN_INTENT`) are absent, and in-app privacy notices disclose optional HTTPS services clearly. |

## PoC Verification

### 1. Card Share Modal Script Injection (`src/utils/shareContent.ts`)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsanitized HTML Rendering |
| Impact | High |
| Affected File | `src/utils/shareContent.ts:72` & `src/utils/shareContent.ts:566` |
| Test Scenario | Calling `showLongPressSaveModal('data:image/png;base64,AAAA', '<img src=x onerror=alert(1)>')` or `openCardThemePickerModal({ title: '<script>alert(1)</script>', arabicText: '...' })` |

#### How It Was Fixed
Both modals now construct DOM nodes programmatically using `document.createElement` and assign user/card text through `.textContent` and `.alt` properties, while checking image data URIs against `^data:image/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Untrusted card payload or malformed image string enters `showLongPressSaveModal` or `openCardThemePickerModal` | Inputs received |
| 2 | Preview URL fails regex or passes strict base64 image pattern; title/body values are assigned via `.alt` and canvas `fillText` | Data URI checked; markup characters never parsed as HTML |
| 3 | `overlay.replaceChildren(dialog)` attaches only vetted DOM nodes | **Handled Safely** |

#### Conclusion
**Fix Verified** - Because `.innerHTML` was removed completely from `src/utils/shareContent.ts`, markup in titles or malformed data URIs can no longer execute scripts in the browser or Android WebView.

---

### 2. Malicious Custom-Scheme URI Redirect in WebView (`MainActivity.kt`)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated External Intent Dispatch |
| Impact | High |
| Affected File | `android/app/src/main/java/com/muslim/azan/MainActivity.kt:218` |
| Test Scenario | Navigating WebView to `intent://scan/#Intent;scheme=custom;end` or `file:///etc/passwd` |

#### How It Was Fixed
`shouldOverrideUrlLoading` now rejects any non-`https` URI or URI with a blank host, and restricts outbound `Intent.ACTION_VIEW` launches with `Intent.CATEGORY_BROWSABLE`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | WebView intercepts navigation request in `shouldOverrideUrlLoading` | URI inspected |
| 2 | `!"https".equals(uri.scheme, ignoreCase = true) || uri.host.isNullOrBlank()` evaluates true for `intent://` / `file://` / `javascript:` | Intercepted and dropped before creating any `Intent` |
| 3 | Method returns `true` without calling `startActivity` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Arbitrary custom-scheme and local-file intents are blocked before reaching Android's activity resolver.

---

### 3. Arbitrary CORS Origin & Unsanitized TTS/Error Response (`server.ts`)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Overly Broad CORS Reflection & Verbose Error Leakage |
| Impact | Medium |
| Affected File | `server.ts:33`, `server.ts:868`, `server.ts:1182` |
| Test Scenario | Sending `Origin: https://untrusted.example` with a malformed `/api/sheikh/speak` payload (`voice: "InvalidVoice"`, 10,000-char `text`) |

#### How It Was Fixed
`/api` middleware validates `req.headers.origin` via `isAllowedApiOrigin`, rejecting untrusted origin reflection; `/api/sheikh/speak` rejects payloads outside 1–2500 characters and clamps `voice` and `dialect` to allowlists; and error handlers log server-side without returning internal exception `details`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request with `Origin: https://untrusted.example` enters `/api` middleware | `isAllowedApiOrigin` returns `false` |
| 2 | `Access-Control-Allow-Origin` defaults strictly to `https://appassets.androidplatform.net` | Untrusted origin rejected by CORS |
| 3 | Request hits `/api/sheikh/speak` validation (`text.length > 2500`) | Returns `400` without invoking upstream AI or leaking internal errors |

#### Conclusion
**Fix Verified** - Untrusted third-party sites are not reflected in CORS headers, oversized or unapproved TTS parameters are rejected early, and internal stack/exception details remain confined to server logs.
