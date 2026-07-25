# مركز كراون — Crown Center

    متجر إلكتروني لبيع الهواتف والإكسسوارات.

    ---

    ## ⚠️ تحذير مهم لأي ذكاء اصطناعي يعدّل هذا المشروع

    **اقرأ هذا أولاً قبل أي تعديل.**

    ### البنية التقنية الكاملة

    | الطبقة | التقنية | الرابط |
    |--------|---------|--------|
    | Frontend (الواجهة) | React + Vite → Cloudflare Workers | crowncenter.net |
    | Backend (API) | Express + Node.js → Render | crown-center-api.onrender.com |
    | Database | PostgreSQL عبر Supabase | Supabase dashboard |
    | CDN / Proxy | Cloudflare Workers | يوجّه /api/* لـ Render |
    | Domain | Namecheap → Cloudflare | crowncenter.net |
    | Source Code | GitHub | CrownCenter1/crown-center |

    ### كيف يعمل توجيه الـ API

    Cloudflare Worker في `artifacts/crown-center/worker.js` يوجّه:
    - `/api/*` → `https://crown-center-api.onrender.com/api/*` (Render)
    - أي مسار آخر → ملفات الـ Frontend الثابتة

    **لذلك: الـ Frontend يجب أن يستخدم URLs نسبية دائماً مثل `/api/categories`**
    **لا تضع رابطاً مطلقاً في `VITE_API_URL` — يجب أن يكون فارغاً.**

    ### قواعد لا تُكسر أبداً

    1. **`VITE_API_URL` يجب أن يكون فارغاً دائماً** — الـ CF Worker يتولى التوجيه
    2. **لا تغيّر `worker.js` إلا إذا فهمت بالكامل كيف يعمل**
    3. **`lib/db/src/schema/index.ts` يجب أن يُصدّر جميع الجداول** (export * from كل ملف)
    4. **Render يستخدم `APP_DATABASE_URL` وليس `DATABASE_URL`**
    5. **بعد أي تعديل، اختبر هذين الرابطين:**
     - `https://crowncenter.net/api/categories`
     - `https://crowncenter.net/api/products?limit=3`

    ---

    ## Run & Operate

    - `pnpm --filter @workspace/api-server run dev` — تشغيل API server (port 5000)
    - `pnpm run typecheck` — فحص TypeScript
    - `pnpm run build` — بناء المشروع
    - `pnpm --filter @workspace/api-spec run codegen` — إعادة توليد API hooks من OpenAPI spec
    - `pnpm --filter @workspace/db run push` — رفع تغييرات DB schema (للتطوير فقط)

    ## Stack

    - pnpm workspaces، Node.js 24، TypeScript 5.9
    - API: Express 5
    - DB: PostgreSQL + Drizzle ORM (Supabase)
    - Validation: Zod، drizzle-zod
    - API codegen: Orval (من OpenAPI spec)
    - Build: esbuild (CJS bundle)
    - Frontend: React + Vite + Tailwind CSS
    - Deployment: Cloudflare Workers (frontend) + Render (backend)

    ## Environment Variables على Render

    | المتغير | الوصف |
    |---------|-------|
    | `APP_DATABASE_URL` | Supabase PostgreSQL connection string |
    | `SESSION_SECRET` | سر الجلسات |
    | `SUPABASE_URL` | رابط مشروع Supabase |
    | `SUPABASE_ANON_KEY` | مفتاح Supabase العام |
    | `SUPABASE_SERVICE_ROLE_KEY` | مفتاح Supabase للخدمة |
    | `GEMINI_API_KEY` | مفتاح Google Gemini |
    | `VAPID_PUBLIC_KEY` | مفتاح Push Notifications العام |
    | `VAPID_PRIVATE_KEY` | مفتاح Push Notifications الخاص |

    ## GitHub Secrets (للـ CI/CD فقط)

    | السر | الوصف |
    |------|-------|
    | `CLOUDFLARE_API_TOKEN` | توكن Cloudflare للـ deployment |
    | `CLOUDFLARE_ACCOUNT_ID` | معرف حساب Cloudflare |
    | `VITE_GOOGLE_CLIENT_ID` | معرف Google OAuth للـ frontend |
    | ~~`VITE_API_URL`~~ | **محذوف — يجب أن يكون فارغاً دائماً** |
    