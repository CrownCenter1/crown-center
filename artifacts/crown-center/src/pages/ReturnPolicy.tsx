import { Link } from "wouter";
import { ArrowRight, RefreshCw, RotateCcw, ShieldCheck, AlertCircle } from "lucide-react";

export default function ReturnPolicy() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/account">
          <button className="text-gray-500 hover:text-amber-400 transition-colors">
            <ArrowRight className="w-5 h-5" />
          </button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-white">سياسة الاستبدال والاسترجاع</h1>
          <p className="text-gray-500 text-sm mt-0.5">مركز كراون للإلكترونيات</p>
        </div>
      </div>

      {/* Replacement */}
      <div className="luxury-card rounded-2xl p-5 mb-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-blue-400/15 flex items-center justify-center shrink-0">
            <RefreshCw className="w-5 h-5 text-blue-400" />
          </div>
          <h2 className="text-white font-bold text-lg">الاستبدال</h2>
        </div>
        <ul className="space-y-3">
          <li className="flex items-start gap-2 text-sm text-gray-300">
            <span className="text-amber-400 mt-0.5 shrink-0">•</span>
            <span>يحق للزبون استبدال المنتج خلال <bdi className="text-amber-400 font-semibold">3 أيام</bdi> من تاريخ الاستلام في حال وجود خلل مصنعي.</span>
          </li>
          <li className="flex items-start gap-2 text-sm text-gray-300">
            <span className="text-amber-400 mt-0.5 shrink-0">•</span>
            يجب أن يكون المنتج بحالته الأصلية مع العلبة وكامل الملحقات.
          </li>
          <li className="flex items-start gap-2 text-sm text-gray-300">
            <span className="text-amber-400 mt-0.5 shrink-0">•</span>
            لا يشمل الاستبدال الأعطال الناتجة عن سوء الاستخدام أو الكسر أو دخول السوائل.
          </li>
        </ul>
      </div>

      {/* Return */}
      <div className="luxury-card rounded-2xl p-5 mb-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-green-400/15 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5 text-green-400" />
          </div>
          <h2 className="text-white font-bold text-lg">الاسترجاع</h2>
        </div>
        <ul className="space-y-3">
          <li className="flex items-start gap-2 text-sm text-gray-300">
            <span className="text-amber-400 mt-0.5 shrink-0">•</span>
            <span>يمكن طلب استرجاع المنتج خلال <bdi className="text-amber-400 font-semibold">24 ساعة</bdi> من الاستلام إذا كان المنتج غير مستخدم وبحالته الأصلية.</span>
          </li>
          <li className="flex items-start gap-2 text-sm text-gray-300">
            <span className="text-amber-400 mt-0.5 shrink-0">•</span>
            يتم إعادة المبلغ بعد التأكد من حالة المنتج.
          </li>
          <li className="flex items-start gap-2 text-sm text-gray-300">
            <span className="text-amber-400 mt-0.5 shrink-0">•</span>
            تكاليف التوصيل غير مسترجعة إلا إذا كان الخطأ من المتجر.
          </li>
        </ul>
      </div>

      {/* Warranty */}
      <div className="luxury-card rounded-2xl p-5 mb-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-amber-400/15 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
          </div>
          <h2 className="text-white font-bold text-lg">الضمان</h2>
        </div>
        <p className="text-sm text-gray-300 leading-relaxed">
          بعض المنتجات تشمل ضمان فحص أو ضمان رسمي حسب نوع المنتج، ويتم ذكر ذلك داخل وصف المنتج.
        </p>
      </div>

      {/* Notes */}
      <div className="luxury-card rounded-2xl p-5 mb-6 border border-yellow-400/20 bg-yellow-400/5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-yellow-400/15 flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5 text-yellow-400" />
          </div>
          <h2 className="text-white font-bold text-lg">ملاحظات مهمة</h2>
        </div>
        <ul className="space-y-3">
          <li className="flex items-start gap-2 text-sm text-gray-300">
            <span className="text-yellow-400 mt-0.5 shrink-0">•</span>
            المنتجات المستخدمة أو المفتوحة بشكل يؤثر على حالتها لا يمكن استرجاعها.
          </li>
          <li className="flex items-start gap-2 text-sm text-gray-300">
            <span className="text-yellow-400 mt-0.5 shrink-0">•</span>
            يجب الاحتفاظ بفاتورة أو رقم الطلب لإتمام أي عملية استبدال أو استرجاع.
          </li>
          <li className="flex items-start gap-2 text-sm text-gray-300">
            <span className="text-yellow-400 mt-0.5 shrink-0">•</span>
            يحق للمتجر رفض الطلب إذا لم تنطبق الشروط المذكورة.
          </li>
        </ul>
      </div>

      <Link href="/account">
        <button className="w-full border border-gray-700 text-gray-400 hover:border-amber-400/50 hover:text-amber-400 py-3 rounded-xl text-sm font-semibold transition-colors">
          رجوع لحسابي
        </button>
      </Link>
    </div>
  );
}
