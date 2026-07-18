import { Heart, ShoppingCart, ArrowRight } from "lucide-react";
import { formatPrice } from "@/lib/currency";
import { useGetWishlist, useRemoveFromWishlist, useAddToCart, getGetWishlistQueryKey, getGetCartQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export default function Wishlist() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: wishlist, isLoading } = useGetWishlist();
  const removeFromWishlist = useRemoveFromWishlist({ mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWishlistQueryKey() }) } });
  const addToCart = useAddToCart({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() }); toast({ title: "تمت الإضافة إلى السلة" }); } } });

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-2xl" />)}
      </div>
    );
  }

  if (!wishlist || wishlist.length === 0) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-24 text-center">
        <Heart className="w-16 h-16 text-gray-600 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-white mb-2">المفضلة فارغة</h2>
        <p className="text-gray-500 mb-6">لم تقم بإضافة أي منتجات إلى المفضلة بعد</p>
        <Link href="/products">
          <Button className="bg-amber-400 text-black hover:bg-amber-300 font-bold px-8">تصفح المنتجات</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-amber-400">الرئيسية</Link>
        <ArrowRight className="w-3 h-3" />
        <span className="text-gray-300">المفضلة ({wishlist.length})</span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {wishlist.map((item) => (
          <div key={item.id} className="luxury-card rounded-2xl overflow-hidden" data-testid={`wishlist-item-${item.id}`}>
            <Link href={`/products/${item.productId}`}>
              <div className="relative">
                <img
                  src={item.product.imageUrl}
                  alt={item.product.nameAr}
                  className="w-full h-48 object-cover"
                  onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/200x200/1a1a1a/c9a227?text=img"; }}
                />
                <button
                  onClick={(e) => { e.preventDefault(); removeFromWishlist.mutate({ productId: item.productId }); }}
                  className="absolute top-2 left-2 p-1.5 bg-red-500/90 rounded-full text-white"
                  data-testid={`button-remove-wishlist-${item.id}`}
                >
                  <Heart className="w-3 h-3 fill-current" />
                </button>
              </div>
              <div className="p-3">
                <p className="text-amber-400/70 text-xs mb-1">{item.product.brand}</p>
                <h3 className="text-white text-sm font-semibold line-clamp-2 mb-2">{item.product.nameAr}</h3>
                <p className="text-amber-400 font-bold mb-3">{formatPrice(item.product.price)}</p>
              </div>
            </Link>
            <div className="px-3 pb-3">
              <button
                onClick={() => addToCart.mutate({ data: { productId: item.productId, quantity: 1 } })}
                className="w-full py-2 bg-amber-400 text-black rounded-xl text-sm font-semibold hover:bg-amber-300 transition-colors flex items-center justify-center gap-2"
              >
                <ShoppingCart className="w-4 h-4" />
                أضف للسلة
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
