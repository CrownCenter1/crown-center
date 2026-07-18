import { useState } from "react";
import { formatPrice } from "@/lib/currency";
import { useRoute, useLocation } from "wouter";
import { Star, ShoppingCart, Heart, Package, Shield, ArrowRight, Share2, Sparkles, Pencil } from "lucide-react";
import { usePoints, calcDisplayPoints } from "@/hooks/usePoints";
import { useGetProduct, useAddToCart, useAddToWishlist, useRemoveFromWishlist, useGetWishlist, getGetCartQueryKey, getGetWishlistQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { useAuth } from "@/contexts/AuthContext";

export default function ProductDetail() {
  const [, params] = useRoute("/products/:id");
  const id = parseInt(params?.id ?? "0");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated, isAdmin } = useAuth();
  const [, setLocation] = useLocation();

  const [qty, setQty] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);

  const { data: product, isLoading } = useGetProduct(id, { query: { enabled: !!id, queryKey: ["getProduct", id] } });
  const { data: pointsInfo } = usePoints();
  const { data: wishlist } = useGetWishlist();
  const isInWishlist = wishlist?.some(w => w.productId === id) ?? false;

  const addToCart = useAddToCart({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() }); toast({ title: "تمت الإضافة للسلة" }); } } });
  const addToWishlist = useAddToWishlist({ mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWishlistQueryKey() }) } });
  const removeFromWishlist = useRemoveFromWishlist({ mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWishlistQueryKey() }) } });

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid md:grid-cols-2 gap-8">
          <Skeleton className="h-96 rounded-2xl" />
          <div className="space-y-4"><Skeleton className="h-8 w-3/4" /><Skeleton className="h-6 w-1/2" /><Skeleton className="h-24" /></div>
        </div>
      </div>
    );
  }

  if (!product) {
    return <div className="text-center py-24 text-gray-500">المنتج غير موجود</div>;
  }

  const images = [product.imageUrl, ...((product.images ?? []).filter(img => img !== product.imageUrl))];

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-amber-400">الرئيسية</Link>
        <ArrowRight className="w-3 h-3" />
        <button
          onClick={() => window.history.back()}
          className="hover:text-amber-400 transition-colors"
        >
          رجوع
        </button>
        <ArrowRight className="w-3 h-3" />
        <span className="text-gray-300">{product.nameAr}</span>
      </div>

      <div className="grid md:grid-cols-2 gap-8 mb-12">
        {/* Images */}
        <div>
          <div className="luxury-card rounded-2xl overflow-hidden mb-4">
            <img
              src={images[selectedImage]}
              alt={product.nameAr}
              className="w-full h-96 object-cover"
              onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/400x400/1a1a1a/c9a227?text=كراون"; }}
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedImage(i)}
                  className={`shrink-0 w-16 h-16 rounded-xl overflow-hidden border-2 transition-colors ${selectedImage === i ? "border-amber-400" : "border-gray-700"}`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/80x80/1a1a1a/c9a227?text=img"; }} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          <p className="text-amber-400 text-sm font-semibold mb-1">{product.brand}</p>
          <h1 className="text-2xl md:text-3xl font-bold text-white mb-3 leading-relaxed">{product.nameAr}</h1>

          {product.reviewCount > 0 && (
            <div className="flex items-center gap-2 mb-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className={`w-4 h-4 ${i < Math.round(product.rating) ? "text-amber-400 fill-amber-400" : "text-gray-600"}`} />
              ))}
              <span className="text-gray-400 text-sm">({product.reviewCount} تقييم)</span>
            </div>
          )}

          <div className="mb-6">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-black text-amber-400">{formatPrice(product.price)}</span>
              {product.originalPrice && <span className="text-gray-500 line-through text-lg">{formatPrice(product.originalPrice)}</span>}
            </div>
            {product.discountPercent && <span className="text-sm text-green-400 font-semibold">وفر {product.discountPercent}%</span>}
          </div>

          <div className="text-gray-400 leading-relaxed mb-6 space-y-3">
            {(product.descriptionAr || "").split("\n").map((line, i) =>
              line.trim() ? <p key={i}>{line}</p> : <div key={i} className="h-1" />
            )}
          </div>

          {/* النقاط المتوقعة عند شراء هذا المنتج */}
          {pointsInfo?.config.enabled && (() => {
            const pts = calcDisplayPoints(Number(product.price) * qty, pointsInfo.config, 1);
            if (pts <= 0) return null;
            return (
              <div className="flex items-center gap-2 mb-5 bg-amber-400/10 border border-amber-400/30 rounded-xl px-3 py-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <p className="text-amber-300 text-sm">
                  اربح <span className="font-bold text-amber-400">{pts.toLocaleString("ar-IQ")} تاج</span> عند شراء هذا المنتج
                </p>
              </div>
            );
          })()}

          {/* Stock */}
          <div className="flex items-center gap-2 mb-6">
            <Package className="w-4 h-4 text-green-400" />
            <span className="text-sm font-semibold text-green-400">
              {isAdmin ? `متوفر (${product.stock} قطعة)` : "متوفر"}
            </span>
          </div>

          {/* Admin Edit Button */}
          {isAdmin && (
            <Link href={`/admin/products/${product.id}/edit`}>
              <Button className="w-full mb-4 bg-amber-400/10 border border-amber-400/40 text-amber-400 hover:bg-amber-400/20 rounded-xl gap-2 font-bold">
                <Pencil className="w-4 h-4" />
                تعديل المنتج
              </Button>
            </Link>
          )}

          {/* Qty & Cart */}
          <div className="flex items-center gap-3 mb-3">
            <div className="flex items-center border border-amber-400/30 rounded-xl overflow-hidden">
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="px-3 py-2 text-amber-400 hover:bg-amber-400/10 font-bold">-</button>
              <span className="px-4 py-2 text-white font-bold min-w-[3rem] text-center">{qty}</span>
              <button onClick={() => setQty(qty + 1)} className="px-3 py-2 text-amber-400 hover:bg-amber-400/10 font-bold">+</button>
            </div>
            <Button
              onClick={() => {
                if (!isAuthenticated) {
                  toast({ title: "يجب تسجيل الدخول أولاً", description: "سجّل دخولك لإضافة المنتجات إلى السلة", variant: "destructive" });
                  setLocation("/auth/login");
                  return;
                }
                addToCart.mutate({ data: { productId: product.id, quantity: qty } });
              }}
              disabled={addToCart.isPending}
              className="flex-1 bg-amber-400 text-black hover:bg-amber-300 font-bold py-3 rounded-xl"
              data-testid="button-add-to-cart"
            >
              <ShoppingCart className="w-4 h-4 ml-2" />
              إضافة إلى السلة
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => isInWishlist ? removeFromWishlist.mutate({ productId: product.id }) : addToWishlist.mutate({ data: { productId: product.id } })}
              className={`border-gray-700 rounded-xl p-3 ${isInWishlist ? "text-red-500 border-red-500/50" : "text-gray-400 hover:text-red-400"}`}
              data-testid="button-wishlist"
            >
              <Heart className={`w-5 h-5 ${isInWishlist ? "fill-current" : ""}`} />
            </Button>
          </div>

          {/* Share Button */}
          <div className="flex justify-center mb-4">
            <Button
              variant="outline"
              onClick={async () => {
                const url = window.location.href;
                if (navigator.share) {
                  await navigator.share({ title: product.nameAr, text: `${product.nameAr} — ${formatPrice(product.price)}`, url });
                } else {
                  await navigator.clipboard.writeText(url);
                  toast({ title: "تم نسخ الرابط", description: "يمكنك الآن مشاركته مع أصدقائك" });
                }
              }}
              className="w-full border-gray-700 rounded-xl text-gray-400 hover:text-amber-400 hover:border-amber-400/50 gap-2"
            >
              <Share2 className="w-4 h-4" />
              مشاركة المنتج
            </Button>
          </div>

          <div className="flex items-center gap-2 text-gray-500 text-sm">
            <Shield className="w-4 h-4 text-amber-400/70" />
            <span>ضمان أصلي على جميع المنتجات</span>
          </div>
        </div>
      </div>
    </div>
  );
}
