# مسلم بلس — رفيق المسلم (Android)

[![Android Phone Release Build](../../actions/workflows/build.yml/badge.svg)](../../actions/workflows/build.yml)

تطبيق إسلامي شامل متوافق مع **Android 15 و Android 16**.

## أبرز المميزات
- **مواقيت الصلاة الدقيقة**: حسابات فلكية متوافقة تمامًا مع التوقيت الصيفي والتعديلات اليدوية لكل صلاة (`PrayerTimeCalculator.java`).
- **الأذان والتنبيهات الدقيقة**: جدولة دقيقة عبر `AlarmManager.setAlarmClock` مع خدمة صوتية موحدة (`AzkarAudioService`) تدعم التركيز الصوتي وقائمة انتظار FIFO ونافذة تنبيه على شاشة القفل.
- **معالج الإعداد السريع لأول مرة**: اختيار المدينة أو GPS، وتفعيل أذونات المنبهات الدقيقة، والإشعارات، ومساعدة البطارية، واختبار صوت الأذان من أول تشغيل.
- **القرآن الكريم والتلاوات والأذكار**: المصحف الشريف، التفسير الميسر، التسميع الذكي، الأذكار اليومية، السبحة، القبلة، الحج، الزكاة، ورمضان.

## البناء والتوقيع (Gradle & CI/CD)
- يتم إدارة توقيع Release/Debug مركزيًا عبر [`android/signing.gradle`](android/signing.gradle).
- لعرض حالة متغيرات البيئة دون كشف الأسرار:
  ```bash
  cd android
  ./gradlew :printBuildEnvironment :app:printSigningEnv
  ```
- لبناء حزمة Debug APK (تعمل محليًا وعلى GitHub Actions بدون أي أسرار) أو حزمة Google Play Release AAB الرسمية:
  ```bash
  cd android
  ./gradlew :app:assembleDebug
  ./gradlew :app:bundleRelease :app:assembleRelease
  ```
  *(يتم تشغيل اختبارات TypeScript واختبارات Android و`:app:lintDebug` و`:app:assembleDebug` و`:app:bundleRelease` و`:app:assembleRelease` تلقائيًا عبر ملف CI الموحد `build.yml` لرفع `MuslimPlus-Debug-APK` و`Rafiq-Almuslim-Release-AAB` و`MuslimPlus-Release-APK`. عند عدم توفير أسرار التوقيع `KEYSTORE_FILE`/`KEYSTORE_BASE64` و`KEYSTORE_PASSWORD` و`KEY_ALIAS` و`KEY_PASSWORD` تُبنى حزمة Release بدون توقيع (`-unsigned` — غير جاهزة للنشر على Google Play حتى يتم التوقيع بالمفتاح الرسمي)، وعند توفيرها يتم توقيعها رسميًا والتحقق منها عبر `jarsigner` و`apksigner`.)*
