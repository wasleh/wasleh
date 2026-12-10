# أمان متجر وصلة

## الملفات
- `index.html` — المتجر (صفحة واحدة).
- `firestore.rules` — قواعد Firestore. **هي الحماية الحقيقية**؛ أي إشي بالواجهة بس شكل.
- `tools/update-csp.mjs` — بيحدّث بصمات (hash) السكربتات داخل الـ Content-Security-Policy.
- `.github/workflows/csp-hash.yml` — بيشغّل الأداة لحاله كل ما يتعدل `index.html` على `main`.

## إذا عدّلت `index.html`
الـ CSP بيسمح بس للسكربتات اللي بصمتها مسجلة. إذا غيرت أي حرف داخل `<script>`:
```bash
node tools/update-csp.mjs
```
أو خلّي الـ GitHub Action يعملها (لازم يكون مسموحله يكتب: Settings ← Actions ← General ← Workflow permissions ← Read and write).
بدونها الموقع بيطلع فاضي، وبالـ Console بتشوف `Refused to execute inline script`.

## حدود الطلب (مطابقة للقواعد)
- 10 منتجات مختلفة بالطلب كحد أقصى، و10 قطع من كل منتج.
- طلب واحد كل دقيقة لكل حساب (حتى الزوار المجهولين).
- رقم أردني `07[789]XXXXXXX`، الاسم 2–60 حرف، العنوان 3–150 حرف.
- سعر التوصيل لازم يطابق سعر المحافظة بالإعدادات (أو 0 فوق حد التوصيل المجاني).
- أكواد الخصم: الزبون بيقدر يقرأ الكود اللي كتبه بس، ما بيقدر يشوف القائمة. كل طلب بكود بيزيد عدّاد الكود بنفس الكتابة، والقواعد بتتأكد إنه الكود شغّال (فعّال، ضمن التاريخ، ما خلص عدده، فوق الحد الأدنى، ومرة لكل رقم هاتف إذا مطلوب) وإنه الخصم صح.

## خطوات لازم تنعمل يدوياً (خارج الكود)

### 1) نشر القواعد (أول إشي، مباشرة بعد رفع الكود)
Firebase Console ← Firestore Database ← Rules ← الصق محتوى `firestore.rules` ← **Publish**.
(أو: `firebase deploy --only firestore:rules`).
ارفع `index.html` الجديد وانشر القواعد بنفس الوقت تقريباً: الكود القديم ما بيقدر يطلب مع القواعد الجديدة.

### 2) تقييد مفتاح الـ API
Google Cloud Console ← اختار مشروع `wasleh-37af8` ← APIs & Services ← Credentials ← المفتاح `Browser key (auto created by Firebase)`:
- **Application restrictions** ← Websites ← أضف:
  - `https://wasleh.github.io/*`
  - `https://wasleh-37af8.firebaseapp.com/*` (لازم لنافذة تسجيل الدخول بـ Google)
- **API restrictions** ← Restrict key ← اختار بس:
  Identity Toolkit API، Token Service API، Cloud Firestore API، Firebase App Check API (بعد ما تفعّله).
- Save. استنى 5 دقايق وجرّب الموقع (دخول + طلب).

ملاحظة: المفتاح بيضل ظاهر بالكود، وهاد طبيعي بـ Firebase. التقييد بيصعّب استخدامه من مواقع ثانية، بس سكربت بقدر يزوّر الـ Referer، فالحماية الحقيقية هي القواعد وApp Check.

### 3) Firebase App Check مع reCAPTCHA
1. Google Cloud Console ← **reCAPTCHA** ← Create key ← النوع Website ← الدومين `wasleh.github.io` ← انسخ الـ **Site key**.
2. Firebase Console ← **App Check** ← Apps ← تطبيق الويب ← **reCAPTCHA Enterprise** ← الصق الـ Site key ← Save.
3. بالكود: داخل `index.html` دور على `const APP_CHECK` وحط المفتاح:
   ```js
   const APP_CHECK = { siteKey: 'الصق-المفتاح-هون', enterprise: true };
   ```
   (إذا اخترت reCAPTCHA v3 بدل Enterprise: `enterprise: false`).
   بعدها `node tools/update-csp.mjs` (أو خلي الـ Action يعملها) وارفع.
   الـ CSP جاهز أصلاً لـ `www.google.com` و `www.gstatic.com` و `www.recaptcha.net`.
4. App Check ← APIs: راقب **Cloud Firestore** و **Authentication** كم يوم. لما تشوف أغلب الطلبات "Verified" اضغط **Enforce** للاثنين.
5. للتجربة على جهازك (localhost) بتحتاج debug token من نفس الصفحة.

### 4) تنظيف Authorized domains
Firebase Console ← Authentication ← Settings ← **Authorized domains**. خلي بس:
- `wasleh.github.io`
- `wasleh-37af8.firebaseapp.com` (لازم، لا تحذفه)
- `wasleh-37af8.web.app` (اختياري)

واحذف `localhost` وأي دومين قديم أو دومين معاينة ما بتستخدمه.

### 5) إشياء مهمة ثانية
- فعّل **التحقق بخطوتين** على حسابي Google الإدارة. أي حد بيسرق حساب منهم بيصير أدمن.
- إذا المشروع على خطة Blaze: Google Cloud ← Billing ← **Budgets & alerts** عشان تنتبه لأي استهلاك غريب.
- بعد النشر افتح الموقع وشوف الـ Console (F12): لازم ما يطلع أي `Content Security Policy`.
- الرمز القديم `adminPin` كان مخزّن بإعدادات عامة: أول ما يدخل أدمن بينحذف تلقائياً. تأكد إنه انحذف من Firestore ← `storeConfig/main`.

## مخاطر لسا موجودة (بدون Cloud Functions)
- **طلبات وهمية**: أي حد بيقدر يعمل حساب مجهول جديد ويبعث طلب شكله سليم باسم ورقم وهمي. القواعد بتحدّه لطلب بالدقيقة لكل حساب، وApp Check بيصعّبها على السكربتات، بس ما بيمنعها 100%. أكّد كل طلب على واتساب قبل ما تبعثه.
- **الأسعار**: القواعد ما بتقدر تقارن السعر بسعر المنتج الحقيقي (حد الـ 1000 عملية بالقاعدة ما بيسمح). لوحة الإدارة بتعيد الحساب وبتحط **⚠️ السعر مش مطابق** على أي طلب مختلف. لا تبعث طلب عليه هالتحذير قبل ما تتأكد.
- **حجز المخزون**: الطلبات الوهمية بتنقّص المخزون (لحد 10 قطع من كل منتج بالطلب). إلغاء الطلب من اللوحة بيرجّعها. القواعد بتسمح للزبون ينقّص بس المنتجات والألوان اللي بطلبه، وبالكمية اللي طلبها بالضبط (`stockTake`). الإلغاء بيرجّع القطع لنفس اللون حتى لو غيّرت اسمه (اللون محفوظ بالـ id).
- **التقييمات**: القواعد بتسمح بالتقييم بس لزبون داخل بـ Google وإله طلب "تم التسليم" فيه نفس المنتج (تقييم واحد لكل منتج، بقدر يعدّله). الاسم الأول اللي بيطلع مع التقييم بيكتبه متصفح الزبون، فممكن يكون أي اسم. أي تقييم مسيء: أخفيه أو احذفه من تبويب "⭐ التقييمات".
- **أكواد الخصم**: الكود نفسه ظاهر للكل. القواعد بتتأكد إنه الخصم مفعّل وإنه النسبة نفس نسبة المتجر، وإنه المجموع صح للطلبات لحد 5 أسطر. الطلبات الأكبر: لوحة الإدارة بتحط **⚠️ الخصم مش مطابق** إذا الحساب غلط.
- **GitHub Pages** ما بيسمح بـ headers أمان (مثل منع فتح الموقع داخل iframe). عشان هيك لوحة الإدارة بترفض تفتح داخل موقع ثاني من الكود.
- **Tailwind**: صار ملف ثابت `styles.css` من نفس الموقع، فما في سكربت خارجي من cdn.tailwindcss.com.
