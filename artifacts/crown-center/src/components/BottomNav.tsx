import { Link, useLocation } from "wouter";
import { Home, ShoppingCart, Heart, User, Tag } from "lucide-react";
import { useGetCart, useGetWishlist } from "@workspace/api-client-react";

export default function BottomNav() {
  const [location] = useLocation();
  const { data: cart } = useGetCart();
  const { data: wishlist } = useGetWishlist();

  const isActive = (path: string) =>
    path === "/"
      ? location === "/"
      : location.startsWith(path) || (path.includes("onSale=true") && location.includes("onSale=true"));

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#0a0a0a] border-t border-[rgba(201,162,39,0.2)]">
      <div className="flex items-center justify-around py-1.5">
        <Link href="/" aria-label="الرئيسية" className={`flex flex-col items-center gap-0.5 px-2 py-1.5 ${isActive("/") ? "text-amber-400" : "text-gray-500"}`}>
          <Home className="w-5 h-5" />
          <span className="text-[10px]">الرئيسية</span>
        </Link>
        <Link href="/products?onSale=true" aria-label="العروض والخصومات" className={`flex flex-col items-center gap-0.5 px-2 py-1.5 ${location.includes("onSale=true") ? "text-amber-400" : "text-gray-500"}`}>
          <Tag className="w-5 h-5" />
          <span className="text-[10px]">العروض</span>
        </Link>
        <Link href="/cart" aria-label="سلة التسوق" className={`flex flex-col items-center gap-0.5 px-2 py-1.5 relative ${location === "/cart" ? "text-amber-400" : "text-gray-500"}`}>
          <div className="relative">
            <ShoppingCart className="w-5 h-5" />
            <span className="absolute -top-2 -right-2 bg-amber-400 text-black text-[10px] rounded-full w-4 h-4 flex items-center justify-center font-bold">
              {cart?.itemCount ?? 0}
            </span>
          </div>
          <span className="text-[10px]">السلة</span>
        </Link>
        <Link href="/wishlist" aria-label="المفضلة" className={`flex flex-col items-center gap-0.5 px-2 py-1.5 relative ${location === "/wishlist" ? "text-amber-400" : "text-gray-500"}`}>
          <div className="relative">
            <Heart className="w-5 h-5" />
            {(wishlist?.length ?? 0) > 0 && (
              <span className="absolute -top-2 -right-2 bg-amber-400 text-black text-[10px] rounded-full w-4 h-4 flex items-center justify-center font-bold">
                {wishlist?.length}
              </span>
            )}
          </div>
          <span className="text-[10px]">المفضلة</span>
        </Link>
        <Link href="/account" aria-label="حسابي" className={`flex flex-col items-center gap-0.5 px-2 py-1.5 ${location === "/account" ? "text-amber-400" : "text-gray-500"}`}>
          <User className="w-5 h-5" />
          <span className="text-[10px]">حسابي</span>
        </Link>
      </div>
    </nav>
  );
}
