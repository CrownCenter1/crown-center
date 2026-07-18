import { useState } from "react";
import { formatPrice } from "@/lib/currency";
import { Link, useLocation } from "wouter";
import { Heart, ShoppingCart, Star, Pencil } from "lucide-react";
import { useAddToCart, useAddToWishlist, useRemoveFromWishlist, useGetWishlist, getGetCartQueryKey, getGetWishlistQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

interface Product {
  id: number;
  name: string;
  nameAr: string;
  price: number;
  originalPrice?: number | null;
  discountPercent?: number | null;
  imageUrl: string;
  rating: number;
  reviewCount: number;
  brand: string;
  stock: number;
  isNew?: boolean;
  badge?: string | null;
}

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export default function ProductCard({ product, compact = false }: ProductCardProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated, isAdmin } = useAuth();
  const [, setLocation] = useLocation();

  const handleAdminEdit = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setLocation(`/admin/products/${product.id}/edit`);
  };
  const { data: wishlist } = useGetWishlist();
  const isInWishlist = wishlist?.some(w => w.productId === product.id) ?? false;

  const addToCart = useAddToCart({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() });
        toast({ title: "تمت الإضافة", description: "تمت إضافة المنتج إلى السلة" });
      },
    },
  });

  const addToWishlist = useAddToWishlist({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetWishlistQueryKey() });
      },
    },
  });

  const removeFromWishlist = useRemoveFromWishlist({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetWishlistQueryKey() });
      },
    },
  });

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isInWishlist) {
      removeFromWishlist.mutate({ productId: product.id });
    } else {
      addToWishlist.mutate({ data: { productId: product.id } });
    }
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      toast({ title: "يجب تسجيل الدخول أولاً", description: "سجّل دخولك لإضافة المنتجات إلى السلة", variant: "destructive" });
      setLocation("/auth/login");
      return;
    }
    addToCart.mutate({ data: { productId: product.id, quantity: 1 } });
  };

  const stars = Math.round(product.rating);

  if (compact) {
    return (
      <div className="luxury-card rounded-xl overflow-hidden group relative" data-testid={`card-product-${product.id}`}>
        {isAdmin && (
          <button
            onClick={handleAdminEdit}
            aria-label="تعديل المنتج"
            className="absolute top-1.5 right-1.5 z-10 p-1 bg-amber-400 text-black rounded-md opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
          >
            <Pencil className="w-2.5 h-2.5" />
          </button>
        )}
        <Link href={`/products/${product.id}`}>
          <div className="relative overflow-hidden">
            <img
              src={product.imageUrl}
              alt={product.nameAr}
              className="w-full h-28 object-cover group-hover:scale-105 transition-transform duration-500"
              onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/300x300/1a1a1a/c9a227?text=كراون"; }}
            />
            {product.discountPercent && product.discountPercent > 0 && (
              <span className="absolute top-1.5 right-1.5 bg-red-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md">
                خصم {product.discountPercent}%
              </span>
            )}
            {product.badge && (
              <span className="absolute top-1.5 left-1.5 bg-amber-400 text-black text-[9px] font-bold px-1.5 py-0.5 rounded-md">
                {product.badge}
              </span>
            )}
          </div>
          <div className="p-2">
            <p className="text-amber-400/80 text-[9px] font-medium mb-0.5 truncate">{product.brand}</p>
            <h3 className="text-white font-semibold text-[10px] line-clamp-2 mb-1 leading-snug">{product.nameAr}</h3>
            {product.reviewCount > 0 && (
            <div className="flex items-center gap-0.5 mb-1.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className={`w-2 h-2 ${i < stars ? "text-amber-400 fill-amber-400" : "text-gray-600"}`} />
              ))}
              <span className="text-gray-500 text-[9px] mr-0.5">({product.reviewCount})</span>
            </div>
          )}
            <div className="flex items-center justify-between gap-1">
              <div className="min-w-0">
                <span className="text-amber-400 font-bold text-[11px]">{formatPrice(product.price)}</span>
                {product.originalPrice && (
                  <div className="text-gray-500 text-[9px] line-through">{formatPrice(product.originalPrice)}</div>
                )}
              </div>
              <button
                onClick={handleAddToCart}
                disabled={addToCart.isPending}
                aria-label="إضافة إلى السلة"
                className="shrink-0 p-1.5 bg-amber-400 text-black rounded-lg hover:bg-amber-300 transition-colors disabled:opacity-50"
                data-testid={`button-add-to-cart-${product.id}`}
              >
                <ShoppingCart className="w-3 h-3" />
              </button>
            </div>
          </div>
        </Link>
      </div>
    );
  }

  return (
    <div className="luxury-card rounded-2xl overflow-hidden group" data-testid={`card-product-${product.id}`}>
      <Link href={`/products/${product.id}`}>
        <div className="relative overflow-hidden">
          <img
            src={product.imageUrl}
            alt={product.nameAr}
            className="w-full h-52 object-cover group-hover:scale-105 transition-transform duration-500"
            onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/400x300/1a1a1a/c9a227?text=كراون"; }}
          />
          {product.discountPercent && product.discountPercent > 0 && (
            <span className="absolute top-3 right-3 bg-red-600 text-white text-xs font-bold px-2 py-1 rounded-lg">
              {product.discountPercent}% خصم
            </span>
          )}
          {product.badge && (
            <span className="absolute top-3 left-3 bg-amber-400 text-black text-xs font-bold px-2 py-1 rounded-lg">
              {product.badge}
            </span>
          )}
          {isAdmin && (
            <button
              onClick={handleAdminEdit}
              aria-label="تعديل المنتج"
              className="absolute top-3 right-3 z-10 flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-400 text-black text-xs font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity shadow-lg hover:bg-amber-300"
            >
              <Pencil className="w-3 h-3" />
              تعديل
            </button>
          )}
          <button
            onClick={handleWishlist}
            aria-label={isInWishlist ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}
            className={`absolute bottom-3 left-3 p-2 rounded-full transition-all ${isInWishlist ? "bg-red-500 text-white" : "bg-black/60 text-gray-300 hover:text-red-400"}`}
            data-testid={`button-wishlist-${product.id}`}
          >
            <Heart className={`w-4 h-4 ${isInWishlist ? "fill-current" : ""}`} />
          </button>
        </div>
        <div className="p-4">
          <p className="text-amber-400/70 text-xs font-medium mb-1">{product.brand}</p>
          <h3 className="text-white font-semibold text-sm line-clamp-2 mb-2 leading-relaxed">{product.nameAr}</h3>
          {product.reviewCount > 0 && (
            <div className="flex items-center gap-1 mb-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className={`w-3 h-3 ${i < stars ? "text-amber-400 fill-amber-400" : "text-gray-600"}`} />
              ))}
              <span className="text-gray-500 text-xs mr-1">({product.reviewCount})</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <div>
              <span className="text-amber-400 font-bold text-lg">{formatPrice(product.price)}</span>
              {product.originalPrice && (
                <div className="text-gray-500 text-xs line-through">{formatPrice(product.originalPrice)}</div>
              )}
            </div>
            <button
              onClick={handleAddToCart}
              disabled={addToCart.isPending}
              aria-label="إضافة إلى السلة"
              className="p-2 bg-amber-400 text-black rounded-xl hover:bg-amber-300 transition-colors disabled:opacity-50"
              data-testid={`button-add-to-cart-${product.id}`}
            >
              <ShoppingCart className="w-4 h-4" />
            </button>
          </div>
        </div>
      </Link>
    </div>
  );
}
