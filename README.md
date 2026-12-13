# بيانات | Bayanaat — Multi-Page Data Analysis Platform

منصة متكاملة لتحليل البيانات مبنية بهيكلية صفحات متعددة مستقلة (**Multi-Page Architecture**) باستخدام **HTML5** و **CSS3** و **JavaScript** مع دعم كامل للغة العربية (**RTL**) والإنجليزية (**LTR**)، وتخزين دائم في **IndexedDB** مع عزل كامل لبيانات كل مستخدم.

---

## هيكل الملفات (Project Structure)

1. `index.html` — نقطة الدخول، تتحقق من جلسة المستخدم وتوجهه تلقائيًا إلى `dashboard.html` أو `login.html`.
2. `login.html` — تسجيل الدخول وإنشاء حساب جديد مع تشفير كلمة المرور باستخدام `SHA-256` (Web Crypto API).
3. `dashboard.html` — لوحة التحكم: عدد مجموعات البيانات، إجمالي الصفوف، التقارير المحفوظة، حالة الاشتراك، وتصدير نسخة احتياطية JSON.
4. `upload.html` — رفع ملفات `CSV` و `XLSX` و `JSON` (حتى `10MB`)، التحقق من النوع والحجم، شريط التقدم، تحليل الأعمدة والأنواع، والحفظ الدائم في `IndexedDB`.
5. `preview.html` — معاينة البيانات: بحث فوري، ترتيب حسب الأعمدة، تقسيم الصفحات (`Pagination`)، وعرض القيم المفقودة ونسبة الاكتمال.
6. `analysis.html` — تحليل البيانات: تصفية الصفوف، حساب الإحصاءات الوصفية (`Count`, `Sum`, `Mean`, `Median`, `StdDev`, `Min`, `Max`)، ورسوم بيانية تفاعلية (`Bar`, `Line`, `Pie`, `Doughnut`) عبر `Chart.js` مع حفظ النتائج في التقارير.
7. `ai.html` — مساعد الذكاء الاصطناعي: طرح أسئلة باللغة الطبيعية بالاعتماد على البيانات الفعلية للمجموعة المختارة، مع تنبيه واضح عند غياب مفتاح `Gemini API` دون اختلاق إجابات وهمية، وحفظ النتائج في التقارير.
8. `reports.html` — التقارير: إعادة فتح التحليلات ونتائج الذكاء الاصطناعي المحفوظة، حذفها، وتصديرها بصيغة `CSV` أو `PDF` (طباعة).
9. `billing.html` — الباقات والدفع: عرض الباقات (`Free`, `Pro`, `Enterprise`)، سجل المدفوعات، وربط `Stripe Checkout` و `Webhooks` في وضع الاختبار.
10. `settings.html` — الإعدادات: تعديل الاسم، تبديل اللغة (`العربية RTL` / `English LTR`)، تصدير واستعادة النسخة الاحتياطية `JSON`، وتسجيل الخروج الآمن.
11. `css/styles.css` — التنسيقات المتجاوبة المشتركة ودعم `RTL`/`LTR` والطباعة.
12. `js/db.js` — محرك `IndexedDB` متعدد المخازن (`users`, `datasets`, `reports`, `payments`, `appState`).
13. `js/common.js` — إدارة الترجمة الثنائية، القائمة الجانبية، حماية الصفحات (`Auth Guard`)، ومشاركة المجموعة النشطة.
14. `.env.example` — قالب متغيرات البيئة.

---

## التشغيل المحلي (Quick Start)

يمكنك تشغيل المنصة مباشرة عبر أي خادم ملفات ثابتة (Static HTTP Server):

```bash
# باستخدام Python
python3 -m http.server 8080

# أو باستخدام Node.js
npx serve . -p 8080
```

ثم افتح المتصفح على: `http://localhost:8080/index.html`

---

## إعداد متغيرات البيئة (`.env`) لخادم Gemini و Stripe Webhooks

انسخ `.env.example` إلى `.env` وأضف المفاتيح الحقيقية:

```bash
cp .env.example .env
```

### 1. تفعيل مساعد الذكاء الاصطناعي (`GEMINI_API_KEY`)
- يمكنك إدخال مفتاح `GEMINI_API_KEY` مباشرة في صفحة `ai.html` للتجربة، **أو** تمرير الطلبات عبر نقطة نهاية خلفية `/api/ai` تستخدم `process.env.GEMINI_API_KEY` على الخادم.

### 2. تفعيل Stripe Checkout و Webhooks (وضع الاختبار)
- استخدم `STRIPE_SECRET_KEY` (`sk_test_...`) لإنشاء جلسة الدفع في `/api/create-checkout-session`.
- شغّل Stripe CLI للاستماع لأحداث Webhook محليًا:
```bash
stripe listen --forward-to localhost:3000/api/stripe-webhook
```
- انسخ `STRIPE_WEBHOOK_SECRET` (`whsec_...`) إلى ملف `.env` للتحقق من توقيع الحدث `checkout.session.completed`.
- أدخل رابط الخادم (مثل `http://localhost:3000`) في صفحة `billing.html`؛ ولن تتغير حالة الاشتراك إلا بعد التحقق الفعلي من حالة الدفع (`payment_status === 'paid'`).
